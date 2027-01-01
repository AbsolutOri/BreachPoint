import { h } from './dom.js';
import { ICON } from './icons.js';

/* All sounds are generated here, there are no audio files. Use play('step') anywhere in the UI.
   Settings live in localStorage "bp-sound": { vol, mute, keys, amb, hum }. */

/* ---------- the instruments: works on a live or an offline audio context ---------- */
export class Synth {
  constructor(ctx) {
    this.ctx = ctx;
    const g = (v, to) => {
      const n = ctx.createGain();
      n.gain.value = v;
      n.connect(to);
      return n;
    };
    const cap = ctx.createDynamicsCompressor();
    cap.threshold.value = -14;
    cap.ratio.value = 8;
    cap.attack.value = 0.002;
    cap.release.value = 0.18;
    cap.connect(ctx.destination);
    this.master = g(1, cap);
    this.fx = g(1, this.master);
    this.keys = g(3.4, this.master);
    this.amb = g(0, this.master);
    const room = ctx.createConvolver();
    room.buffer = this.hall(1.9);
    const wet = g(0.5, this.master);
    room.connect(wet);
    this.room = g(1, room);
    this.hiss = this.noiseBuffer(2.3);
    this.shift = 0;
    this.lift = 1;
  }
  noiseBuffer(sec, brown) {
    const n = Math.floor(this.ctx.sampleRate * sec),
      b = this.ctx.createBuffer(1, n, this.ctx.sampleRate),
      d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = brown ? (last = (last + 0.02 * w) / 1.02) * 3.5 : w;
    }
    if (brown) {
      const k = Math.floor(n * 0.1);
      for (let i = 0; i < k; i++) d[n - k + i] = d[n - k + i] * (1 - i / k) + d[i] * (i / k);
    } // no click where the loop joins
    return b;
  }
  seeking(sec) {
    const sr = this.ctx.sampleRate,
      b = this.ctx.createBuffer(1, sr * sec, sr),
      d = b.getChannelData(0);
    for (let at = 2; at < sec - 1.5; at += 2.4 + Math.random() * 3.5)
      for (let n = 3 + Math.floor(Math.random() * 7), t = at; n--; t += 0.03 + Math.random() * 0.07) {
        const from = Math.floor(t * sr),
          f = 900 + Math.random() * 500,
          loud = 0.25 + Math.random() * 0.4;
        for (let i = 0; i < 0.014 * sr; i++)
          d[from + i] += Math.sin((i / sr) * 6.283 * f) * Math.exp((-i / sr) * 420) * loud;
      }
    return b;
  }
  hall(sec) {
    const sr = this.ctx.sampleRate,
      n = Math.floor(sr * sec),
      b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.32 - 0.26 * t);
        d[i] = lp * (1 - t) ** 3.2 * 0.5;
      }
    } // gets darker as it fades
    return b;
  }
  env(gain, t, a, d, peak) {
    gain.setValueAtTime(0.0001, t);
    gain.linearRampToValueAtTime(peak, t + a);
    gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  tone(f, d, { at = 0, g = 0.1, a = 0.004, to, type = 'sine', lp, wet = 0, bus = this.fx } = {}) {
    const c = this.ctx,
      t = c.currentTime + this.shift + at,
      o = c.createOscillator(),
      v = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    let last = o;
    if (lp) {
      const q = c.createBiquadFilter();
      q.type = 'lowpass';
      q.frequency.value = lp;
      o.connect(q);
      last = q;
    }
    last.connect(v);
    this.env(v.gain, t, a, d, g * this.lift);
    v.connect(bus);
    if (wet) this.send(v, wet);
    o.start(t);
    o.stop(t + a + d + 0.05);
  }
  noise(d, { at = 0, g = 0.1, a = 0.002, f = 1200, to, q = 1, type = 'bandpass', wet = 0, bus = this.fx } = {}) {
    const c = this.ctx,
      t = c.currentTime + this.shift + at,
      s = c.createBufferSource(),
      k = c.createBiquadFilter(),
      v = c.createGain();
    s.buffer = this.hiss;
    s.loop = true;
    k.type = type;
    k.Q.value = q;
    k.frequency.setValueAtTime(f, t);
    if (to) k.frequency.exponentialRampToValueAtTime(to, t + a + d);
    s.connect(k);
    k.connect(v);
    this.env(v.gain, t, a, d, g * this.lift);
    v.connect(bus);
    if (wet) this.send(v, wet);
    s.start(t, Math.random() * 2);
    s.stop(t + a + d + 0.05);
  }
  /* play a whole recipe a little later */
  later(sec, fn) {
    this.shift += sec;
    fn();
    this.shift -= sec;
  }
  send(node, amount) {
    const s = this.ctx.createGain();
    s.gain.value = amount;
    node.connect(s);
    s.connect(this.room);
  }

  /* a room tone: air in the vents, a transformer two walls away, and a pulse that only fights turn up */
  startAmbience() {
    const c = this.ctx,
      air = c.createBufferSource(),
      lp = c.createBiquadFilter(),
      ag = c.createGain();
    air.buffer = this.noiseBuffer(9, true);
    air.loop = true;
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    ag.gain.value = 0.16;
    air.connect(lp);
    lp.connect(ag);
    ag.connect(this.amb);
    air.start();
    const slow = c.createOscillator(),
      sg = c.createGain();
    slow.frequency.value = 0.043;
    sg.gain.value = 90;
    slow.connect(sg);
    sg.connect(lp.frequency);
    slow.start();
    for (const [f, g] of [
      [55, 0.05],
      [82.6, 0.022],
      [110.4, 0.016],
      [165.1, 0.005],
    ]) {
      const o = c.createOscillator(),
        v = c.createGain();
      o.frequency.value = f;
      v.gain.value = g;
      o.connect(v);
      v.connect(this.amb);
      o.start();
    }
    /* the fans of the racks: two that are almost in tune, so they beat slowly. They spin up under load. */
    this.fans = c.createGain();
    this.fans.connect(this.amb);
    for (const [f, g, pan] of [
      [233, 0.02, -0.5],
      [235.3, 0.016, 0.5],
      [466.8, 0.005, 0.2],
    ]) {
      const o = c.createOscillator(),
        v = c.createGain(),
        p = c.createStereoPanner();
      o.type = 'triangle';
      o.frequency.value = f;
      v.gain.value = g;
      p.pan.value = pan;
      o.connect(v);
      v.connect(p);
      p.connect(this.fans);
      o.start();
    }
    /* a disk that seeks now and then, far back in the room */
    const disk = c.createBufferSource(),
      dv = c.createGain();
    disk.buffer = this.seeking(17);
    disk.loop = true;
    dv.gain.value = 0.3;
    disk.connect(dv);
    dv.connect(this.amb);
    disk.start();
    const dread = c.createOscillator(),
      dl = c.createBiquadFilter(),
      trem = c.createGain(),
      lfo = c.createOscillator(),
      lg = c.createGain();
    this.dread = c.createGain();
    this.dread.gain.value = 0;
    dread.type = 'sawtooth';
    dread.frequency.value = 41.2;
    dl.type = 'lowpass';
    dl.frequency.value = 190;
    dl.Q.value = 2;
    trem.gain.value = 0.5;
    lfo.frequency.value = 0.9;
    lg.gain.value = 0.5;
    lfo.connect(lg);
    lg.connect(trem.gain);
    dread.connect(dl);
    dl.connect(trem);
    trem.connect(this.dread);
    this.dread.connect(this.master);
    dread.start();
    lfo.start();
    this.pulse = lfo;
    this.growl = dl;
  }
  ambience(level, sec = 2.5) {
    this.amb.gain.setTargetAtTime(level, this.ctx.currentTime, sec / 3);
  }
  /* 0 = calm, 1 = seconds from losing */
  tension(x, loud = 1) {
    if (!this.dread) return;
    const t = this.ctx.currentTime;
    this.dread.gain.setTargetAtTime(x ? (0.02 + 0.07 * x) * loud : 0, t, 0.9);
    this.fans.gain.setTargetAtTime(1 + 1.1 * x, t, 1.6);
    this.pulse.frequency.setTargetAtTime(0.7 + 1.5 * x * x, t, 1);
    this.growl.frequency.setTargetAtTime(130 + 190 * x, t, 1);
  }
}

/* how loud the room tone is, and what brings the quiet interface sounds up to the level of the rest */
export const HUM = 0.14;
const LIFT = {
  tap: 4,
  open: 3.4,
  close: 3.4,
  move: 3.4,
  say: 3.2,
  note: 3.2,
  coach: 2.6,
  step: 1.9,
  bad: 1.8,
  blade: 1.6,
  warn: 1.2,
};
export function sing(s, name) {
  s.lift = LIFT[name] || 1;
  SOUNDS[name](s);
  s.lift = 1;
}

/* ---------- the sounds ---------- */
const r = (a, b) => a + Math.random() * (b - a);
export const SOUNDS = {
  key: (s) => {
    s.noise(0.014, { g: r(0.05, 0.075), f: r(1700, 2700), q: 0.9, bus: s.keys });
    s.tone(r(150, 190), 0.022, { g: 0.045, to: 90, bus: s.keys });
  },
  space: (s) => {
    s.noise(0.022, { g: 0.06, f: r(900, 1200), q: 0.8, bus: s.keys });
    s.tone(r(105, 125), 0.034, { g: 0.07, to: 70, bus: s.keys });
  },
  enter: (s) => {
    s.noise(0.024, { g: 0.085, f: r(1200, 1500), q: 0.8, bus: s.keys });
    s.tone(r(118, 130), 0.05, { g: 0.1, to: 62, bus: s.keys });
    s.noise(0.012, { at: 0.055, g: 0.025, f: 2400, bus: s.keys });
  },
  tap: (s) => {
    s.noise(0.016, { g: 0.05, f: 1500, q: 1.2 });
    s.tone(210, 0.03, { g: 0.03, to: 120 });
  },
  open: (s) => {
    s.noise(0.13, { g: 0.045, a: 0.02, f: 420, to: 1100, q: 1.4 });
    s.tone(98, 0.09, { g: 0.06, to: 72 });
  },
  close: (s) => {
    s.noise(0.11, { g: 0.04, a: 0.01, f: 1000, to: 330, q: 1.4 });
    s.tone(84, 0.08, { g: 0.05, to: 56 });
  },
  move: (s) => {
    s.noise(0.17, { g: 0.05, a: 0.05, f: 300, to: 760, q: 0.9 });
  },
  say: (s) => {
    s.tone(196, 0.16, { g: 0.035, a: 0.012, lp: 900 });
    s.noise(0.03, { g: 0.018, f: 2600 });
  },
  coach: (s) => {
    s.tone(147, 0.13, { g: 0.045, a: 0.01, lp: 700 });
    s.tone(220, 0.16, { at: 0.075, g: 0.026, a: 0.01, lp: 900 });
  },
  note: (s) => {
    s.tone(247, 0.2, { g: 0.035, a: 0.008, lp: 1200, wet: 0.2 });
  },
  step: (s) => {
    s.tone(196, 0.2, { g: 0.07, a: 0.006, lp: 1400, wet: 0.25 });
    s.tone(294, 0.34, { at: 0.09, g: 0.06, a: 0.008, lp: 1600, wet: 0.35 });
  },
  warn: (s) => {
    for (const at of [0, 0.15]) {
      s.tone(174, 0.12, { at, g: 0.09, type: 'triangle', lp: 900, wet: 0.2 });
      s.tone(185, 0.12, { at, g: 0.05, type: 'triangle', lp: 900 });
      s.noise(0.02, { at, g: 0.03, f: 1900 });
    }
  },
  bad: (s) => {
    s.tone(110, 0.42, { g: 0.16, to: 52, wet: 0.35 });
    s.tone(116.5, 0.36, { g: 0.07, type: 'triangle', lp: 500, to: 60 });
    s.noise(0.16, { g: 0.07, f: 420, to: 160, wet: 0.3 });
  },
  flag: (s) => {
    [196, 294, 392].forEach((f, i) => s.tone(f, 0.5, { at: i * 0.1, g: 0.065, a: 0.008, lp: 1700, wet: 0.5 }));
    s.tone(73.4, 0.5, { g: 0.11, wet: 0.2 });
  },
  complete: (s) => {
    SOUNDS.slam(s, 0.7);
    [146.8, 220, 293.7, 440].forEach((f, i) =>
      s.tone(f, 1.6 - i * 0.15, { at: 0.1 + i * 0.12, g: 0.055, a: 0.03, type: 'triangle', lp: 1500, wet: 0.8 }),
    );
  },
  /* a radar sweep that finds something: the turn, the ping, and its echo coming back from far away */
  recon: (s) => {
    s.tone(58, 0.7, { g: 0.24, a: 0.004, to: 36, wet: 0.3 });
    s.noise(0.3, { g: 0.06, a: 0.26, f: 260, to: 2600, q: 3, wet: 0.4 });
    const ping = (at, g, lp) => {
      s.tone(1174.7, 1.1, { at, g, a: 0.003, to: 1150, lp, wet: 0.9 });
      s.tone(587.3, 0.8, { at, g: g * 0.6, a: 0.004, lp, wet: 0.6 });
    };
    ping(0.36, 0.085, 2600);
    ping(1.12, 0.03, 1300);
    s.tone(146.8, 1.5, { at: 0.36, g: 0.06, a: 0.05, type: 'triangle', lp: 600, wet: 0.7 });
  },
  rank: (s) => {
    SOUNDS.slam(s, 0.9);
    s.noise(0.9, { at: 0.05, g: 0.035, a: 0.2, f: 3800, to: 1800, q: 5, wet: 0.7 });
    [110, 164.8, 220, 329.6].forEach((f) =>
      s.tone(f, 2.4, { at: 0.12, g: 0.045, a: 0.25, type: 'triangle', lp: 1200, wet: 0.9 }),
    );
  },
  /* a heavy door closing in a big room */
  slam: (s, k = 1) => {
    const n = typeof k === 'number' ? k : 1;
    s.tone(92, 0.75, { g: 0.42 * n, a: 0.002, to: 31, wet: 0.35 });
    s.noise(0.07, { g: 0.2 * n, f: 900, to: 200, q: 0.6, wet: 0.7 });
    s.noise(0.5, { g: 0.09 * n, type: 'lowpass', f: 420, to: 70, wet: 0.6 });
  },
  blade: (s) => {
    s.noise(0.34, { g: 0.075, a: 0.05, f: 2300, to: 5200, q: 6, wet: 0.6 });
    s.noise(0.5, { at: 0.06, g: 0.025, a: 0.03, f: 6100, q: 18, wet: 0.7 });
    s.tone(70, 0.3, { at: 0.02, g: 0.12 });
  },
  /* the fights */
  bossIn: (s) => {
    s.noise(1.5, { g: 0.09, a: 1.4, type: 'lowpass', f: 90, to: 900 });
    s.tone(38, 1.5, { g: 0.16, a: 1.4, to: 61 });
    s.later(1.55, () => SOUNDS.slam(s, 1.15));
    s.tone(77.8, 2.6, { at: 1.6, g: 0.09, a: 0.05, type: 'sawtooth', lp: 260, wet: 0.9 });
    s.tone(82.4, 2.6, { at: 1.6, g: 0.07, a: 0.05, type: 'sawtooth', lp: 240, wet: 0.9 });
  },
  hurt: (s) => {
    s.tone(74, 0.5, { g: 0.34, to: 33, wet: 0.3 });
    s.noise(0.12, { g: 0.15, f: 520, to: 170, q: 0.7, wet: 0.5 });
    s.tone(311, 0.3, { at: 0.02, g: 0.035, type: 'triangle', to: 277, lp: 1000, wet: 0.6 });
  },
  hit: (s) => {
    SOUNDS.blade(s);
    s.tone(88, 0.5, { at: 0.09, g: 0.3, to: 40, wet: 0.35 });
    s.noise(0.06, { at: 0.09, g: 0.13, f: 1400, q: 0.7, wet: 0.7 });
  },
  react: (s) => {
    s.tone(61.7, 0.8, { g: 0.17, a: 0.06, type: 'sawtooth', lp: 220, wet: 0.5 });
    s.tone(65.4, 0.8, { g: 0.13, a: 0.06, type: 'sawtooth', lp: 200, wet: 0.5 });
    s.noise(0.4, { g: 0.035, a: 0.1, f: 700, to: 300 });
  },
  beat: (s) => {
    s.tone(56, 0.13, { g: 0.26, to: 38 });
    s.tone(52, 0.15, { at: 0.19, g: 0.19, to: 36 });
  },
  win: (s) => {
    SOUNDS.hit(s);
    s.later(0.5, () => SOUNDS.slam(s, 1.2));
    [73.4, 110, 146.8, 220, 293.7].forEach((f, i) =>
      s.tone(f, 3.6, { at: 0.75, g: 0.06 - i * 0.006, a: 0.5, type: 'sawtooth', lp: 480 + i * 130, wet: 0.9 }),
    );
  },
  lose: (s) => {
    SOUNDS.slam(s, 1);
    s.tone(110, 2.6, { at: 0.1, g: 0.13, a: 0.03, to: 34, type: 'triangle', lp: 420, wet: 0.7 });
    s.tone(103.8, 2.6, { at: 0.1, g: 0.1, a: 0.03, to: 32, type: 'triangle', lp: 420, wet: 0.7 });
    s.noise(1.6, { at: 0.1, g: 0.06, type: 'lowpass', f: 700, to: 60, wet: 0.5 });
  },
};

/* ---------- settings and the live context ---------- */
const DEF = { vol: 0.6, mute: false, keys: true, amb: true, hum: 0.5 };
let set = DEF;
try {
  const v = JSON.parse(localStorage.getItem('bp-sound') || '{}');
  set = { ...DEF, ...(v && typeof v === 'object' ? v : {}) };
  for (const k of ['vol', 'hum']) if (!(set[k] >= 0 && set[k] <= 1)) set[k] = DEF[k];
} catch {
  set = { ...DEF };
}
let synth = null,
  tense = 0,
  awake = true;
const heard = {};
const subs = new Set();
/* the same sound twice in a moment is one sound; alarms wait longer so a storm of them is not a siren */
const GAP = {
  key: 18,
  warn: 1500,
  bad: 400,
  hurt: 350,
  react: 700,
  step: 250,
  note: 250,
  say: 200,
  beat: 500,
  coach: 600,
};
export const played = []; // the last few names, for the tests

function wake() {
  if (synth) {
    if (synth.ctx.state === 'suspended') synth.ctx.resume();
    return;
  }
  const AC = window.AudioContext;
  if (!AC) return;
  try {
    synth = new Synth(new AC({ latencyHint: 'interactive' }));
    synth.startAmbience();
    apply();
  } catch {
    synth = null;
  }
}
function apply() {
  if (!synth) return;
  const t = synth.ctx.currentTime;
  synth.master.gain.setTargetAtTime(set.mute ? 0 : set.vol ** 1.6 * 1.9, t, 0.03);
  synth.keys.gain.value = set.keys ? 3.4 : 0;
  synth.ambience(set.amb && awake ? HUM * loud() : 0, awake ? 2.5 : 0.6);
  synth.tension(set.amb && awake ? tense : 0, loud());
}
/* the slider of the background sound: the middle is the normal level, the end is twice as loud */
const loud = () => 2 * set.hum;
export const settings = () => ({ ...set });
export function change(p) {
  set = { ...set, ...p };
  try {
    localStorage.setItem('bp-sound', JSON.stringify(set));
  } catch {
    /* keeps for this session */
  }
  wake();
  apply();
  subs.forEach((f) => f());
}
export function play(name) {
  const now = performance.now();
  if (now - (heard[name] ?? -1e9) < (GAP[name] ?? 60)) return;
  heard[name] = now;
  played.push(name);
  if (played.length > 60) played.shift();
  if (set.mute || !set.vol || !synth || synth.ctx.state !== 'running') return;
  try {
    if (SOUNDS[name]) sing(synth, name);
  } catch {
    /* sound must never break the game */
  }
}
export function tension(x) {
  x = Math.max(0, Math.min(1, x));
  if (Math.abs(x - tense) < 0.01 && x) return;
  tense = x;
  if (synth) synth.tension(set.amb && awake ? x : 0, loud());
  feel.forEach((f) => f(x));
}
/* calls f with every change of the tension */
const feel = new Set();
export function onTension(f) {
  feel.add(f);
  return () => feel.delete(f);
}

/* ---------- the panel behind the speaker button ---------- */
export function mountSound(wm) {
  const btn = h('button', {
      id: 'sound-btn',
      title: 'Sound (Ctrl+M to mute)',
      'aria-haspopup': 'dialog',
      'aria-expanded': 'false',
      onclick: () => (root.hidden ? show() : hide()),
    }),
    ic = h('span', {});
  btn.append(ic, 'Sound');
  const vol = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Volume' }),
    hum = h('input', { type: 'range', min: '0', max: '100', step: '1', 'aria-label': 'Level of the server room' }),
    out = h('span', { class: 'n' });
  const flip = (key, name, about) => {
    const b = h(
      'button',
      {
        class: 'sw',
        role: 'switch',
        onclick: () => {
          change(key === 'mute' ? { mute: !set.mute } : { [key]: !set[key] });
          play('tap');
        },
      },
      h('span', {}, h('b', {}, name), h('small', {}, about)),
      h('i', {}),
    );
    return { b, key };
  };
  const rows = [
    flip('mute', 'Mute everything', 'Ctrl+M, from anywhere'),
    flip('keys', 'Key clicks', 'When you type'),
    flip('amb', 'Server room', 'A low hum that builds while you are under attack'),
  ];
  const root = h(
    'div',
    { id: 'soundbox', role: 'dialog', 'aria-label': 'Sound', hidden: true },
    h('div', { class: 'vol' }, h('b', {}, 'Volume'), vol, out),
    ...rows.map((x) => x.b),
    h('div', { class: 'vol hum' }, h('span', {}, 'Level'), hum),
  );
  hum.addEventListener('input', () => change({ hum: +hum.value / 100, amb: true }));
  vol.addEventListener('input', () => change({ vol: +vol.value / 100, mute: false }));
  vol.addEventListener('change', () => play('step'));
  const draw = () => {
    const quiet = set.mute || !set.vol;
    ic.innerHTML = quiet ? ICON.mute : ICON.sound;
    btn.classList.toggle('off', quiet);
    vol.value = String(Math.round(set.vol * 100));
    vol.style.setProperty('--v', vol.value + '%');
    hum.value = String(Math.round(set.hum * 100));
    hum.style.setProperty('--v', hum.value + '%');
    hum.disabled = !set.amb;
    out.textContent = quiet ? 'off' : vol.value;
    rows.forEach(({ b, key }) => b.setAttribute('aria-checked', String(!!set[key])));
  };
  const show = () => {
      root.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      vol.focus();
    },
    hide = () => {
      if (root.hidden) return;
      const inside = root.contains(document.activeElement);
      root.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (inside) wm.focus?.app.focus?.();
    };
  window.addEventListener(
    'mousedown',
    (e) => {
      if (!root.contains(e.target) && !btn.contains(e.target)) hide();
    },
    true,
  );
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      hide();
    }
  });
  subs.add(draw);
  draw();
  wm.desk.append(root);
  wm.addBarButton(btn);

  /* browsers and Electron both wait for a first touch before they let a page make sound */
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, wake, true);
  wake();
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey && !e.altKey && !e.metaKey && e.code === 'KeyM') {
        e.preventDefault();
        e.stopPropagation();
        change({ mute: !set.mute });
        wm.toast(set.mute ? 'Sound is off. Ctrl+M brings it back.' : 'Sound is on.');
        return;
      }
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        !/^(INPUT|TEXTAREA)$/.test(e.target?.tagName) ||
        e.target.type === 'range'
      )
        return;
      if (e.key === 'Enter') play('enter');
      else if (e.key === ' ') play('space');
      else if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Tab') play('key');
    },
    true,
  );
  window.addEventListener(
    'click',
    (e) => {
      if (e.target.closest?.('button,.card,.opt')) play('tap');
    },
    true,
  );
  const mind = () => {
    awake = !document.hidden && document.hasFocus();
    apply();
  };
  window.addEventListener('blur', mind);
  window.addEventListener('focus', mind);
  document.addEventListener('visibilitychange', mind);
}
