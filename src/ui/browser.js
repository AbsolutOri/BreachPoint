import { h } from './dom.js';
import { ICON } from './icons.js';
import { MISSIONS, TRACKS } from '../missions/missions.js';
import { bestLevel, levelName } from '../missions/difficulty.js';
import { bossOf } from '../bosses/index.js';
import { bossCard } from './boss.js';
import { DifficultyPicker } from './difficulty.js';

/* The mission picker (shown in a window). done = Set of completed mission ids, goOn = the way back to the last one. */
export function BrowserApp(done, onPick, onCampaign, onFight, goOn) {
  const looks = [];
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
  const dots = (lv) =>
    h('span', { class: 'd' }, ...Array.from({ length: 5 }, (_, i) => h('i', { class: i < lv ? 'on' : '' })));
  TRACKS.forEach((track) => {
    const ms = MISSIONS.filter((m) => m.track === track);
    if (!ms.length) return;
    node.append(h('h3', {}, track));
    const cards = h('div', { class: 'cards' });
    ms.forEach((m) =>
      cards.append(
        h(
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
        ),
      ),
    );
    node.append(cards);
    const boss = onFight && bossOf(track);
    if (boss) {
      const c = bossCard(boss, done, onFight);
      looks.push(c.look);
      node.append(c.node);
    }
  });
  return {
    icon: ICON.book,
    title: 'Missions',
    sub: `${done.size}/${MISSIONS.length} done`,
    node,
    dispose: () => looks.forEach((l) => l.dispose()),
  };
}
