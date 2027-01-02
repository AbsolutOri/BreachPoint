import { h, el, md } from './dom.js';
import { ICON } from './icons.js';
import { Session, newWorld } from './session.js';
import { TermApp, LogApp, AlertApp, MapApp } from './apps.js';
import { briefing } from './knight.js';
import { Radio } from './story.js';
import { Presence } from './presence.js';
import { DifficultyPicker } from './difficulty.js';
import { MailApp } from './mail.js';
import { AirApp, hasAir } from './air.js';
import { addHintLinks, linkTerms } from './glossary.js';
import { play, tension } from './sound.js';
import { levelName } from '../missions/difficulty.js';
import { MISSIONS } from '../missions/missions.js';
import { BOSSES } from '../bosses/index.js';
import { Fight, howParts, record, records } from '../bosses/fight.js';

/* Boss fights: the cards in the mission list, the way in, the fight window and the end. */
const clock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const MET = 'bp-boss-met',
  met = () => {
    try {
      const v = JSON.parse(localStorage.getItem(MET) || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- cards ---------- */
export function bossCard(boss, done, onFight) {
  const best = records()[boss.id],
    ids = MISSIONS.filter((m) => m.track === boss.track).map((m) => m.id),
    n = ids.filter((i) => done.has(i)).length,
    look = new Presence(boss.id, { still: true });
  if (best) look.mood(0, 1);
  return {
    look,
    node: h(
      'button',
      { class: 'bcard' + (best ? ' beaten' : ''), 'data-boss': boss.id, onclick: () => onFight(boss) },
      look.node,
      h(
        'span',
        { class: 'bc-t' },
        h('small', {}, `${boss.track}, the final fight`),
        h('b', {}, boss.name),
        h('span', {}, boss.line),
      ),
      h(
        'span',
        { class: 'bc-m' },
        best
          ? h(
              'span',
              { class: 'bc-best' },
              `Beaten in ${clock(best.secs)}`,
              h('small', {}, `${best.grade}, ${levelName(best.level)}`),
            )
          : h(
              'span',
              {},
              `About ${boss.time} min, against the clock`,
              h('small', {}, n < ids.length ? `${n} of ${ids.length} missions done` : 'You are ready'),
            ),
      ),
    ),
  };
}
export function BossesApp(done, onFight) {
  const cards = BOSSES.map((b) => bossCard(b, done, onFight));
  const node = h(
    'div',
    { class: 'browser bosses' },
    h('div', { class: 'browser-top' }, DifficultyPicker()),
    h(
      'p',
      { class: 'bs-lead' },
      'One opponent for every category. It reacts to what you do, the clock is running, and you have something to lose. You can fight each of them at any time. The missions teach what you need.',
    ),
    h('div', { class: 'bs-list' }, ...cards.map((c) => c.node)),
  );
  return {
    icon: ICON.swords,
    title: 'Boss fights',
    sub: `${Object.keys(records()).length}/${BOSSES.length} beaten`,
    node,
    dispose: () => cards.forEach((c) => c.look.dispose()),
  };
}

/* ---------- the way in: a dark card with the opponent and its name ---------- */
function titleCard(boss) {
  return new Promise((resolve) => {
    const look = new Presence(boss.id, { dark: true }).mood(0.35, 1);
    let over = false;
    const root = h(
      'div',
      { class: 'bintro', role: 'dialog', 'aria-label': boss.name, onclick: () => end() },
      look.node,
      h('div', { class: 'bi-t' }, h('h1', {}, boss.name), h('p', {}, boss.line)),
    );
    const keys = (e) => {
      e.stopPropagation();
      if (['Enter', ' ', 'Escape'].includes(e.key)) {
        e.preventDefault();
        end();
      }
    };
    const end = () => {
      if (over) return;
      over = true;
      removeEventListener('keydown', keys, true);
      root.classList.add('out');
      setTimeout(() => {
        look.dispose();
        root.remove();
      }, 450);
      resolve();
    };
    addEventListener('keydown', keys, true);
    document.body.append(root);
    play('bossIn');
    setTimeout(() => {
      root.classList.add('on');
      look.hurt();
      look.mood(0.9, 1);
    }, 1500);
    setTimeout(end, 4600);
  });
}

/* ---------- the fight window ---------- */
function BossApp(fight, session, wm) {
  const { boss, level } = fight,
    look = new Presence(boss.id),
    expert = level === 'expert';
  const time = h('b', { class: 'bf-time', role: 'timer' }),
    bar = h('div', { class: 'bf-hp', role: 'img' }, ...boss.phases.map(() => h('i', {}))),
    said = h('div', { class: 'radio-last', hidden: true });
  const task = h('div', { class: 'bf-task' }),
    board = h('div', { class: 'bf-board' }),
    meter = h('div', { class: 'bf-meter', hidden: true }, h('span', {}), h('div', {}, h('i', {}))),
    count = h('span', {}),
    head = h('div', { class: 'bf-h' }, count);
  let drawn = '',
    tiles = new Map(),
    foes = new Map(),
    foeBox = null;
  const drawTask = () => {
    const text = expert ? boss.goal : fight.text('do'),
      how = expert ? '' : fight.text('how'),
      key = `${fight.at}|${text}|${how}`;
    if (key === drawn || fight.over) return;
    const same = drawn.startsWith(`${fight.at}|${text}|`),
      open = same && task.querySelector('.hint.show');
    drawn = key;
    task.innerHTML = '';
    const line = h('div', { class: 'do', html: md(text) });
    task.append(h('div', { class: 'bf-n' }, expert ? 'Your goal' : `${fight.at + 1} of ${boss.phases.length}`), line);
    if (expert) return;
    linkTerms(line);
    const hint = h('div', {
      class: 'hint',
      html: howParts(how)
        .map((p) => {
          const x = h('span', {}, p.t);
          return p.cmd ? `<code>${x.innerHTML}</code>` : x.innerHTML;
        })
        .join(' '),
    });
    if (level === 'beginner' || open) hint.classList.add('show');
    if (level !== 'beginner')
      task.append(
        h(
          'button',
          {
            class: 'hintbtn',
            'aria-expanded': String(!!open),
            onclick: (e) => {
              const on = hint.classList.toggle('show');
              e.target.textContent = on ? 'Hide how' : 'Show how';
              e.target.setAttribute('aria-expanded', String(on));
              session.terms[0]?.focus();
            },
          },
          open ? 'Hide how' : 'Show how',
        ),
      );
    linkTerms(hint);
    const script = fight.text('script');
    if (script) hint.append(h('pre', { class: 'sample' }, script));
    addHintLinks(hint, how, {});
    task.append(hint);
    if (!same) {
      task.classList.remove('in');
      void task.offsetWidth;
      task.classList.add('in');
    }
  };
  const WORD = { ok: 'safe', hurt: 'in danger', lost: 'lost', off: 'cut off', foe: 'still there', gone: 'removed' };
  const tile = (map, u, box) => {
    let n = map.get(u.id);
    if (!n) {
      n = h('div', { class: 'bu' }, h('i', {}), h('span', {}, h('b', {}), u.note && h('small', {}, u.note)));
      map.set(u.id, n);
      box.append(n);
    }
    const b = n.querySelector('b');
    if (b.textContent !== u.label) b.textContent = u.label;
    if (n.dataset.s !== u.state) {
      if (n.dataset.s && ['lost', 'gone'].includes(u.state)) n.classList.add('now');
      n.dataset.s = u.state;
      n.title = `${u.label}: ${WORD[u.state] || u.state}`;
    }
  };
  const groups = new Map();
  for (const u of fight.units) {
    const g = u.group || '';
    if (!groups.has(g)) {
      const box = h('div', { class: 'bf-units' });
      groups.set(g, box);
      board.append(g && h('h4', {}, g), box);
    }
  }
  const paint = () => {
    drawTask();
    const left = clock(fight.left);
    if (time.textContent !== left) time.textContent = left;
    time.classList.toggle('late', fight.left <= 60);
    [...bar.children].forEach((x, i) => {
      const c = i < fight.at ? 'gone' : i === fight.at ? 'now' : '';
      if (x.className !== c) x.className = c;
    });
    bar.setAttribute('aria-label', `${boss.name}: ${boss.phases.length - fight.at} of ${boss.phases.length} left`);
    for (const u of fight.units) tile(tiles, u, groups.get(u.group || ''));
    const side = boss.board?.(fight);
    if (side) {
      if (!foeBox) {
        foeBox = h('div', { class: 'bf-units foes' });
        head.before(h('div', { class: 'bf-h' }, side.title), foeBox);
      }
      side.cells.forEach((c) => tile(foes, c, foeBox));
    }
    count.textContent = `${fight.standing().length} of ${fight.units.length} ${boss.unit}`;
    if (fight.meter) {
      meter.hidden = false;
      meter.firstChild.textContent = `${fight.meter.label} ${Math.round(fight.meter.v)}`;
      const i = meter.querySelector('i');
      i.style.setProperty('--p', fight.meter.v);
      meter.classList.toggle('high', fight.meter.v >= 60);
    }
    const danger = Math.max(stake(fight), fight.left < 60 ? 1 - fight.left / 75 : 0);
    look.mood(0.12 + 0.85 * danger, fight.over && fight.result?.win ? 0 : 1 - fight.at / (boss.phases.length + 0.6));
  };
  const node = h(
    'div',
    { class: 'lesson bfight' },
    h(
      'div',
      { class: 'bf-top' },
      look.node,
      h('div', { class: 'bf-id' }, h('h2', {}, boss.name), h('span', {}, `${boss.track}, ${levelName(level)}`)),
      time,
      bar,
    ),
    h('div', { class: 'lesson-body' }, said, task, meter, head, board),
  );
  session.onSay = (t) => {
    said.hidden = false;
    said.textContent = t;
  };
  paint();
  return {
    icon: ICON.swords,
    title: 'Boss fight',
    aside: true,
    sub: boss.name,
    node,
    look,
    paint,
    focus: () => {},
    dispose: () => look.dispose(),
  };
}
/* how close the fight is to being lost, 0..1 */
const stake = (f) =>
  f.meter
    ? f.meter.v / 100
    : f.boss.floor == null
      ? 0
      : (f.units.length - f.standing().length) / (f.units.length - f.boss.floor);

/* ---------- the end ---------- */
function endCard({ fight, first, best, gained, lines, next }) {
  const { boss, level, result: r } = fight,
    look = new Presence(boss.id, { dark: true }).mood(r.win ? 0 : 0.8, r.win ? 0.25 : 1);
  return new Promise((resolve) => {
    const cell = (k, v) => h('div', {}, h('dd', {}, v), h('dt', {}, k));
    let over = false;
    const pick = (v) => {
      if (over) return;
      over = true;
      removeEventListener('keydown', keys, true);
      root.classList.add('out');
      setTimeout(() => {
        look.dispose();
        root.remove();
      }, 400);
      resolve(v);
    };
    const main = h(
        'button',
        { class: 'kbtn main', onclick: () => pick(r.win ? 'next' : 'again') },
        r.win ? next.button : 'Fight again',
      ),
      btns = [
        h('button', { class: 'kbtn', onclick: () => pick('stay') }, 'Stay in the lab'),
        r.win && h('button', { class: 'kbtn', onclick: () => pick('again') }, 'Fight again'),
        !(r.win && next.last) && h('button', { class: 'kbtn', onclick: () => pick('list') }, 'Back to the missions'),
        main,
      ].filter(Boolean);
    const root = h(
      'div',
      {
        class: 'bend ' + (r.win ? 'won' : 'lost'),
        role: 'dialog',
        'aria-label': r.win ? `${boss.name} is beaten` : `${boss.name} won`,
      },
      look.node,
      h(
        'div',
        { class: 'be-t' },
        h('h1', {}, r.win ? `${boss.name} is down` : `${boss.name} won`),
        h('p', { class: 'be-line' }, lines),
        h(
          'dl',
          {},
          r.win && cell('Result', r.grade),
          cell(r.win ? 'Time' : 'You held for', clock(r.secs)),
          boss.lose.trace ? null : cell(boss.unit, `${r.kept} of ${r.of}`),
          cell('Level', levelName(level)),
          !r.win && cell('Blows landed', `${fight.at} of ${boss.phases.length}`),
          r.win && gained > 0 && cell('Earned', `${gained} XP`),
        ),
        h(
          'p',
          { class: 'be-note' },
          !r.win
            ? 'Nothing is lost for good. It does the same things for the same reasons, so now you know some of them.'
            : first
              ? 'First time. This one is off the list.'
              : best
                ? 'Your best run against it so far.'
                : 'Your best run still stands.',
        ),
        r.win && h('p', { class: 'be-next' }, `${next.label}: `, h('b', {}, next.name)),
        h('div', { class: 'kb-btns' }, ...btns),
      ),
    );
    let open = false; /* a line still being typed must not press a button */
    const keys = (e) => {
      e.stopPropagation();
      if (!open) return e.preventDefault();
      if (e.key === 'Tab') {
        e.preventDefault();
        const i = btns.indexOf(document.activeElement);
        btns[(i + (e.shiftKey ? btns.length - 1 : 1)) % btns.length].focus();
      }
    };
    addEventListener('keydown', keys, true);
    document.body.append(root);
    setTimeout(() => {
      open = true;
      if (!over) main.focus();
    }, 900);
  });
}

/* ---------- running it ---------- */
/* api: { wm, clearAll, setSession, onWin(boss, level, result) -> xp, openMissions, next() -> what comes after a win } */
export async function startBoss(boss, api) {
  const { wm, clearAll } = api;
  clearAll();
  const w = newWorld({ speed: 1 });
  let app,
    session,
    ended = false;
  w.paused = true;
  const radio = new Radio(el('#root'), (t) => session.onSay?.(t)),
    scar = h('div', { class: 'bscar', 'aria-hidden': 'true' });
  const say = (t, kind) => {
    if (radio.q.length > 1) radio.q.splice(0, radio.q.length - 1);
    radio.say(t, kind);
  };
  const hit = (kind, d = {}) => {
    if (!app || ended) return;
    if (kind === 'land') {
      if (d.phase < boss.phases.length) play('hit');
      app.look.struck();
      return;
    }
    play(kind === 'hurt' ? 'hurt' : 'react');
    app.look.hurt();
    if (kind === 'hurt') {
      scar.classList.remove('on');
      void scar.offsetWidth;
      scar.classList.add('on');
      const t = el('#tiles') || app.node;
      t.classList.remove('b-hurt');
      void t.offsetWidth;
      t.classList.add('b-hurt');
    }
  };
  session = new Session({ w, entry: null, kind: 'boss' });
  const level = session.level;
  const tClock = h('b', {}),
    pauseBtn = h('button', { class: 'tray', onclick: () => pause() }, 'Pause');
  const change = () => {
    if (!app) return;
    app.paint();
    const t = clock(fight.left);
    if (tClock.textContent !== t) tClock.textContent = t;
  };
  const fight = new Fight(boss, w, {
    level,
    onSay: say,
    onHit: hit,
    onChange: () => {
      change();
      if (fight.over || w.paused) return;
      tension(Math.min(1, Math.max(stake(fight) * 0.8, fight.left < 60 ? 1 - fight.left / 80 : 0.12)));
      if (fight.left <= 15 && fight.left !== fight.beatAt) {
        fight.beatAt = fight.left;
        play('beat');
      }
    },
    onEnd: () => finish(),
  });
  session.entry = fight.entry;
  session.fight = fight;
  /* pausing stops the opponent and the clock, and covers the screens: no reading ahead for free */
  let cover = null;
  const pause = () => {
    if (cover || fight.over || !live) return;
    w.paused = true;
    tension(0);
    const go = h('button', { class: 'kbtn main', onclick: () => resume() }, 'Go on');
    const keys = (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') e.preventDefault();
      if (e.key === 'Escape') resume();
      go.focus();
    };
    const resume = () => {
      removeEventListener('keydown', keys, true);
      cover.remove();
      cover = null;
      if (w.dead) return;
      w.paused = false;
      session.terms[0]?.focus();
    };
    cover = h(
      'div',
      { class: 'bpause', role: 'dialog', 'aria-label': 'Paused' },
      h('h2', {}, 'Paused'),
      h('p', {}, `${boss.name} waits. ${clock(fight.left)} left.`),
      h(
        'div',
        { class: 'kb-btns' },
        h(
          'button',
          {
            class: 'kbtn',
            onclick: () => {
              resume();
              clearAll();
              api.openMissions();
            },
          },
          'Give up',
        ),
        go,
      ),
    );
    addEventListener('keydown', keys, true);
    document.body.append(cover);
    go.focus();
  };
  let live = false;
  const dispose = session.dispose.bind(session);
  session.dispose = () => {
    ended = true;
    fight.dispose();
    radio.stop();
    tension(0);
    scar.remove();
    cover?.remove();
    dispose();
  };
  api.setSession(session);
  el('#root').append(scar);
  app = BossApp(fight, session, wm);
  wm.open(app, { ws: 0, tag: 'boss' });
  wm.open(TermApp(session, fight.entry, wm), { ws: 0, tag: 'term' });
  if (w.detector) {
    wm.open(LogApp(session, wm), { ws: 1, tag: 'logs' });
    wm.open(AlertApp(session, wm), { ws: 1, tag: 'alerts' });
  }
  if (w.inbox) wm.open(MailApp(session, wm), { ws: 1, tag: 'mail' });
  if (hasAir(w)) wm.open(AirApp(session), { ws: 1, tag: 'air' });
  if (Object.keys(w.hosts).length > 1) wm.open(MapApp(session, wm), { ws: 2, tag: 'map' });
  wm.goWs(0);

  if (!met().includes(boss.id)) {
    const how = await briefing({ lines: boss.brief, go: 'Fight', skip: 'Skip', kicker: boss.track });
    if (w.dead) return;
    if (how === 'done') localStorage.setItem(MET, JSON.stringify([...new Set([...met(), boss.id])]));
  }
  await titleCard(boss);
  if (w.dead) return;
  wm.setTray([h('div', { class: 'tray live' }, h('span', { class: 'dot' }), tClock), pauseBtn]);
  live = true;
  w.paused = false;
  change();
  session.terms[0]?.focus();
  fight.start();

  async function finish() {
    const r = fight.result;
    app.paint();
    tension(0);
    wm.scenery.settle(r.win);
    pauseBtn.remove();
    app.look.mood(r.win ? 0 : 1, r.win ? 0 : 1);
    play(r.win ? 'win' : 'lose');
    document.activeElement?.blur?.();
    el('#root').classList.add(r.win ? 'b-won' : 'b-lost');
    let first = false,
      best = false,
      gained = 0;
    if (r.win) {
      first = !records()[boss.id];
      best = record(boss.id, level, r);
      gained = api.onWin(boss, level, { ...r, first }) || 0;
    }
    await wait(1900);
    el('#root').classList.remove('b-won', 'b-lost');
    if (w.dead) return;
    radio.stop();
    const next = api.next();
    const choice = await endCard({
      next,
      fight,
      first,
      best,
      gained,
      lines: r.win ? boss.win : boss.lose[r.why] || boss.lose.time,
    });
    if (w.dead) return;
    if (choice === 'again') return startBoss(boss, api);
    if (choice === 'next' && !next.last) return next.go();
    if (choice === 'next' || choice === 'list') {
      clearAll();
      return api.openMissions(boss.id);
    }
    wm.setTray([]);
    session.terms[0]?.focus();
  }
}
