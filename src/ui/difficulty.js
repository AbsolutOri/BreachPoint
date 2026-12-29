import { h } from './dom.js';
import { LEVELS, getLevel, setLevel } from '../missions/difficulty.js';

/* The Beginner / Standard / Expert switch, used in the mission list, the campaign and every lesson. */
export function DifficultyPicker({ compact = false, get = getLevel, set = setLevel } = {}) {
  const line = h('span', { class: 'dl' });
  const btns = LEVELS.map((l) =>
    h(
      'button',
      {
        type: 'button',
        role: 'radio',
        'data-level': l.id,
        title: l.line,
        onclick: () => {
          set(l.id);
          paint();
        },
      },
      l.name,
    ),
  );
  const root = h(
    'div',
    { class: 'diff' + (compact ? ' compact' : '') },
    h('div', { class: 'seg', role: 'radiogroup', 'aria-label': 'Difficulty' }, ...btns),
    !compact && line,
  );
  const paint = () => {
    const cur = get();
    btns.forEach((b, i) => {
      const on = LEVELS[i].id === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(on));
      if (on) line.textContent = LEVELS[i].line;
    });
  };
  root.paint = paint;
  follow(root);
  paint();
  return root;
}
/* Every lesson and mission list has a switch, and windows come and go. A plain listener would keep each closed
   window, with its whole lab, in memory for good. */
function follow(root) {
  const r = new WeakRef(root),
    on = () => {
      const n = r.deref();
      if (n) n.paint();
      else window.removeEventListener('bp-difficulty', on);
    };
  window.addEventListener('bp-difficulty', on);
}
