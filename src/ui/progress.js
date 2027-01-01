import { h } from './dom.js';
import { ICON } from './icons.js';
import { insignia } from './insignia.js';
import { dailyChip } from './daily.js';
import { play } from './sound.js';
import { count, leave, move } from './motion.js';
import { rewardsOf } from './looks.js';
import { RANKS, keyOfNum, dayNum } from '../progress/xp.js';

const svg = (p) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const PICON = {
  day: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
  flame: svg('<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.500 2C11 9 10 6 12 3z"/>'),
  rank: svg(
    '<path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z"/><path d="M8 11l4 3 4-3M8 8l4 3 4-3"/>',
  ),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
};
const icon = (k) => PICON[k] || ICON[k] || ICON.check;
const n0 = (n) => n.toLocaleString('en-US');
const fill = (pct) => h('div', { class: 'xpbar' }, h('i', { style: `--p:${Math.min(1, pct) * 100}` }));

/* The last seven days, today on the right. */
export function weekRow(prog, today = prog.today) {
  const t = dayNum(today);
  return h(
    'div',
    { class: 'week' },
    ...Array.from({ length: 7 }, (_, i) => {
      const k = keyOfNum(t - 6 + i),
        on = !!prog.days[k];
      return h(
        'div',
        {
          class: 'd' + (on ? ' on' : '') + (i === 6 ? ' today' : ''),
          title: `${k}: ${on ? 'solved' : i === 6 ? 'open' : 'missed'}`,
        },
        h('span', { class: 'b', html: on ? ICON.check : '' }),
        h('span', {}, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(k + 'T00:00:00Z').getUTCDay()]),
      );
    }),
  );
}

export function ProfileApp(prog, { openCard } = {}) {
  const node = h('div', { class: 'profile' });
  const render = () => {
    const r = prog.rank,
      days = Object.keys(prog.days).length;
    const at = node.scrollTop;
    node.innerHTML = '';
    node.append(
      h(
        'div',
        { class: 'pf-head' },
        insignia(r.tier, 92),
        h(
          'div',
          { class: 'pf-id' },
          h('div', { class: 'k' }, `Rank ${r.tier + 1} of ${RANKS.length}`),
          h('h2', {}, r.name),
          fill(r.pct),
          h(
            'div',
            { class: 'pf-xp' },
            h('b', {}, `${n0(prog.xp)} XP`),
            h('span', {}, r.next ? `${n0(r.next.at - prog.xp)} XP to ${r.next.name}` : 'Highest rank reached'),
          ),
          openCard && h('button', { class: 'pf-card', onclick: () => openCard() }, 'Make a rank card'),
        ),
      ),
    );
    const stat = (v, l) => h('div', {}, h('b', {}, String(v)), h('span', {}, l));
    node.append(
      h(
        'div',
        { class: 'pf-stats' },
        stat(prog.missions.filter((m) => prog.done.has(m.id)).length + '/' + prog.missions.length, 'missions'),
        stat(prog.streak, 'day streak'),
        stat(prog.best, 'best streak'),
        stat(days, 'dailies solved'),
        stat(prog.stat('liveWins'), 'defenses won'),
      ),
    );
    node.append(
      h('h3', {}, 'Ranks'),
      h(
        'div',
        { class: 'pf-ranks' },
        ...RANKS.map((x) =>
          h(
            'div',
            { class: 'rk' + (x.tier < r.tier ? ' past' : x.tier === r.tier ? ' now' : ''), title: `${n0(x.at)} XP` },
            insignia(x.tier, 38),
            h('span', {}, x.name),
            h('small', {}, n0(x.at)),
            h(
              'small',
              { class: 'rw' },
              rewardsOf(x.tier)
                .map((w) => w.full)
                .join(', '),
            ),
          ),
        ),
      ),
    );
    const got = prog.achievements.filter((a) => prog.has(a.id));
    node.append(h('h3', {}, `Achievements ${got.length}/${prog.achievements.length}`));
    const list = [...prog.achievements].sort((a, b) => prog.has(b.id) - prog.has(a.id));
    node.append(
      h(
        'div',
        { class: 'pf-ach' },
        ...list.map((a) => {
          const has = prog.has(a.id),
            [n, of] = a.progress(prog);
          return h(
            'div',
            { class: 'ach' + (has ? ' got' : '') },
            h('span', { class: 'ai', html: icon(has ? a.icon : 'lock') }),
            h('div', {}, h('b', {}, a.name), h('p', {}, a.desc), !has && of > 1 && fill(n / of)),
            h('span', { class: 'ax' }, !has && of > 1 ? `${n}/${of}` : `+${a.xp}`),
          );
        }),
      ),
    );
    node.scrollTop = at;
  };
  const off = prog.on(() => setTimeout(render, 0));
  render();
  return { icon: PICON.rank, title: 'Rank and achievements', sub: '', node, focus: () => {}, dispose: off };
}

/* Bar chips, pop-ups and the promotion screen. Returns nothing the rest of the app needs to manage. */
export function mountProgress(wm, prog, { openProfile, openDaily, openCard }) {
  const ask = (what, run) => () => {
    if (wm.may(what)) run();
  };
  const chip = h('button', { class: 'pchip', onclick: ask('run:Rank and achievements', openProfile) });
  const daily = dailyChip(prog, ask('run:Daily challenge', openDaily));
  wm.bar.insertBefore(h('div', { class: 'pchips' }, daily.node, chip), wm.trayEls);
  let tier = -1,
    bar; /* the bar stays the same element, so it moves to its new length */
  const draw = () => {
    const r = prog.rank;
    chip.title = `${r.name}, ${n0(prog.xp)} XP. Open rank and achievements`;
    if (r.tier !== tier) {
      const up = tier >= 0;
      tier = r.tier;
      bar = fill(up ? 0 : r.pct);
      chip.replaceChildren(insignia(r.tier, 20), h('span', {}, r.name), bar);
      if (up) void bar.offsetWidth;
    }
    bar.firstChild.style.setProperty('--p', Math.min(1, r.pct) * 100);
    daily.draw();
  };
  draw();
  setInterval(daily.draw, 30000);

  let gained = 0,
    labels = [],
    timer = null;
  prog.on((e) => {
    if (e.type === 'xp') {
      gained += e.gained;
      if (e.label) labels.push(e.label);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const sum = h('b', {}, `+${n0(gained)} XP`);
        toast(wm, 'xp', sum, h('span', {}, `  ${labels[0] || ''}`));
        count(sum, 0, gained, (n) => `+${n0(n)} XP`);
        gained = 0;
        labels = [];
        draw();
      }, 250);
    }
    if (e.type === 'achievement')
      setTimeout(
        () =>
          play('flag') ||
          toast(
            wm,
            'ach-t',
            h('span', { class: 'ai', html: icon(e.a.icon) }),
            h('div', {}, h('small', {}, 'Achievement'), h('b', {}, e.a.name)),
            h('span', { class: 'ax' }, `+${e.a.xp} XP`),
          ),
        700,
      );
    if (e.type === 'achievement' && e.a.track)
      setTimeout(
        () =>
          whenFree(wm, () => {
            const t = h(
              'button',
              {
                class: 'toast cert-t',
                onclick: () => {
                  t.remove();
                  openCard(e.a.track);
                },
              },
              h('b', {}, `${e.a.track} is complete.`),
              ' Get your certificate',
            );
            wm.push(t, 12000);
          }),
        1500,
      );
    if (e.type === 'rank')
      setTimeout(() => {
        draw();
        whenFree(wm, () => promote(e.rank));
      }, 1100);
    setTimeout(draw, 0);
  });
  if (prog.isNew && prog.recovered)
    whenFree(wm, () =>
      wm.toast(`<b>Your finished missions now count.</b> ${n0(prog.xp)} XP makes you ${prog.rank.name}.`, 'warn'),
    );
}
/* wait until the boot screen and the guided tour are out of the way */
export function whenFree(wm, fn) {
  if (!wm.gate && !document.querySelector('#boot, .winband')) fn();
  else setTimeout(() => whenFree(wm, fn), 400);
}
function toast(wm, cls, ...kids) {
  wm.push(h('div', { class: 'toast ' + cls }, ...kids), 4200);
}
const prize = (tier) => {
  const won = rewardsOf(tier).map((w) => w.full);
  return won.length > 0 && h('em', {}, `Unlocked: ${won.join(', ')}`);
};
/* Never blocks the mouse or the keyboard: any key clears it, and it leaves by itself. */
export function promote(rank) {
  document.querySelector('#promote')?.remove();
  const o = h(
    'div',
    { id: 'promote', role: 'status' },
    h(
      'div',
      { class: 'band' },
      insignia(rank.tier, 128),
      h('div', { class: 'tx' }, h('span', {}, 'New rank'), h('strong', {}, rank.name), prize(rank.tier)),
    ),
  );
  const end = () => {
    window.removeEventListener('keydown', end, true);
    clearTimeout(t);
    o.classList.add('out');
    setTimeout(() => o.remove(), 450);
  };
  const t = setTimeout(end, 4200);
  setTimeout(() => window.addEventListener('keydown', end, true), 700);
  document.body.append(o);
  play('rank');
}
/* A mission is done: a narrow band with its name. It takes no clicks and no keys, and the next key clears it. */
export function missionBand(title) {
  document.querySelector('.winband')?.remove();
  const o = h(
    'div',
    { class: 'winband', role: 'status' },
    h(
      'div',
      { class: 'wb-in' },
      h('img', { src: 'brand.webp', alt: '' }),
      h('div', {}, h('span', {}, 'Mission complete'), h('strong', {}, title)),
    ),
  );
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    removeEventListener('keydown', end, true);
    leave(o, [{ opacity: 1 }, { opacity: 0 }], () => o.remove(), { ms: 260 });
  };
  document.body.append(o);
  play('recon');
  setTimeout(() => addEventListener('keydown', end, true), 600);
  setTimeout(end, 2400);
  move(
    o.firstChild,
    [
      { clipPath: 'inset(0 50% 0 50%)', opacity: 0.4 },
      { clipPath: 'inset(0 0 0 0)', opacity: 1 },
    ],
    { ms: 460 },
  );
  move(
    o.querySelector('strong'),
    [
      { transform: 'translateY(14px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { ms: 420, delay: 130 },
  );
  move(
    o.querySelector('img'),
    [
      { transform: 'scale(1.3)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { ms: 420 },
  );
}
