import { h } from './dom.js';

/* Photo mode: the same desk without the bar, the messages and the cursor. Arrow keys change what is in the picture. */
const VIEWS = [
  ['desk', 'All windows'],
  ['one', 'One window'],
  ['wall', 'Only the wallpaper'],
];
let state = null;
export const inPhoto = () => !!state;

/* Only the desktop app can save the picture: it takes it itself, see src/main.cjs. */
const canSave = new URLSearchParams(location.search).has('drawing');

export function startPhoto(wm) {
  if (state) return;
  const body = document.body,
    hint = h('div', { class: 'ph-hint', role: 'status' });
  let view = 0,
    timer,
    busy = false;
  const key = (k, what) => h('span', {}, h('kbd', {}, k), what);
  const say = (...kids) => {
    hint.replaceChildren(...kids.filter(Boolean));
    hint.classList.remove('gone');
    clearTimeout(timer);
    timer = setTimeout(() => hint.classList.add('gone'), 3600);
  };
  const help = () =>
    say(h('b', {}, VIEWS[view][1]), key('← →', 'change'), canSave && key('Enter', 'save picture'), key('Esc', 'leave'));
  const show = (i) => {
    view = (i + VIEWS.length) % VIEWS.length;
    body.dataset.photo = VIEWS[view][0];
    help();
  };
  const keys = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || busy) return;
    if (e.key === 'Escape') stop();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') show(view + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') show(view - 1);
    else if (e.key === 'Enter' && canSave) {
      /* two frames later the hint is off the screen */
      busy = true;
      hint.hidden = true;
      requestAnimationFrame(() => requestAnimationFrame(() => window.open('breachpoint:photo')));
    } else help();
  };
  const taken = (e) => {
    busy = false;
    hint.hidden = false;
    say(e.detail ? h('span', {}, 'Saved as ', h('b', {}, e.detail)) : 'The picture could not be saved.');
  };
  const mouse = (e) => {
    if (e.type === 'pointerdown') stop();
    else if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6 && !busy) help();
  };
  const stop = () => {
    state = null;
    clearTimeout(timer);
    removeEventListener('keydown', keys, true);
    removeEventListener('bp-photo', taken);
    removeEventListener('pointermove', mouse, true);
    removeEventListener('pointerdown', mouse, true);
    body.classList.remove('photo');
    delete body.dataset.photo;
    hint.remove();
    wm.focus?.app.focus?.();
  };
  state = { stop };
  document.activeElement?.blur?.();
  addEventListener('keydown', keys, true);
  addEventListener('bp-photo', taken);
  addEventListener('pointermove', mouse, true);
  addEventListener('pointerdown', mouse, true);
  body.classList.add('photo');
  body.append(hint);
  show(0);
}
export const stopPhoto = () => state?.stop();
