/* The referee for every boss fight. A boss file gives { build, tick, on, phases }, and phases check the
   state of the machines, so any command that gets there counts. A phase may show a `script` under its how-to. */
import { COMMANDS } from '../engine/commands.js';

export const PACE = {
  beginner: { time: 1.7, speed: 0.6 },
  standard: { time: 1, speed: 1 },
  expert: { time: 0.8, speed: 1.25 },
};

/* a how-to is prose with the commands set apart by three spaces: "ps aux   shows ...   Then   kill NUMBER" */
export const howParts = (text) =>
  String(text || '')
    .split(/ {3,}/)
    .map((t) => ({
      t,
      cmd:
        /^sudo -l$/.test(t) ||
        (!/^(for|if|then|while)\b(?!.*; do )/.test(t) && !!COMMANDS[t.replace(/^sudo\s+/, '').split(/\s/)[0]]),
    }));

export class Fight {
  constructor(
    boss,
    w,
    { level = 'standard', onSay = () => {}, onHit = () => {}, onChange = () => {}, onEnd = () => {} } = {},
  ) {
    Object.assign(this, { boss, w, level, onSay, onHit, onChange, onEnd });
    const p = PACE[level] || PACE.standard;
    this.speed = p.speed;
    this.limit = Math.round(boss.limit * p.time);
    this.left = this.limit;
    this.t = 0;
    this.at = 0;
    this.over = false;
    this.result = null;
    this.s = {};
    this.clocks = {};
    this.fined = 0;
    w._mission = { track: boss.track, steps: [] };
    const r = boss.build(w, this);
    this.entry = r.entry;
    this.units = r.units.map((u) => ({ state: 'ok', ...u }));
    this.off = w.on((e) => {
      if (this.over) return;
      boss.on?.(this, e);
      if (e.type !== 'log' && e.type !== 'pkt') this.check();
    });
  }
  /* ---- the running fight ---- */
  start() {
    this.phase.start?.(this);
    this.run().catch((e) => {
      if (e?.name !== 'AbortError') console.error(e);
    });
  }
  async run() {
    while (!this.over) {
      await this.w.sleep(1000);
      this.step(1);
    }
  }
  step(dt = 1) {
    if (this.over) return;
    this.t += dt;
    this.left = Math.max(0, this.left - dt);
    this.boss.tick(this, dt);
    this.check();
    if (this.over) return;
    if (this.left <= 0) return this.end(false, 'time');
    this.onChange();
  }
  get phase() {
    return this.boss.phases[this.at];
  }
  text(k) {
    const v = this.phase?.[k];
    return typeof v === 'function' ? v(this) : v;
  }
  check() {
    while (!this.over && this.phase) {
      let ok = false;
      try {
        ok = !!this.phase.done(this);
      } catch {
        /* the lab is between two states */
      }
      if (!ok) break;
      const was = this.phase;
      this.at++;
      const last = this.at >= this.boss.phases.length;
      this.onHit('land', { phase: this.at });
      if (last) return this.end(true);
      if (was.land) this.say(typeof was.land === 'function' ? was.land(this) : was.land);
      this.phase.start?.(this);
    }
    this.onChange();
  }
  /* true once every `sec` seconds of the opponent's own time, faster on harder levels */
  every(key, sec, dt = 1) {
    this.clocks[key] = (this.clocks[key] || 0) + dt * this.speed;
    if (this.clocks[key] < sec) return false;
    this.clocks[key] = 0;
    return true;
  }
  rest(key, sec = 0) {
    this.clocks[key] = -sec;
  }

  /* ---- what a boss can do ---- */
  say(text, kind = '') {
    this.onSay(text, kind);
  }
  /* the opponent changes its plan */
  react(text, kind = 'warn') {
    this.onHit('react', {});
    this.say(text, kind);
  }
  standing() {
    return this.units.filter((u) => u.state !== 'lost');
  }
  lose(unit, text) {
    const u = typeof unit === 'string' ? this.units.find((x) => x.id === unit) : unit;
    if (!u || u.state === 'lost' || this.over) return;
    u.state = 'lost';
    this.onHit('hurt', { unit: u.id });
    if (text) this.say(text, 'bad');
    this.onChange();
    if (this.boss.floor != null && this.standing().length <= this.boss.floor) this.end(false, 'units');
  }
  fine(sec, text) {
    this.left = Math.max(1, this.left - sec);
    this.fined += sec;
    this.onHit('hurt', {});
    this.say(text, 'bad');
  }
  end(win, why) {
    if (this.over) return;
    this.over = true;
    this.off?.();
    const of = this.units.length,
      kept = this.standing().length;
    this.result = {
      win,
      why,
      secs: Math.round(this.t),
      left: Math.round(this.left),
      kept,
      of,
      clean: kept === of && !this.fined,
      grade: !win ? null : kept === of && !this.fined ? 'Untouched' : kept / of >= 0.7 ? 'Clean' : 'Scarred',
    };
    if (win && this.boss.grade) this.result.grade = this.boss.grade(this);
    this.onEnd(this.result);
  }
  dispose() {
    this.over = true;
    this.off?.();
  }
}

/* ---- records: localStorage "bp-bosses" = { id: { wins, level, secs, kept, of, grade } } ---- */
const KEY = 'bp-bosses',
  RANK = ['beginner', 'standard', 'expert'],
  GRADES = ['Scarred', 'Clean', 'Untouched'];
export function records(storage = globalThis.localStorage) {
  try {
    const v = JSON.parse(storage?.getItem(KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}
/* keeps the best run: harder level first, then grade, then time */
export function record(id, level, r, storage = globalThis.localStorage) {
  const all = records(storage),
    old = all[id],
    wins = (old?.wins || 0) + 1,
    score = (x) => RANK.indexOf(x.level) * 1e6 + GRADES.indexOf(x.grade) * 1e5 - x.secs,
    now = { level, secs: r.secs, kept: r.kept, of: r.of, grade: r.grade };
  const best = !old || score(now) > score(old);
  all[id] = { ...(best ? now : old), wins };
  try {
    storage?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage full: the win still counts for this run */
  }
  return best;
}
