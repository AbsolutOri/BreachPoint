import { DESKTOP } from '../engine/util.js';
import { calm, T } from './motion.js';

/* Color themes. The colors themselves are the [data-theme] blocks in static/app.css.
   To add one: a block there, an entry here, and its wallpaper in src/ui/scenery.js. */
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
