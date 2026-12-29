import { h, md } from './dom.js';
import { PICON, weekRow } from './progress.js';
import { XP } from '../progress/xp.js';

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const nice = (key) =>
  new Date(key + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
function untilMidnight(now) {
  const e = new Date(now);
  e.setHours(24, 0, 0, 0);
  const m = Math.max(1, Math.ceil((e - now) / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
}

export function dailyChip(prog, onOpen) {
  const node = h('button', { class: 'pchip day', onclick: onOpen });
  const draw = () => {
    const done = !!prog.days[prog.today],
      s = prog.streak;
    node.innerHTML = '';
    node.classList.toggle('open', !done);
    node.title = done
      ? 'Daily challenge solved. Open it again'
      : s
        ? `Solve today's challenge to keep your ${s} day streak`
        : "Open today's challenge";
    node.append(
      ...[
        h('span', { class: 'ic', html: PICON.day }),
        h('span', {}, 'Daily'),
        s && h('b', {}, String(s)),
        !done && h('i', { class: 'todo' }),
      ].filter(Boolean),
    );
  };
  return { node, draw };
}

/* The panel next to the terminal: the puzzle, the answer box and the streak. */
export function DailyApp(session, prog, puzzle) {
  const t0 = Date.now();
  let tries = 0,
    over = !!prog.days[puzzle.day];
  const input = h('input', {
    placeholder: puzzle.form,
    spellcheck: 'false',
    autocomplete: 'off',
    'aria-label': puzzle.ask,
  });
  const msg = h('div', { class: 'dy-msg', role: 'status' }),
    foot = h('div', { class: 'dy-foot' }),
    time = h('span', {}, '0:00');
  const drawFoot = () => {
    foot.innerHTML = '';
    const s = prog.streak,
      today = puzzle.day === prog.today;
    foot.append(
      weekRow(prog),
      h(
        'div',
        { class: 'dy-s' },
        h('b', {}, String(s)),
        h('span', {}, 'day streak'),
        h(
          'small',
          {},
          over
            ? today
              ? `Next challenge in ${untilMidnight(prog.now())}`
              : "Today's challenge is ready"
            : `Worth ${XP.daily(prog.streakIf(puzzle.day))} XP`,
        ),
      ),
    );
  };
  const answer = (v) => {
    if (!v.trim()) return;
    const good = puzzle.check(v);
    if (over) {
      say(good, good ? 'Correct. You already solved this one, so it pays no more XP.' : 'Not that.');
      return;
    }
    tries++;
    if (!good) {
      say(false, `"${v.trim().slice(0, 40)}" is not it. Try again as often as you like.`);
      return;
    }
    over = true;
    const secs = (Date.now() - t0) / 1000;
    clearInterval(tick);
    time.textContent = mmss(secs);
    const got = prog.daily(puzzle.day, { secs, tries });
    input.value = puzzle.answer;
    say(true, `Solved in ${mmss(secs)} with ${tries === 1 ? 'one answer' : tries + ' answers'}. +${got} XP`);
    drawFoot();
  };
  const say = (ok, text) => {
    msg.className = 'dy-msg ' + (ok ? 'ok' : 'no');
    msg.textContent = text;
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') answer(input.value);
  });
  const node = h(
    'div',
    { class: 'daily' },
    h(
      'div',
      { class: 'lesson-h' },
      h('div', { class: 'track' }, `Daily challenge · ${puzzle.skill}`),
      h('h2', {}, puzzle.title),
      h('div', { class: 'dy-when' }, nice(puzzle.day), over ? null : time),
    ),
    h(
      'div',
      { class: 'lesson-body' },
      h('div', { html: md(puzzle.brief) }),
      h('div', { class: 'dy-tools' }, 'Useful here: ', ...puzzle.tools.map((t) => h('code', {}, t))),
      h(
        'div',
        { class: 'dy-q' },
        h('label', {}, puzzle.ask),
        h('div', { class: 'dy-a' }, input, h('button', { onclick: () => answer(input.value) }, 'Answer')),
        msg,
      ),
    ),
    foot,
  );
  drawFoot();
  if (over) say(true, 'You already solved this one. Play it again if you like.');
  const tick = setInterval(() => {
    if (!over) time.textContent = mmss((Date.now() - t0) / 1000);
  }, 1000);
  /* "submit" in the terminal answers too */
  const off = session.w.on((e) => {
    if (e.type === 'flag') {
      input.value = e.v;
      answer(e.v);
    }
  });
  return {
    icon: PICON.day,
    title: 'Daily challenge',
    sub: puzzle.day,
    node,
    dispose: () => {
      off();
      clearInterval(tick);
    },
  };
}
