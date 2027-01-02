import { h, md, ansi, esc, el } from './dom.js';
import { ICON, roleIcon } from './icons.js';
import { Terminal } from './term.js';
import { runQuery } from '../engine/siem.js';
import { mistake } from '../engine/syntax.js';
import { MAN } from '../engine/man.js';
import { progressOf, goalOf, mustOf, commandsIn, getLevel } from '../missions/difficulty.js';
import { readCode, SIZES } from '../missions/random.js';
import { DifficultyPicker } from './difficulty.js';
import { addHintLinks, linkTerms } from './glossary.js';
import { calm, flow, move, seen, T } from './motion.js';

/* Each app returns { icon, title, sub, node, focus?, dispose? } */

export function TermApp(session, entry, wm) {
  const t = new Terminal(session, entry, { onEdit: (ctx) => wm.open(EditorApp(session, ctx, wm)) });
  session.terms.push(t);
  return {
    icon: ICON.term,
    title: 'Terminal',
    sub: `${entry.user}@${entry.host}`,
    node: t.root,
    focus: () => t.focus(),
    shown: () => t.follow(),
    term: t,
    dispose: () => {
      const i = session.terms.indexOf(t);
      if (i >= 0) session.terms.splice(i, 1);
      t.dispose();
    },
  };
}

export function EditorApp(session, ctx, wm) {
  const { host, path, user, fs } = ctx;
  const canWrite = fs.canCreate(user, path);
  const ta = h('textarea', { spellcheck: 'false' }, fs.read(path) || '');
  if (!canWrite) ta.readOnly = true;
  /* the keys of nano, and the ones Windows editors use */
  let kept = ta.value,
    warned = false;
  /* scripts: which line the cursor is on, and the first mistake */
  const place = h('span', { class: 'muted at' }),
    wrong = h('button', { class: 'wrong', hidden: true, onclick: () => goTo(wrong.line) });
  const isScript = () => /\.sh$/.test(path) || /^#!.*sh\b/.test(ta.value);
  const goTo = (n) => {
    const L = ta.value.split('\n'),
      at = L.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0);
    ta.focus();
    ta.setSelectionRange(at, at + (L[n - 1] || '').length);
  };
  const where = () => {
    place.textContent = `Line ${ta.value.slice(0, ta.selectionStart).split('\n').length}`;
  };
  const proof = () => {
    const m = isScript() ? mistake(ta.value) : null;
    wrong.hidden = !m;
    if (m) {
      wrong.line = m.line;
      wrong.textContent = `Line ${m.line}: ${/end of file/.test(m.text) ? 'the text ends, but something is still open' : m.text.replace(/^syntax error: /, '')}`;
    }
  };
  for (const e of ['keyup', 'click', 'input']) ta.addEventListener(e, where);
  let soon = 0;
  ta.addEventListener('input', () => {
    clearTimeout(soon);
    soon = setTimeout(proof, 900);
  });
  const save = (close) => {
    if (!canWrite) return;
    proof();
    fs.put(path, ta.value, fs.get(path) ? {} : { owner: user.name });
    kept = ta.value;
    session.w.emit('fs', { host: host.name, path });
    if (!ctx.far) wm.toast('Saved ' + esc(path), 'good'); // else the lab answers whether it worked
    if (close) win.close();
  };
  ta.addEventListener('keydown', (e) => {
    /* a new line starts where the one above it did */
    if (e.key === 'Enter' && !e.ctrlKey && !e.altKey && !e.isComposing && canWrite) {
      const pad = ta.value.slice(0, ta.selectionStart).match(/(?:^|\n)([ \t]*)[^\n]*$/)?.[1];
      if (pad) {
        e.preventDefault();
        ta.setRangeText('\n' + pad, ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input'));
      }
    }
    if (!e.ctrlKey || e.altKey) return;
    const k = e.code;
    if (k === 'KeyS' || k === 'KeyO') {
      e.preventDefault();
      save(false);
    } else if (k === 'KeyX' && ta.selectionStart === ta.selectionEnd) {
      e.preventDefault();
      win.close();
    }
  });
  const node = h(
    'div',
    { class: 'editor' },
    h(
      'div',
      { class: 'eh' },
      ICON_span(ICON.edit),
      h('span', {}, path),
      h('span', { class: 'muted' }, canWrite ? `${host.name} — editing` : `${host.name} — read only`),
    ),
    ta,
    h(
      'div',
      { class: 'ef' },
      h('button', { class: 'cancel', onclick: () => win.close() }, 'Close'),
      canWrite && h('button', { class: 'save', onclick: () => save(true) }, 'Save and close'),
      canWrite && h('span', { class: 'muted' }, 'Ctrl+S saves, Ctrl+X closes'),
      wrong,
      place,
    ),
  );
  const app = {
    icon: ICON.edit,
    title: 'Editor',
    sub: path.split('/').pop(),
    node,
    focus: () => ta.focus(),
    /* asked before the window closes: the first try with unsaved text only warns */
    mayClose: () => {
      if (ta.value === kept || warned === ta.value) return true;
      warned = ta.value;
      wm.toast('This file has changes that are not saved. Close again to throw them away.', 'warn');
      return false;
    },
  };
  const win = { close: () => wm.closeApp(app) };
  app._win = win;
  app.bindWin = (w) => (win.close = () => wm.close(w));
  return app;
}
const ICON_span = (i) => h('span', { class: 'ic', html: i });

/* a question step: answer here, or with `answer ...` in the terminal */
function askRow(session) {
  const input = h('input', {
    spellcheck: 'false',
    autocomplete: 'off',
    placeholder: 'your answer',
    'aria-label': 'Your answer',
  });
  const say = h('span', { class: 'say', role: 'status' });
  const go = () => {
    const v = input.value.trim();
    if (!v) return;
    const e = session.w.emit('answer', { v, reply: null });
    if (!e.reply) return;
    say.textContent = e.reply.msg;
    say.className = 'say ' + (e.reply.ok ? 'ok' : 'no');
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') go();
  });
  return h('div', { class: 'ask' }, input, h('button', { onclick: go }, 'Answer'), say);
}

/* The first click asks, the second one within three seconds does it. */
function restartButton(wm, again) {
  let timer = 0;
  const calm = () => {
    clearTimeout(timer);
    timer = 0;
    b.textContent = 'Restart';
    b.classList.remove('sure');
  };
  const b = h(
    'button',
    {
      class: 'again',
      title: 'Set this lab up again from the first step. Finished missions and XP stay.',
      onclick: () => {
        if (!wm.may('run:Restart')) return;
        if (timer) {
          calm();
          return again();
        }
        b.textContent = 'Click again to restart';
        b.classList.add('sure');
        timer = setTimeout(calm, 3000);
      },
    },
    'Restart',
  );
  return b;
}

/* again: sets the same lab up from the start. next: gives { label, name, button, go } for the row under a finished
   mission, chapters have none. */
export function LessonApp(session, wm, { again, next }) {
  const m = session.mission;
  const say = h('div', { class: 'radio-last', hidden: true });
  const head = h('div', {}),
    stepsEl = h('ul', { class: 'steps' });
  const progFill = h('i');
  const badge = h(
    'div',
    { class: 'win-badge' },
    ICON_span(ICON.check),
    m.track === 'Campaign' ? 'Chapter complete' : 'Mission complete!',
  );
  const nextRow = h('div', { class: 'next-up', hidden: true });
  const offerNext = () => {
    const n = next();
    nextRow.replaceChildren(
      h('div', {}, h('small', {}, n.label), h('b', {}, n.name)),
      h('button', { class: 'kbtn main', onclick: () => wm.may('run:Next mission') && n.go() }, n.button),
    );
  };
  /* purple team missions: which side of the attack you are on */
  const sides = h('div', { class: 'sides' }, h('span', {}, 'Attack'), h('span', {}, 'Defend'));
  let rows = [],
    doneCount = -1,
    was = [];
  /* the same steps, drawn with as much guidance as the level allows */
  const draw = () => {
    const level = session.level;
    stepsEl.className = 'steps lv-' + level;
    stepsEl.innerHTML = '';
    head.innerHTML = '';
    if (level === 'expert') {
      head.append(
        h('div', { class: 'goal' }, h('b', {}, 'Your goal'), h('div', { html: md(goalOf(m)) })),
        h('div', { class: 'locked tiny' }),
      );
    } else head.append(h('div', { html: md(m.brief) }));
    rows = m.steps.map((st, i) => {
      const box = h('div', { class: 'box' }, String(i + 1)),
        txt = h(
          'div',
          { class: 'txt' },
          h('div', { class: 'do', html: md(st.do) }),
          level !== 'expert' && st.ask && askRow(session),
        );
      if (level !== 'expert' && st.hint) {
        const hint = h(
            'div',
            { class: 'hint' },
            h('div', { html: md(st.hint) }),
            st.script && h('pre', { class: 'sample' }, st.script),
          ),
          open = level === 'beginner';
        if (open) {
          hint.classList.add('show');
          for (const k of commandsIn(st.hint, MAN))
            hint.append(h('div', { class: 'cmd-note' }, h('code', {}, k), ' ' + MAN[k].d));
        } else txt.append(h('button', { class: 'hintbtn', onclick: () => hint.classList.toggle('show') }, 'Show hint'));
        addHintLinks(hint, st.hint, { missionId: m.id, step: i });
        txt.append(hint);
      }
      const row = h('li', { class: 'step', 'data-i': i }, box, txt);
      stepsEl.append(row);
      return { row, box };
    });
    if (level !== 'expert') [head.firstChild, ...stepsEl.querySelectorAll('.do, .hint')].forEach((b) => linkTerms(b));
    stepsEl.append(h('li', { class: 'later tiny muted' }));
    if (session.w.purple) head.append(sides);
  };
  const picker = DifficultyPicker({
    compact: true,
    get: () => session.level,
    set: (id) => {
      session.setLevel(id);
      draw();
      refresh();
    },
  });
  const node = h(
    'div',
    { class: 'lesson' },
    h(
      'div',
      { class: 'lesson-h' },
      h(
        'div',
        { class: 'track' },
        m.track === 'Campaign' ? `Chapter ${m.number} · ${m.place}` : `${m.track} · Level ${m.level}`,
      ),
      h('h2', {}, m.title),
      h('div', { class: 'lesson-tools' }, picker, restartButton(wm, again)),
    ),
    h('div', { class: 'lesson-body' }, say, head, stepsEl),
    h('div', { class: 'lesson-foot' }, h('div', { class: 'bar-prog' }, progFill), badge, nextRow),
  );
  /* the next step comes into view by itself, but only as far as needed */
  const toNext = (row) => {
    const box = stepsEl.parentNode;
    if (!row || row.hidden || !seen(box)) return;
    const r = row.getBoundingClientRect(),
      b = box.getBoundingClientRect(),
      by = r.bottom > b.bottom - 14 ? Math.min(r.bottom - b.bottom + 14, r.top - b.top - 14) : 0;
    if (by > 0) box.scrollBy({ top: by / (box.currentCSSZoom || 1), behavior: calm() ? 'auto' : 'smooth' });
  };
  const refresh = () => {
    const ok = rows.map((_, i) => session.stepDone(i)),
      done = ok.filter(Boolean).length,
      firstOpen = ok.indexOf(false),
      expert = session.level === 'expert';
    rows.forEach((s, i) => {
      if (s.ok !== ok[i]) {
        s.row.classList.toggle('done', ok[i]);
        s.row.classList.toggle('just', ok[i] && s.ok === false);
        if (ok[i]) s.box.innerHTML = ICON.check;
        else s.box.textContent = String(i + 1);
        s.ok = ok[i];
      }
      s.row.classList.toggle('active', !expert && i === firstOpen);
      s.row.hidden = !ok[i] && (expert || (session.level === 'beginner' && i !== firstOpen));
    });
    [...sides.children].forEach((n, i) => n.classList.toggle('on', (session.w.purple?.side === 'blue') === !!i));
    const later = session.level === 'beginner' ? rows.filter((s) => s.row.hidden).length : 0;
    const more = later === 1 ? 'One more step after this.' : `${later} more steps after this.`;
    stepsEl.lastChild.hidden = !later;
    if (stepsEl.lastChild.textContent !== more) stepsEl.lastChild.textContent = more;
    const state = progressOf(m, session.level, (i) => ok[i]);
    if (expert) {
      const need = new Set([...mustOf(m), m.steps.length - 1]).size;
      head.querySelector('.locked').textContent = state.won
        ? ''
        : state.flagOnly
          ? 'You have the flag, but the job is not finished. Read the goal again.'
          : `What you achieve shows up here. ${need - state.left.length} of ${need} done.`;
    }
    progFill.style.setProperty('--p', (expert ? (state.won ? 1 : done / (rows.length + 1)) : done / rows.length) * 100);
    if (done > doneCount) {
      if (doneCount >= 0) toNext(rows[firstOpen]?.row);
      if (doneCount >= 0 && !state.won && m.track !== 'Campaign')
        wm.toast(
          expert
            ? 'That counted ✓'
            : `${ok
                .map((x, i) => (x && !was[i] ? i + 1 : 0))
                .filter(Boolean)
                .map((n) => `Step ${n}`)
                .join(' and ')} done ✓`,
          'good',
        );
      doneCount = done;
    }
    was = ok;
    if (badge.classList.contains('show') !== state.won) badge.classList.toggle('show', state.won);
    if (state.won && !session._won) session.win();
    if (next && nextRow.hidden === state.won) {
      if (state.won) offerNext(); // after win(), so this mission counts as done
      nextRow.hidden = !state.won;
    }
  };
  session.onSay = (text) => {
    say.hidden = false;
    say.textContent = text;
  };
  draw();
  const off = session.w.on(() => refresh());
  session.onCheck = refresh;
  refresh();
  return {
    icon: ['Defense', 'Phishing'].includes(m.track)
      ? ICON.shield
      : ['Attack', 'Purple Team'].includes(m.track)
        ? ICON.target
        : m.track === 'Wireless'
          ? ICON.wifi
          : ICON.book,
    title: 'Lesson',
    sub: m.title,
    node,
    focus: refresh,
    dispose: () => off(),
  };
}

export function LogApp(session, wm) {
  const w = session.w;
  const input = h('input', { placeholder: 'e.g.  type:ssh_fail | count by ip > 5 in 60s', spellcheck: 'false' });
  const result = h('div', { class: 'result' });
  const summary = h('div', { class: 'summary', style: { display: 'none' } });
  const chips = [
    'type:ssh_fail | count by ip > 5 in 60s',
    'source:auth "Failed password"',
    'type:ssh_ok',
    'type:privesc',
    'type:useradd',
    'source:web status:404',
    '"union select"',
  ];
  let last = '',
    fresh = [],
    due = false;
  const said = (t) => {
    summary.style.display = 'block';
    summary.textContent = t;
  };
  const recent = () => said(`${w.events.length} matching events (showing recent)`),
    end = () => {
      result.scrollTop = result.scrollHeight;
    };
  /* what the player asked for */
  const render = (q) => {
    last = q;
    fresh = [];
    result.innerHTML = '';
    let r;
    try {
      r = runQuery(q || '', w.events);
    } catch (e) {
      said(e.message);
      return;
    }
    if (r.groups) {
      summary.style.display = 'block';
      summary.innerHTML = `${r.hits.length} events match. ${r.alerts.length ? `<span class="an-yellow">⚠ ${r.alerts.length} group(s) cross the threshold.</span>` : 'No group crosses the threshold.'}`;
      r.groups.slice(0, 30).forEach(([k, n]) => {
        const hot = r.alerts.some((a) => a.key === k);
        result.append(
          h('div', { class: 'grp' }, h('span', { class: hot ? 'an-yellow' : '' }, k || '(all)'), h('b', {}, String(n))),
        );
      });
    } else {
      if (q) said(`${r.hits.length} matching events`);
      else recent();
      result.append(...(q ? r.hits.slice(-400) : w.events.slice(-250)).map(logLine));
    }
    session.onLogQuery?.(q, r);
    end();
  };
  /* the live tail: only the new lines are added, once per frame, and it stays put while you read further up */
  const tail = () => {
    due = false;
    const add = fresh.slice(-250);
    fresh = [];
    if (last || !add.length) return;
    const on = seen(result),
      low = on && result.scrollHeight - result.scrollTop - result.clientHeight < 40;
    result.append(...add.map(logLine));
    if (!on || low) while (result.childElementCount > 250) result.firstChild.remove();
    recent();
    if (low) end();
  };
  const go = () => render(input.value.trim());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') go();
  });
  const node = h(
    'div',
    { class: 'logv' },
    h('div', { class: 'q' }, input, h('button', { onclick: go }, 'Search')),
    h(
      'div',
      { class: 'chips' },
      ...chips.map((c) =>
        h(
          'button',
          {
            onclick: () => {
              input.value = c;
              go();
            },
          },
          c,
        ),
      ),
    ),
    summary,
    result,
  );
  const off = w.on((e) => {
    if (e.type !== 'log' || last) return;
    fresh.push(e.ev);
    if (!due) {
      due = true;
      requestAnimationFrame(tail);
    }
  });
  render('');
  return {
    icon: ICON.log,
    title: 'Log Search',
    sub: 'SOC',
    node,
    focus: () => input.focus(),
    shown: end,
    dispose: () => off(),
  };
}
function logLine(e) {
  const t = new Date(e.t);
  const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;
  return h('div', {
    class: 'le hit',
    html: `<span class="t">${hh}</span><span class="s">${esc(e.source)}</span><span>${esc(e.host)} ${esc(e.msg)}</span>`,
  });
}

export function AlertApp(session, wm) {
  const w = session.w;
  const list = h('div', {});
  const node = h('div', { class: 'alerts' }, list);
  const empty = h('div', { class: 'pad muted tiny' }, 'No alerts yet. Detection rules are watching the live logs.');
  list.append(empty);
  const add = (a) => {
    empty.remove();
    const n = h(
      'div',
      { class: 'alert ' + a.sev },
      h(
        'div',
        { class: 'top' },
        h('span', { class: 'pill ' + a.sev }, a.sev.toUpperCase()),
        h('span', { class: 'nm' }, a.rule),
        a.ip && h('span', { class: 'ip' }, a.ip),
      ),
      linkTerms(h('div', { class: 'tip' }, a.tip || '')),
    );
    return n;
  };
  w.alerts.forEach((a) => list.prepend(add(a)));
  const off = w.on((e) => {
    if (e.type === 'alert') {
      const n = add(e.alert);
      flow(list, () => list.prepend(n));
      if (seen(n))
        move(
          n,
          [
            { transform: 'translateX(18px)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { ms: T.move },
        );
      wm.toast(`⚠ ${esc(e.alert.rule)}${e.alert.ip ? ' — ' + esc(e.alert.ip) : ''}`, 'warn');
    }
  });
  return { icon: ICON.bell, title: 'Alerts', sub: 'live', node, dispose: () => off() };
}

export function MapApp(session, wm) {
  const w = session.w,
    NS = 'http://www.w3.org/2000/svg',
    svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'links');
  const node = h('div', { class: 'map' }, svg);
  let pos = {},
    wires = [],
    nodes = new Map(),
    lines = new Map(),
    drawn = '';
  /* where everything is */
  const plan = (hosts, W, H) => {
    const you = hosts.filter((x) => x.kind === 'you'),
      servers = hosts.filter((x) => x.kind !== 'you');
    pos = {};
    wires = [];
    const cx = W / 2,
      low = H < 260;
    node.classList.toggle('low', low);
    you.forEach((hh, i) => (pos[hh.name] = [W * 0.5 + (i - (you.length - 1) / 2) * 150, H - (low ? 40 : 64)]));
    servers.forEach((hh, i) => {
      const a = Math.PI * (0.18 + 0.64 * (servers.length === 1 ? 0.5 : i / (servers.length - 1)));
      pos[hh.name] = [cx + Math.cos(a - Math.PI) * Math.min(W, 560) * 0.37, low ? 36 : 70 + (i % 2) * 36];
    });
    if (w.routed) {
      /* routers in the middle, each network's machines side by side above them */
      const row = (L, y, dy) => L.forEach((q, i) => (pos[q.name] = [(W * (i + 1)) / (L.length + 1), y + (i % 2) * dy]));
      const seg = (q) => q.nics[0].seg;
      row(
        servers.filter((q) => !q.forward || !q.role.includes('Router')).sort((p, q) => (seg(p) < seg(q) ? -1 : 1)),
        low ? 32 : 60,
        low ? 0 : 34,
      );
      row(
        servers.filter((q) => q.forward && q.role.includes('Router')),
        H * 0.52,
        0,
      );
    }
    const wire = (y, hh) => wires.push([y.name, hh.name, hh.isolated]);
    /* routed worlds: draw the real cables, machine to router. Otherwise: who you can reach. */
    if (w.routed)
      hosts.forEach((a, i) =>
        hosts.slice(i + 1).forEach((b) => {
          const up = (q) => q.nics.filter((n) => n.up).map((n) => n.seg);
          if ((a.forward || b.forward || hosts.length === 2) && up(a).some((s) => up(b).includes(s))) wire(a, b);
        }),
      );
    else for (const hh of servers) for (const y of you) if (y.ips.some((i) => w.routable(i, hh.ips[0]))) wire(y, hh);
    /* random networks: the cables further in */
    for (const [a, b] of w.cables || []) if (pos[a] && pos[b]) wire(w.hosts[a], w.hosts[b]);
  };
  /* Machines and cables stay the same elements, so a change of state is a change you can see happen. */
  const render = () => {
    const hosts = Object.values(w.hosts).filter((hh) => !w.unseen?.has(hh.name)),
      W = node.clientWidth || 520,
      H = node.clientHeight || 360;
    plan(hosts, W, H);
    const cls = (hh) =>
      'node' +
      (hh.kind === 'you' ? ' you' : '') +
      (hh.down ? ' down' : '') +
      (hh.isolated ? ' iso' : '') +
      (hh.kind === 'foe' ? ' owned' : '') +
      (hh.sessions.some((sx) => /203\.0\.113|198\.51/.test(sx.src)) || hh._owned ? ' owned' : '');
    const now = JSON.stringify([pos, wires, hosts.map((hh) => [hh.name, cls(hh), hh.ips[0]])]);
    if (now === drawn) return;
    const first = !drawn;
    drawn = now;
    const keep = new Set(wires.map(([a, b]) => a + ' ' + b));
    for (const [k, l] of lines)
      if (!keep.has(k)) {
        l.remove();
        lines.delete(k);
      }
    for (const [a, b, iso] of wires) {
      let l = lines.get(a + ' ' + b);
      const isNew = !l;
      if (isNew) {
        l = document.createElementNS(NS, 'line');
        lines.set(a + ' ' + b, l);
        svg.append(l);
      }
      [
        ['x1', pos[a][0]],
        ['y1', pos[a][1]],
        ['x2', pos[b][0]],
        ['y2', pos[b][1]],
        ['class', iso ? 'ln iso' : 'ln'],
      ].forEach(([k, v]) => l.setAttribute(k, v));
      if (isNew && !first && seen(node)) move(l, [{ opacity: 0 }, { opacity: 1 }], { ms: 400 });
    }
    for (const [k, n] of nodes)
      if (!pos[k]) {
        n.root.remove();
        nodes.delete(k);
      }
    for (const hh of hosts) {
      let n = nodes.get(hh.name);
      if (!n) {
        const box = h('div', { class: 'box', html: roleIcon(hh) }),
          ip = h('div', { class: 'ip' });
        n = { root: h('div', {}, box, h('div', { class: 'lab' }, hh.name), ip), ip };
        nodes.set(hh.name, n);
        node.append(n.root);
      }
      const c = cls(hh),
        [x, y] = pos[hh.name] || [W / 2, H / 2],
        fell = c.includes('owned') && !n.root.classList.contains('owned') && !first;
      n.root.className = c;
      n.root.style.left = x + 'px';
      n.root.style.top = y + 'px';
      n.ip.textContent = hh.ips[0] || 'link down';
      if (fell && seen(node))
        move(n.root.firstChild, [{ transform: 'scale(1.22)' }, { transform: 'none' }], { ms: 420 });
    }
  };
  /* traffic: a dot travels along the cables between two machines. A few at a time are enough to see who talks to whom. */
  let dots = 0,
    lastDot = 0;
  const traffic = (p) => {
    const t = performance.now();
    if (!p || dots >= 5 || t - lastDot < 90 || calm() || !seen(node)) return;
    const at = (ip) => Object.values(w.hosts).find((x) => x.ips.includes(ip))?.name,
      a = at(p.src),
      b = at(p.dst);
    if (!a || !b || a === b || !pos[a] || !pos[b]) return;
    const near = (n) => wires.filter((x) => !x[2] && x.includes(n)).map((x) => (x[0] === n ? x[1] : x[0]));
    let way = near(a).includes(b) ? [a, b] : null;
    if (!way) {
      const mid = near(a).find((m) => near(m).includes(b));
      if (mid) way = [a, mid, b];
    }
    if (!way) return;
    lastDot = t;
    dots++;
    const d = h('i', { class: 'pkt' });
    node.append(d);
    const go = move(
      d,
      way.map((n) => ({ transform: `translate(${pos[n][0]}px,${pos[n][1]}px)` })),
      { ms: 420 * (way.length - 1), ease: 'ease-in-out', hold: true },
    );
    const end = () => {
      dots--;
      d.remove();
    };
    if (go) go.finished.then(end, end);
    else end();
  };
  let due = false;
  const soon = () => {
    if (due) return;
    due = true;
    requestAnimationFrame(() => {
      due = false;
      render();
    });
  };
  const off = w.on((e) => {
    if (e.type === 'pkt') traffic(w.packets.at(-1));
    else if (['hosts', 'fw', 'isolate', 'login', 'priv', 'svc', 'net'].includes(e.type)) soon();
  });
  render();
  const fit = new ResizeObserver(() => {
    if (node.clientWidth) render();
  });
  fit.observe(node);
  return {
    icon: ICON.map,
    title: 'Network Map',
    sub: 'lab',
    node,
    focus: render,
    shown: render,
    dispose: () => {
      off();
      fit.disconnect();
    },
  };
}

/* new networks, and the code of this one to play it again or give to a friend */
function netBar(session) {
  const code = session.random?.code,
    say = h('span', { class: 'tiny no', role: 'status' });
  const field = h('input', {
    class: 'mono',
    placeholder: 'K7QF-3',
    'aria-label': 'Network code',
    maxlength: 8,
    spellcheck: 'false',
    oninput: () => (say.textContent = ''),
    onkeydown: (e) => e.key === 'Enter' && go(),
  });
  const go = () => {
    const c = readCode(field.value);
    if (c) session.openNet(c);
    else say.textContent = 'A code looks like K7QF-3.';
  };
  return h(
    'div',
    { class: 'netbar' },
    code
      ? h(
          'div',
          {},
          h('span', {}, 'Random network ', h('b', { class: 'mono' }, code)),
          h('button', { onclick: () => session.openNet(code) }, 'Start over'),
        )
      : null,
    h(
      'div',
      {},
      h('span', {}, code ? 'New network' : 'Random network'),
      ...SIZES.map((n) => h('button', { onclick: () => session.openNet(n) }, `${n} machines`)),
    ),
    h('div', {}, h('span', {}, 'Play a code'), field, h('button', { onclick: go }, 'Open'), say),
  );
}
/* what gets you to the first flag you do not have yet */
function wayTo(stage) {
  const typed = stage.steps.flatMap((s) => [s, ...(s.a || []).map((a) => ({ answer: a }))]);
  return h(
    'div',
    { class: 'netway' },
    h('div', { html: md(stage.say) }),
    ...typed
      .map((s, i) => {
        const own = s.desk && !typed[i - 1]?.desk ? h('div', { class: 'tiny muted' }, 'In a second terminal:') : null;
        const back = !s.desk && typed[i - 1]?.desk ? h('div', { class: 'tiny muted' }, 'Back in the first one:') : null;
        return [
          own || back,
          s.answer
            ? h('div', { class: 'tiny muted' }, 'password: ', h('code', {}, s.answer))
            : h('code', { class: 'line' }, s.c, s.again ? h('span', { class: 'muted' }, '   (repeat)') : null),
        ];
      })
      .flat(),
    stage.steps.some((s) => s.c.includes('COOKIE'))
      ? h('div', { class: 'tiny muted' }, 'COOKIE is the long value after session= in the answer to your login.')
      : null,
  );
}

export function ScoreApp(session, wm) {
  const node = h('div', { class: 'score' }),
    bar = session.openNet ? netBar(session) : null;
  let had = new Set(session.flagsFound),
    shown = null, // the flag whose way is open
    drawn = '';
  const state = () => `${session.flagsFound.size} ${getLevel()}`;
  const render = () => {
    drawn = state();
    node.replaceChildren();
    const next =
      session.random && getLevel() !== 'expert' && session.random.stages.find((s) => !session.flagsFound.has(s.flag));
    const got = session.flagsFound,
      was = had;
    had = new Set(got);
    node.append(
      h(
        'div',
        { class: 'pad tiny muted' },
        `${got.size} of ${session.targets.length} flags found. Use  submit FLAG{...}  in the terminal.`,
        session.random && !got.size ? ` Start with  nmap -sn ${session.random.range}` : '',
      ),
    );
    session.targets.forEach((t) => {
      const has = got.has(t.flag);
      node.append(
        h(
          'div',
          { class: 'row score ' + (has ? (was.has(t.flag) ? 'got' : 'got just') : '') },
          ICON_span(ICON.flag),
          h(
            'div',
            {},
            linkTerms(h('div', { class: 'fl' }, t.name)),
            has
              ? h('div', { class: 'tiny', style: { color: 'var(--green)', fontFamily: 'var(--mono)' } }, t.flag)
              : null,
          ),
          next?.flag === t.flag
            ? h(
                'button',
                {
                  class: 'how',
                  'aria-expanded': String(shown === t.flag),
                  onclick: () => {
                    shown = shown === t.flag ? null : t.flag;
                    render();
                  },
                },
                shown === t.flag ? 'Hide' : 'Show me how',
              )
            : null,
          h('span', { class: 'st' }, has ? 'captured' : 'hidden'),
        ),
      );
      if (next?.flag === t.flag && shown === t.flag) node.append(wayTo(next));
    });
    if (bar) node.append(bar);
  };
  const off = session.w.on((e) => {
    if (e.type === 'flag') render();
  });
  render();
  return {
    icon: ICON.flag,
    title: 'Flags',
    sub: `${session.flagsFound.size}/${session.targets.length}`,
    node,
    /* a click focuses the window first: redrawing then would take the button from under the mouse */
    focus: () => state() === drawn || render(),
    dispose: () => off(),
  };
}

export function HelpApp() {
  const node = h('div', { class: 'help-sc' });
  node.innerHTML = `
  <h3>What is this?</h3>
  <p>Breachpoint teaches cybersecurity by letting you <strong>do it</strong>. Everything runs inside a self-contained simulation called <strong>TAyriBox</strong> — a fake network of fake machines. Nothing you type here can reach a real computer, so you can attack and defend freely and legally.</p>
  <h3>Guided tour</h3>
  <p>The Arch Knight can show you around at any time. Open the launcher and choose <strong>Guided tour</strong>.</p>
  <h3>Keyboard</h3>
  <table>
  <tr><td>Ctrl+Space / Alt+D</td><td>Open the app launcher</td></tr>
  <tr><td>Alt+1..5</td><td>Switch workspace</td></tr>
  <tr><td>Alt+Enter</td><td>New terminal</td></tr>
  <tr><td>Alt+W</td><td>Close the focused window</td></tr>
  <tr><td>Ctrl+Tab</td><td>Cycle focus between windows</td></tr>
  <tr><td>Tab (in terminal)</td><td>Auto-complete commands and paths</td></tr>
  <tr><td>Ctrl+C</td><td>Stop a running command, or copy the text you selected</td></tr>
  <tr><td>Ctrl+V / right click</td><td>Paste. Several lines run one after the other</td></tr>
  <tr><td>Ctrl+U / Ctrl+W</td><td>Clear the line / the last word</td></tr>
  <tr><td>F1</td><td>Open the glossary</td></tr>
  <tr><td>Ctrl+plus / Ctrl+minus</td><td>Bigger or smaller text. Ctrl+0 is the normal size</td></tr>
  <tr><td>Alt+L</td><td>Lock screen</td></tr>
  <tr><td>Ctrl+M</td><td>Sound on or off</td></tr>
  <tr><td>Ctrl+click (in terminal)</td><td>Explain the word you click</td></tr>
  </table>
  <h3>Make it yours</h3>
  <p>Click <strong>Theme</strong> at the right end of the top bar. There you change the colors, the text size, the wallpaper, and the font, prompt and cursor of the terminal. New ranks unlock more wallpapers, prompts and frames for your rank card.</p>
  <h3>Pictures</h3>
  <p>Open the launcher and choose <strong>Photo mode</strong>. It hides the top bar and the messages, so you get a clean picture of your desk.</p>
  <h3>Sound</h3>
  <p>Click <strong>Sound</strong> in the top bar for the volume. Key clicks and the sound of the server room have their own switches. The room gets louder while you are under attack.</p>
  <h3>When a command fails</h3>
  <p>The Arch Knight says in one line what went wrong with it. He stays quiet on Expert. To turn him off, open the launcher and choose <strong>Mistake coach</strong>.</p>
  <h3>Boss fights</h3>
  <p>Every category in <strong>Missions</strong> ends with one opponent. It reacts to you, the clock runs, and you have something to lose. You can try one at any time, as often as you like. Press <strong>Pause</strong> in the top bar when you need a break.</p>
  <h3>Words you do not know</h3>
  <p>Click any word with a <span class="gl-sample">dotted line</span> under it for a plain explanation. Under every hint are links to the <strong>Glossary</strong>, which takes the command in the hint apart and shows how it works. It has every term and command in one place, with a search box.</p>
  <h3>In the terminal</h3>
  <p>Type <code>help</code> to list every command on the machine, and <code>man nmap</code> (or any command) for how to use it with examples. Start with the <strong>Foundations</strong> missions if the terminal is new to you.</p>
  <h3>Going on where you were</h3>
  <p>The button at the top of <strong>Missions</strong> takes you back to the last mission you played. If you finished it, it has the next one. A mission always starts from its first step.</p>
  <h3>Starting over</h3>
  <p>If you break something in the lab, click <strong>Restart</strong> at the top of the lesson, twice. The machines come back as new, and your XP and finished missions stay.</p>
  <h3>After a mission</h3>
  <p>Press <strong>Next mission</strong> at the bottom of the lesson to go on. Until then the lab stays open, so look around as long as you like.</p>
  <h3>Your save</h3>
  <p>Progress and settings stay on this computer. Open the launcher and choose <strong>Save backup</strong> to keep them in a file, or to bring them to another computer.</p>
  <h3>Random networks</h3>
  <p>Choose <strong>TAyriBox random network</strong> in the launcher for a network nobody has seen, with its own way in. The <strong>Flags</strong> window on workspace 2 has its code: type the same code later, or give it to a friend, and the same network comes back. If you are stuck there, press <strong>Show me how</strong>.</p>
  <h3>Flags</h3>
  <p>Challenges hide a <code>FLAG{...}</code>. When you find one, hand it in with <code>submit FLAG{...}</code>.</p>`;
  node.querySelectorAll('p').forEach((p) => linkTerms(p));
  return { icon: ICON.help, title: 'Help', sub: 'getting started', node };
}
export { ICON_span };
