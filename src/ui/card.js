/* Rank card and certificates, drawn on a canvas. The background stays dark in every theme, only the accent follows it. */
import { h } from './dom.js';
import { ICON } from './icons.js';
import { insigniaSvg } from './insignia.js';
import { move } from './motion.js';
import { FRAMES, isOpen, looks, onLooks, setLook } from './looks.js';
import { RANKS } from '../progress/xp.js';
import { play } from './sound.js';
import { bestLevel } from '../missions/difficulty.js';
import { bossOf } from '../bosses/index.js';
import { records } from '../bosses/fight.js';

const INK = '#ececef',
  SOFT = '#a6a7ad',
  LOW = '#6f7077',
  SANS = "'Plex Sans',system-ui,sans-serif",
  NAME = 'bp-name',
  MAX = 28;
const n0 = (n) => n.toLocaleString('en-US'),
  many = (n, one, more = one + 's') => (n === 1 ? one : more);
/* one line, no control or direction-changing characters; any alphabet is welcome */
export const cleanName = (s) =>
  String(s ?? '')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trimStart()
    .slice(0, MAX);
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
/* the day a category was finished is the day its achievement was earned */
export const trackDone = (prog, track) => {
  const L = prog.missions.filter((m) => m.track === track),
    n = L.filter((m) => prog.done.has(m.id)).length;
  return {
    list: L,
    n,
    all: L.length > 0 && n === L.length,
    when: prog.s.got['track-' + track.toLowerCase().replace(/\W+/g, '-')] || Date.now(),
  };
};

/* ---------- drawing ---------- */
const pics = new Map(),
  picture = (src) => {
    if (!pics.has(src))
      pics.set(
        src,
        new Promise((ok, no) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = no;
          i.src = src;
        }),
      );
    return pics.get(src);
  };
const badge = (tier, accent) => picture('data:image/svg+xml,' + encodeURIComponent(insigniaSvg(tier, accent)));
const mix = (hex, a) => {
  const m = hex.trim().match(/^#(..)(..)(..)/);
  return m
    ? `rgba(${m
        .slice(1)
        .map((x) => parseInt(x, 16))
        .join(',')},${a})`
    : `rgba(200,200,205,${a})`;
};
const accentNow = () => getComputedStyle(document.documentElement).getPropertyValue('--arch').trim() || '#dc143c';
/* fine grain, so that the dark gradients do not show steps */
let grain;
const grainOf = (g) => {
  if (!grain) {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d'),
      d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255;
      d.data[i + 3] = 9;
    }
    x.putImageData(d, 0, 0);
    grain = c;
  }
  return g.createPattern(grain, 'repeat');
};
function text(g, s, x, y, { size, weight = 400, color = INK, max, align = 'left', min = 20 }) {
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.direction = 'ltr';
  g.fillStyle = color;
  let z = size;
  do g.font = `${weight} ${z}px ${SANS}`;
  while (max && g.measureText(s).width > max && (z -= 2) >= min);
  g.fillText(s, x, y);
  return { size: z, width: g.measureText(s).width };
}
const glow = (g, x, y, r, stops) => {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, c]) => q.addColorStop(at, c));
  g.fillStyle = q;
  g.fillRect(x - r, y - r, r * 2, r * 2);
};
async function putBadge(g, tier, accent, x, y, w) {
  g.drawImage(await badge(tier, accent), x, y, w, w * 1.03);
  if (tier >= 9) {
    const k = await picture('brand.webp'),
      s = Math.min((w * 0.66) / k.width, (w * 0.6) / k.height);
    g.drawImage(k, x + w / 2 - (k.width * s) / 2, y + w * 0.48 - (k.height * s) / 2, k.width * s, k.height * s);
  }
}

/* every mission is one bar, in its category: filled once it is done */
function strip(g, prog, tracks, accent, x, y, w) {
  const groups = tracks.map((t) => trackDone(prog, t)),
    total = groups.reduce((a, q) => a + q.list.length, 0),
    gap = 30,
    bar = (w - gap * (tracks.length - 1)) / total;
  let at = x;
  groups.forEach((q, i) => {
    [...q.list]
      .sort((a, b) => prog.done.has(b.id) - prog.done.has(a.id))
      .forEach((m, k) => {
        const on = prog.done.has(m.id);
        g.fillStyle = on ? (q.all ? accent : '#c9cad0') : 'rgba(255,255,255,.13)';
        g.fillRect(at + k * bar, y + (on ? 0 : 22), Math.max(3, bar - 7), on ? 44 : 22);
      });
    const wide = q.list.length * bar + gap - 16,
      words = tracks[i].split(' '),
      lines = words.length > 1 ? words : [tracks[i]];
    lines.forEach((l, k) =>
      text(g, l, at, y + 72 + k * 22, { size: 18, color: q.all ? INK : SOFT, max: wide, min: 12 }),
    );
    at += q.list.length * bar + gap;
  });
}

/* ---------- frames, a reward of some ranks ---------- */
const metal = (g, x0, y0, x1, y1) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  for (const [at, c] of [
    [0, '#f0f1f3'],
    [0.2, '#8c9096'],
    [0.42, '#d4d6da'],
    [0.62, '#5d6167'],
    [0.82, '#b3b6bb'],
    [1, '#6c7076'],
  ])
    q.addColorStop(at, c);
  return q;
};
const shape = (g, pts) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};
/* draws one corner four times */
const corners = (g, W, H, draw) => {
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    g.save();
    g.translate(sx < 0 ? W : 0, sy < 0 ? H : 0);
    g.scale(sx, sy);
    draw(sy < 0);
    g.restore();
  }
};
const plate = (g, pts, fill) => {
  shape(g, pts);
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.7)';
  g.lineWidth = 1.5;
  g.stroke();
};
function drawFrame(g, id, W, H, accent) {
  if (id === 'none') return;
  const steel = metal(g, 0, 0, W, H),
    rim = (m, cut, width, style) => {
      shape(g, [
        [m + cut, m],
        [W - m - cut, m],
        [W - m, m + cut],
        [W - m, H - m - cut],
        [W - m - cut, H - m],
        [m + cut, H - m],
        [m, H - m - cut],
        [m, m + cut],
      ]);
      g.strokeStyle = style;
      g.lineWidth = width;
      g.stroke();
    };
  g.save();
  g.lineJoin = 'miter';
  if (id === 'steel') {
    rim(17, 0, 10, '#000');
    rim(17, 0, 7, steel);
    rim(29, 0, 1.5, mix(accent, 0.75));
    corners(g, W, H, () => {
      plate(
        g,
        [
          [8, 8],
          [92, 8],
          [70, 30],
          [30, 30],
          [30, 70],
          [8, 92],
        ],
        metal(g, 0, 0, 92, 92),
      );
      for (const [x, y] of [
        [19, 19],
        [60, 19],
        [19, 60],
      ]) {
        g.beginPath();
        g.arc(x, y, 3.6, 0, 7);
        g.fillStyle = '#26282b';
        g.fill();
      }
    });
  } else if (id === 'blades') {
    rim(20, 46, 2, steel);
    rim(28, 46, 1, mix(accent, 0.6));
    corners(g, W, H, () => {
      /* two blades that cross in the corner */
      plate(
        g,
        [
          [16, 30],
          [30, 16],
          [290, 15],
          [44, 38],
        ],
        metal(g, 20, 20, 300, 40),
      );
      plate(
        g,
        [
          [30, 16],
          [16, 30],
          [15, 240],
          [38, 44],
        ],
        metal(g, 20, 20, 40, 250),
      );
      plate(
        g,
        [
          [24, 24],
          [40, 18],
          [54, 30],
          [30, 54],
          [18, 40],
        ],
        '#17181b',
      );
      g.beginPath();
      g.arc(34, 34, 5, 0, 7);
      g.fillStyle = accent;
      g.fill();
    });
  } else if (id === 'wings') {
    rim(18, 30, 9, '#000');
    rim(18, 30, 5, steel);
    rim(28, 30, 1.5, mix(accent, 0.8));
    corners(g, W, H, () => {
      /* feathers of steel like those of the Arch Knight, longest at the edge */
      const many = 5;
      for (let i = many - 1; i >= 0; i--) {
        const long = 236 * (1 - i * 0.16),
          at = 10 + i * 10;
        plate(
          g,
          [
            [12 + i * 7, at],
            [long, at - 3 + i * 3],
            [long * 0.8, at + 7 + i * 3],
            [26 + i * 7, at + 12],
          ],
          metal(g, 0, at, long, at + 20),
        );
        plate(
          g,
          [
            [at, 12 + i * 7],
            [at - 3 + i * 3, long * 0.62],
            [at + 7 + i * 3, long * 0.5],
            [at + 12, 26 + i * 7],
          ],
          metal(g, at, 0, at + 20, long * 0.62),
        );
      }
      plate(
        g,
        [
          [8, 8],
          [50, 12],
          [62, 34],
          [34, 62],
          [12, 50],
        ],
        metal(g, 0, 0, 62, 62),
      );
    });
  }
  g.restore();
}

export async function drawRankCard(c, prog, tracks, name) {
  const W = (c.width = 1600),
    H = (c.height = 900),
    g = c.getContext('2d'),
    accent = accentNow(),
    r = prog.rank,
    knight = await picture('brand.webp');
  g.fillStyle = '#08080a';
  g.fillRect(0, 0, W, H);
  glow(g, 1190, 330, 760, [
    [0, mix(accent, 0.3)],
    [0.45, mix(accent, 0.1)],
    [1, mix(accent, 0)],
  ]);
  glow(g, 1190, 380, 430, [
    [0, 'rgba(255,255,255,.07)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  /* the text side stays calm; the knight goes on top of it */
  let q = g.createLinearGradient(560, 0, 960, 0);
  q.addColorStop(0, 'rgba(8,8,10,.9)');
  q.addColorStop(1, 'rgba(8,8,10,0)');
  g.fillStyle = q;
  g.fillRect(0, 0, 960, H);
  g.fillStyle = grainOf(g);
  g.fillRect(0, 0, W, H);
  const kh = 800,
    kw = (knight.width / knight.height) * kh;
  g.drawImage(knight, 1190 - kw / 2, 22, kw, kh);
  /* the artwork ends at the waist: the floor hides that edge */
  q = g.createLinearGradient(0, 560, 0, 822);
  q.addColorStop(0, 'rgba(8,8,10,0)');
  q.addColorStop(0.62, 'rgba(8,8,10,.93)');
  q.addColorStop(1, '#08080a');
  g.fillStyle = q;
  g.fillRect(0, 560, W, H - 560);
  const x = 90;
  text(g, 'Breachpoint', x, 108, { size: 30, weight: 600 });
  const who = name.trim();
  text(g, who || r.name, x, 300, { size: 104, weight: 600, max: 780, min: 40 });
  await putBadge(g, r.tier, accent, x - 6, 348, 112);
  text(g, who ? r.name : `Rank ${r.tier + 1} of 10`, x + 130, 398, { size: 44, weight: 600, max: 520 });
  text(g, `${n0(prog.xp)} XP`, x + 130, 438, { size: 27, color: SOFT });
  const boss = prog.bosses,
    ds = Object.keys(prog.days).length,
    S = [
      [`${prog.missions.filter((m) => prog.done.has(m.id)).length}/${prog.missions.length}`, 'missions done'],
      [`${Math.min(boss, tracks.length)}/${tracks.length}`, 'bosses beaten'],
      [n0(ds), many(ds, 'daily challenge')],
    ];
  let sx = x;
  for (const [v, l] of S) {
    const a = text(g, v, sx, 560, { size: 46, weight: 600 }),
      b = text(g, l, sx, 594, { size: 22, color: SOFT });
    sx += Math.max(a.width, b.width) + 54;
  }
  strip(g, prog, tracks, accent, x, 734, W - x * 2);
  drawFrame(g, looks().frame, W, H, accent);
  return c;
}

export async function drawCertificate(c, prog, track, name) {
  const W = (c.width = 1600),
    H = (c.height = 1130),
    g = c.getContext('2d'),
    accent = accentNow(),
    d = trackDone(prog, track),
    knight = await picture('brand.webp'),
    mid = W / 2,
    boss = bossOf(track),
    rec = boss && records()[boss.id];
  g.fillStyle = '#09090b';
  g.fillRect(0, 0, W, H);
  glow(g, mid, 250, 700, [
    [0, mix(accent, 0.22)],
    [0.5, mix(accent, 0.07)],
    [1, mix(accent, 0)],
  ]);
  g.fillStyle = grainOf(g);
  g.fillRect(0, 0, W, H);
  /* a plate with cut corners, like the rank insignia */
  const plate = (o, k) => {
    g.beginPath();
    g.moveTo(o + k, o);
    g.lineTo(W - o - k, o);
    g.lineTo(W - o, o + k);
    g.lineTo(W - o, H - o - k);
    g.lineTo(W - o - k, H - o);
    g.lineTo(o + k, H - o);
    g.lineTo(o, H - o - k);
    g.lineTo(o, o + k);
    g.closePath();
  };
  g.strokeStyle = '#55565c';
  g.lineWidth = 2;
  plate(40, 54);
  g.stroke();
  g.strokeStyle = mix(accent, 0.6);
  g.lineWidth = 1;
  plate(54, 50);
  g.stroke();
  const kh = 340,
    kw = (knight.width / knight.height) * kh;
  g.drawImage(knight, mid - kw / 2, 76, kw, kh);
  const who = name.trim(),
    n = d.list.length,
    all = d.list.every((m) => bestLevel(m.id) === 'expert');
  text(g, who || 'This player', mid, 502, { size: 76, weight: 600, align: 'center', max: 1300, min: 36 });
  text(g, `finished all ${n} missions${all ? ' on Expert' : ''} of the category`, mid, 556, {
    size: 27,
    color: SOFT,
    align: 'center',
  });
  text(g, track, mid, 664, { size: 92, weight: 600, align: 'center', max: 1360 });
  text(g, 'in the game Breachpoint', mid, 716, { size: 27, color: SOFT, align: 'center' });
  const rows = Math.ceil(n / 2),
    col = 560,
    step = Math.min(34, 136 / rows);
  d.list.forEach((m, i) => {
    const cx = i < rows ? mid - col - 16 : mid + 40,
      y = 786 + (i % rows) * step;
    g.fillStyle = accent;
    g.fillRect(cx, y - 13, 5, 15);
    text(g, m.title, cx + 20, y, { size: 22, color: '#cfd0d5', max: col - 30, min: 15 });
  });
  const y = 1000;
  text(g, new Date(d.when).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), 128, y, {
    size: 25,
  });
  text(g, 'finished on', 128, y - 34, { size: 19, color: SOFT });
  if (rec) {
    text(g, `${boss.name}, on ${rec.level[0].toUpperCase() + rec.level.slice(1)}`, W - 128, y, {
      size: 25,
      align: 'right',
    });
    text(g, 'boss beaten', W - 128, y - 34, { size: 19, color: SOFT, align: 'right' });
  }
  text(g, 'A record of progress in a game. It is not a professional certificate or qualification.', mid, 1054, {
    size: 19,
    color: '#8d8e95',
    align: 'center',
  });
  return c;
}

/* ---------- the window ---------- */
export function CardApp(prog, tracks, { wm, show = '' } = {}) {
  let what = show,
    seq = 0;
  const store = globalThis.localStorage,
    canvas = h('canvas', { class: 'cd-pic', role: 'img' }),
    input = h('input', {
      type: 'text',
      maxlength: MAX,
      placeholder: 'your name',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': 'Name on the picture',
    }),
    list = h('div', { class: 'cd-list', role: 'group', 'aria-label': 'Which picture' }),
    note = h('p', { class: 'cd-note' }),
    frames = FRAMES.map((f) =>
      h('button', { 'data-frame': f.id, onclick: () => setLook({ frame: f.id }) }, h('b', {}, f.name), h('span', {})),
    ),
    border = h('div', { class: 'cd-frames', role: 'group', 'aria-label': 'Frame of the rank card' }, frames);
  input.value = cleanName(store.getItem(NAME) || '');
  const name = () => cleanName(input.value);
  const draw = async (swap) => {
    const me = ++seq,
      c = document.createElement('canvas');
    await document.fonts.load(`600 40px 'Plex Sans'`).catch(() => {});
    await document.fonts.load(`400 40px 'Plex Sans'`).catch(() => {});
    await (what ? drawCertificate(c, prog, what, name()) : drawRankCard(c, prog, tracks, name()));
    if (me !== seq) return;
    canvas.width = c.width;
    canvas.height = c.height;
    canvas.style.aspectRatio = `${c.width}/${c.height}`;
    canvas.getContext('2d').drawImage(c, 0, 0);
    canvas.setAttribute('aria-label', what ? `Certificate for ${what}` : `Rank card: ${prog.rank.name}`);
    if (swap)
      move(canvas, [
        { opacity: 0.2, transform: 'scale(.985)' },
        { opacity: 1, transform: 'none' },
      ]);
  };
  const choose = (t) => {
    what = t;
    menu();
    draw(true);
  };
  const menu = () => {
    const b = (id, label, sub, off) =>
      h(
        'button',
        {
          class: what === id ? 'on' : '',
          disabled: off,
          'aria-pressed': String(what === id),
          onclick: () => choose(id),
        },
        h('b', {}, label),
        h('span', {}, sub),
      );
    list.replaceChildren(
      b('', 'Rank card', prog.rank.name),
      ...tracks.map((t) => {
        const d = trackDone(prog, t);
        return b(t, t, d.all ? 'certificate' : `${d.n} of ${d.list.length} missions`, !d.all);
      }),
    );
    border.hidden = !!what;
    frames.forEach((b, i) => {
      const f = FRAMES[i],
        on = f.id === looks().frame;
      b.className = on ? 'on' : '';
      b.disabled = !isOpen(f);
      b.setAttribute('aria-pressed', String(on));
      b.lastChild.textContent = isOpen(f) ? '' : `Rank: ${RANKS[f.tier].name}`;
    });
    note.textContent = what
      ? 'It says which category of the game you finished. It is not a professional certificate.'
      : 'Finish every mission of a category to get its certificate.';
  };
  const file = () => `breachpoint-${what ? slug(what) : 'rank'}${name().trim() ? '-' + slug(name()) : ''}.png`,
    blob = () =>
      draw().then(
        () => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png')),
      );
  const save = async () => {
    try {
      const url = URL.createObjectURL(await blob()),
        a = h('a', { href: url, download: file() });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      play('step');
    } catch {
      wm.toast('The picture could not be made.', 'bad');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': await blob() })]);
      wm.toast('Copied. Paste it into a chat or a post.', 'good');
    } catch {
      wm.toast('This computer did not allow copying. Save the image instead.', 'warn');
    }
  };
  input.addEventListener('input', () => {
    store.setItem(NAME, name().trim());
    draw();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    }
  });
  const node = h(
    'div',
    { class: 'cardwin' },
    h(
      'div',
      { class: 'cd-in' },
      h('div', { class: 'cd-stage' }, canvas),
      h(
        'div',
        { class: 'cd-side' },
        h('label', { class: 'cd-name' }, h('span', {}, 'Name'), input),
        h(
          'div',
          { class: 'cd-do' },
          h('button', { class: 'cd-save', onclick: save }, 'Save image'),
          h('button', { onclick: copy }, 'Copy image'),
        ),
        border,
        list,
        note,
      ),
    ),
  );
  const off = prog.on(() =>
      setTimeout(() => {
        menu();
        draw();
      }, 0),
    ),
    unlook = onLooks(() => {
      menu();
      draw();
    }),
    eye = new MutationObserver(() => draw());
  eye.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return {
    icon: ICON.shield,
    title: 'Rank card',
    sub: 'save and share',
    node,
    choose,
    focus: () => input.focus(),
    dispose: () => {
      off();
      unlook();
      eye.disconnect();
      seq = -1e9;
    },
  };
}
