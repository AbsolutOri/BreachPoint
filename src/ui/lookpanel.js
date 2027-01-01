import { h, ansi } from './dom.js';
import { ICON } from './icons.js';
import { TextSizeRow } from './textsize.js';
import { THEMES, onTheme, setTheme } from './theme.js';
import { drawScene } from './scenes.js';
import { OF_THEME } from './scenery.js';
import { promptText } from './prompt.js';
import { RANKS } from '../progress/xp.js';
import { CURSORS, FONTS, LOCK_AFTER, PROMPTS, WALLS, isOpen, looks, onLooks, setLook } from './looks.js';

const TABS = [
  ['colors', 'Colors'],
  ['wall', 'Wallpaper'],
  ['term', 'Terminal'],
];
const backdrop = (name) =>
  name === 'names' ? h('span', { class: 'moon' }) : h('span', { class: 'scene', html: drawScene(name) });
/* arrow keys inside a group of choices, as in any other radio group */
const arrows = (e, list, pick, cols = 1) => {
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key],
    i = list.indexOf(document.activeElement);
  if (!by || i < 0) return;
  e.preventDefault();
  const n = Math.min(Math.max(i + by, 0), list.length - 1);
  list[n].focus();
  pick(n);
};
const mark = (list, on) =>
  list.forEach((c, i) => {
    c.setAttribute('aria-checked', String(on(i)));
    c.tabIndex = on(i) ? 0 : -1;
  });

/* The panel behind the Theme button: text size, colors, wallpaper and terminal. */
export class LookPanel {
  constructor(onClose) {
    this.onClose = onClose;
    this.btn = h(
      'button',
      {
        id: 'theme-btn',
        title: 'Change the colors, the wallpaper and the terminal',
        'aria-haspopup': 'dialog',
        'aria-expanded': 'false',
        onclick: () => this.toggle(),
      },
      h('span', { html: ICON.palette }),
      'Theme',
    );
    this.tabs = TABS.map(([id, name]) =>
      h('button', { role: 'tab', 'data-tab': id, onclick: () => this.turn(id) }, name),
    );
    this.page = h('div', { class: 'look-page', role: 'tabpanel' });
    this.box = h(
      'div',
      { class: 'box', role: 'dialog', 'aria-label': 'Colors, wallpaper and terminal' },
      TextSizeRow(),
      h('div', { class: 'look-tabs', role: 'tablist' }, this.tabs),
      this.page,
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
      } else arrows(e, this.tabs, (n) => this.turn(TABS[n][0]));
    });
    this.pages = {};
    this.turn('colors');
  }
  /* a page is built when it is opened for the first time */
  turn(id) {
    this.tab = id;
    mark(this.tabs, (i) => TABS[i][0] === id);
    this.tabs.forEach((t) => t.setAttribute('aria-selected', t.getAttribute('aria-checked')));
    this.tabs.forEach((t) => t.removeAttribute('aria-checked'));
    this.page.replaceChildren((this.pages[id] ??= this[id]()));
  }
  colors() {
    const cards = THEMES.map((t) =>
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
          backdrop(OF_THEME[t.id]),
          h('span', {
            class: 'pw',
            'aria-hidden': 'true',
            html: '<span class="pt"></span><span class="pl"><span class="an-accent">root</span>@<span class="an-green">lab</span> $ nmap</span><span class="pl"><span class="an-green">open</span> <span class="an-dim">22/tcp</span></span><span class="pl"><span class="an-yellow">warn</span> <span class="an-red">alert</span></span>',
          }),
        ),
        h('span', { class: 'cap' }, h('b', {}, t.name, h('span', { html: ICON.check })), h('span', {}, t.about)),
      ),
    );
    onTheme((id) => mark(cards, (i) => THEMES[i].id === id));
    return h(
      'div',
      {
        class: 'grid',
        role: 'radiogroup',
        'aria-label': 'Color theme',
        onkeydown: (e) => arrows(e, cards, (n) => setTheme(THEMES[n].id), 3),
      },
      cards,
    );
  }
  wall() {
    const pv = h('span', { class: 'pv' });
    onTheme((id) => pv.replaceChildren(backdrop(OF_THEME[id])));
    const cards = WALLS.map((w) =>
      h(
        'button',
        { class: 'swatch wallpick', 'data-wall': w.id, role: 'radio', onclick: () => setLook({ wall: w.id }) },
        w.id === 'theme' ? pv : h('span', { class: 'pv' }, backdrop(w.id)),
        h('span', { class: 'cap' }, h('b', {}, w.name, h('span', { html: ICON.check })), h('span', { class: 'ab' })),
      ),
    );
    const locks = h('div', { class: 'choices', role: 'group', 'aria-label': 'Lock screen' });
    const times = LOCK_AFTER.map((m) =>
      h('button', { onclick: () => setLook({ lock: m }) }, m ? `${m} minutes` : 'Never'),
    );
    locks.append(...times);
    onLooks((now) => {
      mark(cards, (i) => WALLS[i].id === now.wall);
      cards.forEach((c, i) => this.gate(c, WALLS[i], WALLS[i].about));
      times.forEach((b, i) => b.setAttribute('aria-pressed', String(LOCK_AFTER[i] === now.lock)));
    });
    return h(
      'div',
      {},
      h(
        'div',
        {
          class: 'grid walls',
          role: 'radiogroup',
          'aria-label': 'Wallpaper',
          onkeydown: (e) => arrows(e, cards, (n) => setLook({ wall: WALLS[n].id }), 4),
        },
        cards,
      ),
      h('div', { class: 'look-row last' }, h('h3', {}, 'Lock screen after'), locks),
      h(
        'p',
        { class: 'look-note' },
        'Alt+L locks at once. It never comes up by itself during a mission, a boss or live defense.',
      ),
    );
  }
  term() {
    const where = { user: 'learner', host: 'tayri', dir: '~' },
      demo = h('div', { class: 'term demo', 'aria-hidden': 'true' });
    const group = (kind, list, label) => {
      const btns = list.map((x) =>
        h(
          'button',
          {
            role: 'radio',
            'data-pick': `${kind}:${x.id}`,
            style: x.css ? { fontFamily: `${x.css},monospace` } : {},
            onclick: () => setLook({ [kind]: x.id }),
          },
          h('span', {}, x.name),
          h('small', { class: 'ab' }),
        ),
      );
      onLooks((now) => {
        mark(btns, (i) => list[i].id === now[kind]);
        btns.forEach((b, i) => this.gate(b, list[i], ''));
      });
      return h(
        'div',
        { class: 'look-row' },
        h('h3', {}, label),
        h(
          'div',
          {
            class: 'choices',
            role: 'radiogroup',
            'aria-label': label,
            onkeydown: (e) => arrows(e, btns, (n) => setLook({ [kind]: list[n].id })),
          },
          btns,
        ),
      );
    };
    const flip = (key, name, about) => {
      const b = h(
        'button',
        { class: 'sw', role: 'switch', 'data-pick': key, onclick: () => setLook({ [key]: !looks()[key] }) },
        h('span', {}, h('b', {}, name), h('small', {}, about)),
        h('i', {}),
      );
      onLooks((now) => b.setAttribute('aria-checked', String(now[key])));
      return b;
    };
    onLooks((now) => {
      const p = promptText(where, now.prompt);
      demo.innerHTML = `<div class="term-out">${ansi(`${p}nmap 10.10.10.20\n\x1b[32m22/tcp\x1b[0m open  ssh\n\x1b[32m80/tcp\x1b[0m open  http\n${p}`)}<i class="cursor"></i></div>`;
    });
    return h(
      'div',
      {},
      demo,
      group('font', FONTS, 'Font'),
      group('prompt', PROMPTS, 'Prompt'),
      group('cursor', CURSORS, 'Cursor'),
      h(
        'div',
        { class: 'flips' },
        flip('blink', 'Blinking cursor', 'Off keeps it still'),
        flip('glass', 'See-through', 'The wallpaper shows behind the text'),
        flip('crt', 'Old monitor', 'Scanlines, a soft glow and dark corners'),
      ),
    );
  }
  /* a reward that is not earned yet says which rank has it */
  gate(node, item, about) {
    const open = isOpen(item),
      line = node.querySelector('.ab');
    node.classList.toggle('shut', !open);
    node.setAttribute('aria-disabled', String(!open));
    line.textContent = open ? about : `Rank: ${RANKS[item.tier].name}`;
  }
  get open() {
    return this.root.classList.contains('show');
  }
  toggle() {
    this.open ? this.hide() : this.show('colors');
  }
  show(tab = this.tab) {
    if (tab !== this.tab) this.turn(tab);
    this.root.classList.add('show');
    this.btn.setAttribute('aria-expanded', 'true');
    (this.page.querySelector('[aria-checked="true"]') || this.tabs[0]).focus();
  }
  hide() {
    if (!this.open) return;
    this.root.classList.remove('show');
    this.btn.setAttribute('aria-expanded', 'false');
    this.onClose?.();
  }
}
