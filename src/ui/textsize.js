import { h } from './dom.js';

/* Text size of everything inside the windows, in percent. The rules that use --text are in static/app.css. */
export const SIZES = [85, 100, 115, 130, 150, 175];
const KEY = 'bp-text';
const listeners = new Set();
let current = 100;
try {
  const saved = +localStorage.getItem(KEY);
  if (SIZES.includes(saved)) current = saved;
} catch {
  /* storage unavailable: use the default */
}
const apply = () => document.documentElement.style.setProperty('--text', current / 100);
apply();

export const getTextSize = () => current;
export function setTextSize(size) {
  if (!SIZES.includes(size) || size === current) return;
  current = size;
  try {
    localStorage.setItem(KEY, size);
  } catch {
    /* still applies for this run */
  }
  apply();
  listeners.forEach((f) => f());
}
/* 1 is one size up, -1 one down, 0 back to normal */
export const stepText = (by) => setTextSize(by ? SIZES[SIZES.indexOf(current) + by] : 100);

export function TextSizeRow() {
  const btn = (by, sign, name) =>
    h('button', { class: 'kbtn', 'aria-label': name, title: name, onclick: () => stepText(by) }, sign);
  const less = btn(-1, '−', 'Smaller text (Ctrl+minus)'),
    more = btn(1, '+', 'Bigger text (Ctrl+plus)'),
    now = h('output', {});
  const paint = () => {
    now.textContent = `${current}%`;
    less.disabled = current === SIZES[0];
    more.disabled = current === SIZES.at(-1);
  };
  listeners.add(paint);
  paint();
  return h('div', { class: 'textsize' }, h('h2', {}, 'Text size'), less, now, more);
}
