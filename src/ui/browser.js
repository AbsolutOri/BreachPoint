import { h } from './dom.js';
import { ICON } from './icons.js';
import { MAN } from '../engine/man.js';
import { MISSIONS, TRACKS } from '../missions/missions.js';
import { bestLevel, commandsIn, levelName } from '../missions/difficulty.js';
import { bossOf } from '../bosses/index.js';
import { bossCard } from './boss.js';
import { DifficultyPicker } from './difficulty.js';

/* what the search looks through: the texts, and the commands a mission needs */
const wordsOf = (m) =>
  [m.title, m.track, m.brief, ...m.steps.flatMap((s) => [s.do, ...commandsIn(s.hint, MAN)])]
    .filter((x) => typeof x === 'string')
    .join(' ')
    .replace(/[*`]/g, '')
    .toLowerCase();

/* The mission picker (shown in a window). done = Set of completed mission ids, goOn = the way back to the last one. */
export function BrowserApp(done, onPick, onCampaign, onFight, goOn) {
  const looks = [],
    groups = [];
  const node = h(
    'div',
    { class: 'browser' },
    goOn &&
      h(
        'button',
        { class: 'go-on', onclick: goOn.go },
        h('span', {}, h('small', {}, goOn.label), h('b', {}, goOn.name)),
        h('span', { class: 'kbtn main' }, goOn.button),
      ),
    h(
      'div',
      { class: 'browser-top' },
      DifficultyPicker(),
      onCampaign &&
        h(
          'button',
          { class: 'camp-link', onclick: onCampaign },
          h('img', { src: 'brand.webp', alt: '' }),
          h('span', {}, h('b', {}, 'The Ninth Night'), h('span', {}, 'Story campaign in eight chapters')),
        ),
    ),
  );
  const none = h('p', { class: 'no-hit', hidden: true });
  /* every word must be somewhere in the mission */
  const filter = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let hits = 0;
    for (const g of groups) {
      let here = 0;
      for (const [el, text] of g.found) {
        el.hidden = !words.every((w) => text.includes(w));
        if (!el.hidden) here++;
      }
      g.head.hidden = !here;
      g.cards.hidden = [...g.cards.children].every((c) => c.hidden);
      hits += here;
    }
    none.hidden = hits > 0;
    none.textContent = `No mission has "${search.value.trim()}" in it. Try a tool like nmap, or a topic like passwords.`;
  };
  const search = h('input', {
    class: 'msearch',
    type: 'search',
    placeholder: 'Search missions, topics or commands',
    'aria-label': 'Search missions',
    spellcheck: 'false',
    oninput: () => {
      filter();
      if (search.value.trim()) search.scrollIntoView({ block: 'start' }); // in a low window the hits are further down
    },
    onkeydown: (e) => {
      if (e.key === 'Escape' && search.value) {
        search.value = '';
        filter();
      } else if (e.key === 'Enter' && search.value.trim())
        node.querySelector('.card:not([hidden]), .bcard:not([hidden])')?.click();
    },
  });
  node.append(search);
  const dots = (lv) =>
    h('span', { class: 'd' }, ...Array.from({ length: 5 }, (_, i) => h('i', { class: i < lv ? 'on' : '' })));
  TRACKS.forEach((track) => {
    const ms = MISSIONS.filter((m) => m.track === track);
    if (!ms.length) return;
    const head = h('h3', {}, track),
      found = [];
    node.append(head);
    const cards = h('div', { class: 'cards' });
    ms.forEach((m) => {
      const card = h(
        'div',
        { class: 'card' + (done.has(m.id) ? ' done' : ''), 'data-id': m.id, onclick: () => onPick(m) },
        h('span', { class: 'lv' }, `L${m.level}`),
        h('h4', {}, m.title),
        h('p', {}, m.brief.replace(/[*`#]/g, '').split('\n')[0]),
        h(
          'div',
          { class: 'meta' },
          dots(m.level),
          h('span', {}, `~${m.time} min`),
          h('span', {}, `${m.steps.length} steps`),
          done.has(m.id) && bestLevel(m.id) && h('span', { class: 'best' }, levelName(bestLevel(m.id))),
        ),
      );
      found.push([card, wordsOf(m)]);
      cards.append(card);
    });
    node.append(cards);
    const boss = onFight && bossOf(track);
    if (boss) {
      const c = bossCard(boss, done, onFight);
      looks.push(c.look);
      node.append(c.node);
      found.push([c.node, `${boss.name} ${track} boss fight`.toLowerCase()]);
    }
    groups.push({ head, cards, found });
  });
  node.append(none);
  return {
    icon: ICON.book,
    title: 'Missions',
    sub: `${done.size}/${MISSIONS.length} done`,
    node,
    dispose: () => looks.forEach((l) => l.dispose()),
  };
}
