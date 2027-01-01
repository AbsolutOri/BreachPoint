import { h } from './dom.js';
import { ICON } from './icons.js';
import { DESKTOP } from '../engine/util.js';
import { calm, T } from './motion.js';
import { TextSizeRow } from './textsize.js';

/* Color themes. The colors themselves are the [data-theme] blocks in static/app.css.
   To add one: a block there, an entry here, and (optionally) a backdrop scene. */
export const THEMES = [
  { id: 'crimson', name: 'Crimson', about: 'The original. Black and blood red.', sys: 'BlackArch-red' },
  { id: 'archblue', name: 'Arch Blue', about: 'Deep navy with the classic Arch blue.', sys: 'Arch-blue' },
  { id: 'graphite', name: 'Graphite', about: 'Soft gray, low glare. Good for long sessions.', sys: 'Graphite' },
  { id: 'evergreen', name: 'Evergreen', about: 'Dark forest with moss highlights.', sys: 'Evergreen' },
  { id: 'daylight', name: 'Daylight', about: 'Light background for bright rooms.', sys: 'Daylight' },
];
const KEY = 'bp-theme',
  known = (id) => THEMES.some((t) => t.id === id);
const listeners = new Set();
let current = THEMES[0].id;
try {
  const saved = localStorage.getItem(KEY);
  if (known(saved)) current = saved;
} catch {
  /* storage unavailable: use the default */
}

const apply = () => {
  document.documentElement.dataset.theme = current;
  DESKTOP.theme = THEMES.find((t) => t.id === current).sys;
  listeners.forEach((f) => f(current));
};
apply();

export const getTheme = () => current;
/* calls f now and after every change */
export function onTheme(f) {
  listeners.add(f);
  f(current);
  return () => listeners.delete(f);
}
export function setTheme(id, from) {
  if (!known(id) || id === current) return;
  current = id;
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* still applies for this run */
  }
  if (document.startViewTransition && !calm()) {
    /* a click opens the new colors from that spot; with the keyboard they fade over */
    const root = document.documentElement;
    root.classList.toggle('spread', !!from);
    const v = document.startViewTransition(apply);
    v.finished.catch(() => {});
    if (from)
      v.ready.then(
        () => {
          const [x, y] = from,
            R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
          root.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
            { duration: T.scene, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
          );
        },
        () => {},
      );
  } else apply();
  window.dispatchEvent(new CustomEvent('bp-theme', { detail: id }));
}

/* ---------- backdrops: 1600x900 drawings tinted by --sc1..--sc5 ---------- */
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const n1 = (v) => v.toFixed(1);
const layer = (pts, k, extra = '') =>
  `<path d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}L1600 900L0 900Z" style="fill:var(--sc${k})${extra}"/>`;

/* jagged ridge by midpoint displacement */
function ridge(seed, y0, rough, peaks) {
  const r = rng(seed);
  let pts = peaks.map(([x, y]) => [x, y0 - y]);
  for (let d = 0, amp = rough; d < 5; d++, amp *= 0.52) {
    pts = pts.flatMap((p, i) => {
      const q = pts[i + 1];
      return q ? [p, [(p[0] + q[0]) / 2 + (r() - 0.5) * amp * 0.5, (p[1] + q[1]) / 2 + (r() - 0.5) * amp]] : [p];
    });
  }
  return pts;
}
function mountains() {
  const r = rng(77);
  let stars = '';
  for (let i = 0; i < 110; i++)
    stars += `<circle cx="${n1(r() * 1600)}" cy="${n1(r() * r() * 480)}" r="${n1(0.5 + r() * 0.8)}" opacity="${(0.15 + r() * 0.5).toFixed(2)}"/>`;
  return (
    `<g style="fill:var(--sc5)">${stars}</g>` +
    layer(
      ridge(5, 700, 60, [
        [0, 60],
        [180, 170],
        [360, 90],
        [560, 330],
        [760, 120],
        [960, 210],
        [1180, 100],
        [1390, 250],
        [1600, 110],
      ]),
      1,
    ) +
    layer(
      ridge(9, 780, 60, [
        [0, 170],
        [160, 60],
        [420, 130],
        [680, 50],
        [900, 190],
        [1120, 370],
        [1330, 130],
        [1600, 210],
      ]),
      2,
    ) +
    layer(
      ridge(21, 830, 50, [
        [0, 60],
        [250, 200],
        [470, 70],
        [760, 130],
        [1020, 40],
        [1300, 150],
        [1600, 60],
      ]),
      3,
    ) +
    layer(
      ridge(34, 880, 34, [
        [0, 90],
        [330, 40],
        [640, 90],
        [980, 30],
        [1280, 70],
        [1600, 110],
      ]),
      4,
    )
  );
}
/* one summit seen from above; every ring shares the same warp, so lines never cross */
function contours() {
  let out = '';
  for (let i = 1; i <= 34; i++) {
    const pts = [];
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * Math.PI * 2,
        base = 12 + i * 27 + i * i * 0.55;
      const warp =
        1 +
        0.17 * Math.sin(2 * a + 0.6 + i * 0.05) +
        0.09 * Math.sin(3 * a + 1.9 - i * 0.06) +
        0.035 * Math.sin(7 * a + i * 0.11);
      pts.push(`${n1(1130 + Math.cos(a) * base * warp * 1.25)} ${n1(330 + Math.sin(a) * base * warp * 0.85)}`);
    }
    out += `<path d="M${pts.join('L')}Z" style="fill:none;stroke:var(--sc1);stroke-width:${i % 5 ? 0.8 : 1.7}" opacity="${i % 5 ? 0.5 : 0.75}"/>`;
  }
  return out;
}
function forest() {
  const r = rng(43);
  const trees = (k, ground, size, step, roll) => {
    let d = `M0 900L0 ${ground}`;
    for (let x = -10; x < 1600; x += step * (0.55 + r() * 0.8)) {
      const y = ground + Math.sin(x / 210 + k * 2) * roll,
        H = size * (0.55 + r() * 0.75),
        W = H * 0.2,
        tiers = 6;
      d += `L${n1(x - W)} ${n1(y)}`;
      for (let t = 0; t < tiers; t++) {
        const f = 1 - t / tiers,
          g = 1 - (t + 1) / tiers;
        d += `L${n1(x - W * f)} ${n1(y - (H * t) / tiers)}L${n1(x - W * g * 0.62)} ${n1(y - (H * (t + 0.85)) / tiers)}`;
      }
      d += `L${n1(x)} ${n1(y - H * 1.06)}`;
      for (let t = tiers - 1; t >= 0; t--) {
        const f = 1 - t / tiers,
          g = 1 - (t + 1) / tiers;
        d += `L${n1(x + W * g * 0.62)} ${n1(y - (H * (t + 0.85)) / tiers)}L${n1(x + W * f)} ${n1(y - (H * t) / tiers)}`;
      }
      d += `L${n1(x + W)} ${n1(y)}`;
    }
    return `<path d="${d}L1600 900Z" style="fill:var(--sc${k})"/>`;
  };
  return (
    trees(1, 610, 95, 26, 26) + trees(2, 690, 150, 42, 24) + trees(3, 785, 215, 66, 20) + trees(4, 890, 300, 120, 14)
  );
}
function dunes() {
  const wave = (y, parts) =>
    Array.from({ length: 81 }, (_, i) => {
      const x = i * 20;
      return [x, y + parts.reduce((s, [amp, len, ph]) => s + amp * Math.sin(x / len + ph), 0)];
    });
  return (
    '<circle cx="1190" cy="330" r="118" style="fill:var(--sc5)"/>' +
    layer(
      wave(560, [
        [44, 230, 0.4],
        [14, 90, 1],
      ]),
      1,
    ) +
    layer(
      wave(650, [
        [50, 280, 2.6],
        [12, 110, 0],
      ]),
      2,
    ) +
    layer(
      wave(745, [
        [42, 250, 4.6],
        [14, 120, 2],
      ]),
      3,
    ) +
    layer(
      wave(830, [
        [34, 300, 1.2],
        [10, 130, 3],
      ]),
      4,
    )
  );
}
const SCENES = { archblue: mountains, graphite: contours, evergreen: forest, daylight: dunes };
const drawn = {};
/* '' means the theme uses the original moon and tool-name wall */
export const sceneFor = (id) =>
  (drawn[id] ??= SCENES[id]
    ? `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENES[id]()}</svg>`
    : '');

/* ---------- picker ---------- */
export class ThemePicker {
  constructor(onClose) {
    this.onClose = onClose;
    this.btn = h(
      'button',
      {
        id: 'theme-btn',
        title: 'Change the colors and the text size',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        onclick: () => this.toggle(),
      },
      h('span', { html: ICON.palette }),
      'Theme',
    );
    this.cards = THEMES.map((t) =>
      h(
        'button',
        {
          class: 'swatch',
          'data-theme': t.id,
          role: 'radio',
          onclick: (e) => setTheme(t.id, e.detail && [e.clientX, e.clientY]),
        },
        h(
          'span',
          { class: 'pv' },
          sceneFor(t.id) ? h('span', { class: 'scene', html: sceneFor(t.id) }) : h('span', { class: 'moon' }),
          h('span', {
            class: 'pw',
            'aria-hidden': 'true',
            html: '<span class="pt"></span><span class="pl"><span class="an-accent">root</span>@<span class="an-green">lab</span> $ nmap</span><span class="pl"><span class="an-green">open</span> <span class="an-dim">22/tcp</span></span><span class="pl"><span class="an-yellow">warn</span> <span class="an-red">alert</span></span>',
          }),
        ),
        h('span', { class: 'cap' }, h('b', {}, t.name, h('span', { html: ICON.check })), h('span', {}, t.about)),
      ),
    );
    this.box = h(
      'div',
      { class: 'box', role: 'dialog', 'aria-label': 'Color theme and text size' },
      TextSizeRow(),
      h('h2', {}, 'Color theme'),
      h('p', { class: 'lead' }, 'Click one to try it. Your choice is saved.'),
      h('div', { class: 'grid', role: 'radiogroup', 'aria-label': 'Color theme' }, this.cards),
    );
    this.root = h(
      'div',
      {
        id: 'themes',
        onmousedown: (e) => {
          if (e.target === this.root) this.hide();
        },
      },
      this.box,
    );
    this.box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.hide();
        return;
      }
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
      const i = this.cards.indexOf(document.activeElement);
      if (d && i >= 0) {
        e.preventDefault();
        const n = Math.min(Math.max(i + d, 0), this.cards.length - 1);
        this.cards[n].focus();
        setTheme(THEMES[n].id);
      }
    });
    onTheme((id) =>
      this.cards.forEach((c, i) => {
        const on = THEMES[i].id === id;
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
      }),
    );
  }
  get open() {
    return this.root.classList.contains('show');
  }
  toggle() {
    this.open ? this.hide() : this.show();
  }
  show() {
    this.root.classList.add('show');
    this.btn.setAttribute('aria-expanded', 'true');
    this.cards.find((c) => c.dataset.theme === current).focus();
  }
  hide() {
    if (!this.open) return;
    this.root.classList.remove('show');
    this.btn.setAttribute('aria-expanded', 'false');
    this.onClose?.();
  }
}
