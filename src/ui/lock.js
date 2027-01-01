import { h, fmtClock } from './dom.js';
import { looks } from './looks.js';
import { insignia } from './insignia.js';
import { cleanName } from './card.js';
import { move, leave } from './motion.js';

/* The lock screen. It only looks like one: any key or click opens the desk again. */
let screen = null,
  last = performance.now();
export const locked = () => !!screen;

/* This listener is the first one on the page, so the key that opens the desk does nothing else there. */
const wake = (e) => {
  last = performance.now();
  if (!screen) return;
  e.stopImmediatePropagation();
  if (e.type !== 'keydown' || e.key !== 'Tab') e.preventDefault();
  if (e.type === 'keydown' && ['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
  if (e.type === 'keydown' && e.repeat) return;
  if (e.type !== 'pointermove' && e.type !== 'wheel') unlock();
};
for (const t of ['keydown', 'pointerdown', 'wheel', 'pointermove'])
  addEventListener(t, wake, { capture: true, passive: false });

let wm, prog;
export function lock() {
  if (screen) return;
  document.activeElement?.blur?.();
  wm.hideLauncher();
  wm.themes.hide();
  const time = h('div', { class: 'lk-time' }),
    day = h('div', { class: 'lk-day' }),
    r = prog.rank,
    name = cleanName(localStorage.getItem('bp-name') || '').trim();
  const tick = () => {
    time.textContent = fmtClock();
    day.textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick();
  const clock = setInterval(tick, 1000);
  /* he is already there on his own wallpaper */
  const knight = h('img', { class: 'lk-knight', src: 'brand.webp', alt: '', hidden: looks().wall === 'hall' }),
    text = h(
      'div',
      { class: 'lk-text' },
      time,
      day,
      h(
        'div',
        { class: 'lk-rank' },
        insignia(r.tier, 46),
        h(
          'div',
          {},
          h('b', {}, name || r.name),
          h('span', {}, `${name ? r.name + ', ' : ''}${prog.xp.toLocaleString('en-US')} XP`),
        ),
      ),
    );
  const node = h('div', { class: 'lock', role: 'dialog', 'aria-label': 'Lock screen' }, knight, text);
  node.append(h('div', { class: 'lk-hint' }, 'Press any key'));
  screen = { node, clock };
  document.body.classList.add('locked');
  document.body.append(node);
  move(node, [{ opacity: 0 }, { opacity: 1 }], { ms: 420 });
  move(knight, [{ transform: 'translateY(26px)' }, { transform: 'none' }], { ms: 900 });
  move(text, [{ transform: 'translateY(14px)' }, { transform: 'none' }], { ms: 620 });
}
export function unlock() {
  if (!screen) return;
  const { node, clock } = screen;
  screen = null;
  clearInterval(clock);
  document.body.classList.remove('locked');
  node.style.pointerEvents = 'none';
  leave(node, [{ opacity: 1 }, { opacity: 0 }], () => node.remove(), { ms: 260 });
  move(
    wm.tiles,
    [
      { opacity: 0, transform: 'scale(.985)' },
      { opacity: 1, transform: 'none' },
    ],
    { ms: 300 },
  );
  wm.focus?.app.focus?.();
}
/* `free` says whether nothing is going on that an automatic lock would interrupt */
export function mountLock(wm_, prog_, free) {
  wm = wm_;
  prog = prog_;
  setInterval(() => {
    const after = looks().lock * 60000;
    if (after && !screen && performance.now() - last > after && free()) lock();
  }, 5000);
}
/* for the tests: as if nobody had touched anything for so long */
export const idleFor = (minutes) => {
  last = performance.now() - minutes * 60000;
};
