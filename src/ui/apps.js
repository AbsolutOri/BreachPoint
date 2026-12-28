import { h, md, ansi, esc, el } from './dom.js';
import { ICON, roleIcon } from './icons.js';
import { Terminal } from './term.js';
import { runQuery } from '../engine/siem.js';
import { MAN } from '../engine/man.js';
import { progressOf, goalOf, mustOf, commandsIn } from '../missions/difficulty.js';
import { DifficultyPicker } from './difficulty.js';
import { addHintLinks, linkTerms } from './glossary.js';

/* Each app returns { icon, title, sub, node, focus?, dispose? } */

export function TermApp(session, entry, wm) {
  const t = new Terminal(session, entry, { onEdit: (ctx) => wm.open(EditorApp(session, ctx, wm)) });
  session.terms.push(t);
  return { icon: ICON.term, title: 'Terminal', sub: `${entry.user}@${entry.host}`, node: t.root, focus: () => t.focus(), shown: () => t.follow(), term: t, dispose: () => { const i = session.terms.indexOf(t); if (i >= 0) session.terms.splice(i, 1); } };
}

export function EditorApp(session, ctx, wm) {
  const { host, path, user, fs } = ctx; const canWrite = fs.canCreate(user, path);
  const ta = h('textarea', { spellcheck: 'false' }, fs.read(path) || '');
  if (!canWrite) ta.readOnly = true;
  /* the keys of nano, and the ones Windows editors use */
  let kept = ta.value, warned = false;
  const save = (close) => { if (!canWrite) return; fs.put(path, ta.value, fs.get(path) ? {} : { owner: user.name }); kept = ta.value; session.w.emit('fs', { host: host.name, path }); wm.toast('Saved ' + esc(path), 'good'); if (close) win.close(); };
  ta.addEventListener('keydown', (e) => {
    if (!e.ctrlKey || e.altKey) return; const k = e.code;
    if (k === 'KeyS' || k === 'KeyO') { e.preventDefault(); save(false); } else if (k === 'KeyX' && ta.selectionStart === ta.selectionEnd) { e.preventDefault(); win.close(); }
  });
  const node = h('div', { class: 'editor' },
    h('div', { class: 'eh' }, ICON_span(ICON.edit), h('span', {}, path), h('span', { class: 'muted' }, canWrite ? `${host.name} — editing` : `${host.name} — read only`)),
    ta,
    h('div', { class: 'ef' },
      h('button', { class: 'cancel', onclick: () => win.close() }, 'Close'),
      canWrite && h('button', { class: 'save', onclick: () => save(true) }, 'Save and close'), canWrite && h('span', { class: 'muted' }, 'Ctrl+S saves, Ctrl+X closes')),
  );
  const app = { icon: ICON.edit, title: 'Editor', sub: path.split('/').pop(), node, focus: () => ta.focus(),
    /* asked before the window closes: the first try with unsaved text only warns */
    mayClose: () => { if (ta.value === kept || warned === ta.value) return true; warned = ta.value; wm.toast('This file has changes that are not saved. Close again to throw them away.', 'warn'); return false; } };
  const win = { close: () => wm.closeApp(app) }; app._win = win; app.bindWin = (w) => (win.close = () => wm.close(w));
  return app;
}
const ICON_span = (i) => h('span', { class: 'ic', html: i });

/* a question step: answer here, or with `answer ...` in the terminal */
function askRow(session) {
  const input = h('input', { spellcheck: 'false', autocomplete: 'off', placeholder: 'your answer', 'aria-label': 'Your answer' }); const say = h('span', { class: 'say', role: 'status' });
  const go = () => { const v = input.value.trim(); if (!v) return; const e = session.w.emit('answer', { v, reply: null }); if (!e.reply) return; say.textContent = e.reply.msg; say.className = 'say ' + (e.reply.ok ? 'ok' : 'no'); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  return h('div', { class: 'ask' }, input, h('button', { onclick: go }, 'Answer'), say);
}

export function LessonApp(session, wm) {
  const m = session.mission; const say = h('div', { class: 'radio-last', hidden: true });
  const head = h('div', {}), stepsEl = h('ul', { class: 'steps' });
  const progFill = h('i'); const badge = h('div', { class: 'win-badge' }, ICON_span(ICON.check), m.track === 'Campaign' ? 'Chapter complete' : 'Mission complete!');
  let rows = [], doneCount = -1, was = [];
  /* the same steps, drawn with as much guidance as the level allows */
  const draw = () => {
    const level = session.level; stepsEl.className = 'steps lv-' + level; stepsEl.innerHTML = ''; head.innerHTML = '';
    if (level === 'expert') { head.append(h('div', { class: 'goal' }, h('b', {}, 'Your goal'), h('div', { html: md(goalOf(m)) })), h('div', { class: 'locked tiny' })); }
    else head.append(h('div', { html: md(m.brief) }));
    rows = m.steps.map((st, i) => {
      const box = h('div', { class: 'box' }, String(i + 1)), txt = h('div', { class: 'txt' }, h('div', { class: 'do', html: md(st.do) }), level !== 'expert' && st.ask && askRow(session));
      if (level !== 'expert' && st.hint) {
        const hint = h('div', { class: 'hint', html: md(st.hint) }), open = level === 'beginner';
        if (open) { hint.classList.add('show'); for (const k of commandsIn(st.hint, MAN)) hint.append(h('div', { class: 'cmd-note' }, h('code', {}, k), ' ' + MAN[k].d)); }
        else txt.append(h('button', { class: 'hintbtn', onclick: () => hint.classList.toggle('show') }, 'Show hint'));
        addHintLinks(hint, st.hint, { missionId: m.id, step: i }); txt.append(hint);
      }
      const row = h('li', { class: 'step', 'data-i': i }, box, txt); stepsEl.append(row); return { row, box };
    });
    if (level !== 'expert') [head.firstChild, ...stepsEl.querySelectorAll('.do, .hint')].forEach((b) => linkTerms(b));
    stepsEl.append(h('li', { class: 'later tiny muted' }));
  };
  const picker = DifficultyPicker({ compact: true, get: () => session.level, set: (id) => { session.setLevel(id); draw(); refresh(); } });
  const node = h('div', { class: 'lesson' },
    h('div', { class: 'lesson-h' }, h('div', { class: 'track' }, m.track === 'Campaign' ? `Chapter ${m.number} · ${m.place}` : `${m.track} · Level ${m.level}`), h('h2', {}, m.title), picker),
    h('div', { class: 'lesson-body' }, say, head, stepsEl),
    h('div', { class: 'lesson-foot' }, h('div', { class: 'bar-prog' }, progFill), badge),
  );
  const refresh = () => {
    const ok = rows.map((_, i) => session.stepDone(i)), done = ok.filter(Boolean).length, firstOpen = ok.indexOf(false), expert = session.level === 'expert';
    rows.forEach((s, i) => {
      s.row.classList.toggle('done', ok[i]); if (ok[i]) s.box.innerHTML = ICON.check; else s.box.textContent = String(i + 1);
      s.row.classList.toggle('active', !expert && i === firstOpen);
      s.row.hidden = !ok[i] && (expert || (session.level === 'beginner' && i !== firstOpen));
    });
    const later = session.level === 'beginner' ? rows.filter((s) => s.row.hidden).length : 0;
    stepsEl.lastChild.hidden = !later; stepsEl.lastChild.textContent = later === 1 ? 'One more step after this.' : `${later} more steps after this.`;
    const state = progressOf(m, session.level, (i) => ok[i]);
    if (expert) { const need = new Set([...mustOf(m), m.steps.length - 1]).size; head.querySelector('.locked').textContent = state.won ? '' : state.flagOnly ? 'You have the flag, but the job is not finished. Read the goal again.' : `What you achieve shows up here. ${need - state.left.length} of ${need} done.`; }
    progFill.style.width = `${(expert ? (state.won ? 1 : done / (rows.length + 1)) : done / rows.length) * 100}%`;
    if (done > doneCount) { if (doneCount >= 0 && !state.won && m.track !== 'Campaign') wm.toast(expert ? 'That counted ✓' : `${ok.map((x, i) => (x && !was[i] ? i + 1 : 0)).filter(Boolean).map((n) => `Step ${n}`).join(' and ')} done ✓`, 'good'); doneCount = done; }
    was = ok;
    badge.classList.toggle('show', state.won); if (state.won && !session._won) session.win();
  };
  session.onSay = (text) => { say.hidden = false; say.textContent = text; };
  draw(); const off = session.w.on(() => refresh()); session.onCheck = refresh; refresh();
  return { icon: m.track === 'Defense' ? ICON.shield : m.track === 'Attack' ? ICON.target : ICON.book, title: 'Lesson', sub: m.title, node, focus: refresh, dispose: () => off() };
}

export function LogApp(session, wm) {
  const w = session.w;
  const input = h('input', { placeholder: 'e.g.  type:ssh_fail | count by ip > 5 in 60s', spellcheck: 'false' });
  const result = h('div', { class: 'result' }); const summary = h('div', { class: 'summary', style: { display: 'none' } });
  const chips = ['type:ssh_fail | count by ip > 5 in 60s', 'source:auth "Failed password"', 'type:ssh_ok', 'type:privesc', 'type:useradd', 'source:web status:404', '"union select"'];
  let last = '';
  const render = (q) => {
    last = q; result.innerHTML = '';
    let r; try { r = runQuery(q || '', w.events); } catch (e) { summary.style.display = 'block'; summary.textContent = e.message; return; }
    const hits = r.hits.slice(-400);
    summary.style.display = 'block';
    if (r.groups) {
      summary.innerHTML = `${r.hits.length} events match. ${r.alerts.length ? `<span class="an-yellow">⚠ ${r.alerts.length} group(s) cross the threshold.</span>` : 'No group crosses the threshold.'}`;
      r.groups.slice(0, 30).forEach(([k, n]) => { const hot = r.alerts.some((a) => a.key === k); result.append(h('div', { class: 'grp' }, h('span', { class: hot ? 'an-yellow' : '' }, k || '(all)'), h('b', {}, String(n)))); });
      session.onLogQuery?.(q, r);
    } else {
      summary.textContent = `${r.hits.length} matching events${q ? '' : ' (showing recent)'}`;
      (q ? hits : w.events.slice(-250)).forEach((e) => result.append(logLine(e, r.hits.includes(e))));
      session.onLogQuery?.(q, r);
    }
    result.scrollTop = result.scrollHeight;
  };
  const go = () => render(input.value.trim());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const node = h('div', { class: 'logv' },
    h('div', { class: 'q' }, input, h('button', { onclick: go }, 'Search')),
    h('div', { class: 'chips' }, ...chips.map((c) => h('button', { onclick: () => { input.value = c; go(); } }, c))),
    summary, result);
  const off = w.on((e) => { if (e.type === 'log' && (!last || last)) { if (!last) render(''); } });
  render('');
  return { icon: ICON.log, title: 'Log Search', sub: 'SOC', node, focus: () => input.focus(), dispose: () => off() };
}
function logLine(e, hit) {
  const t = new Date(e.t); const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;
  return h('div', { class: 'le' + (hit ? ' hit' : ''), html: `<span class="t">${hh}</span><span class="s">${esc(e.source)}</span><span>${esc(e.host)} ${esc(e.msg)}</span>` });
}

export function AlertApp(session, wm) {
  const w = session.w; const list = h('div', {});
  const node = h('div', { class: 'alerts' }, list);
  const empty = h('div', { class: 'pad muted tiny' }, 'No alerts yet. Detection rules are watching the live logs.');
  list.append(empty);
  const add = (a) => { empty.remove(); list.prepend(h('div', { class: 'alert ' + a.sev }, h('div', { class: 'top' }, h('span', { class: 'pill ' + a.sev }, a.sev.toUpperCase()), h('span', { class: 'nm' }, a.rule), a.ip && h('span', { class: 'ip' }, a.ip)), linkTerms(h('div', { class: 'tip' }, a.tip || '')))); };
  w.alerts.forEach(add);
  const off = w.on((e) => { if (e.type === 'alert') { add(e.alert); wm.toast(`⚠ ${e.alert.rule}${e.alert.ip ? ' — ' + e.alert.ip : ''}`, 'warn'); } });
  return { icon: ICON.bell, title: 'Alerts', sub: 'live', node, dispose: () => off() };
}

export function MapApp(session, wm) {
  const w = session.w; const links = h('div', { class: 'links', style: {} });
  const node = h('div', { class: 'map' });
  const render = () => {
    node.innerHTML = '';
    const hosts = Object.values(w.hosts); const W = node.clientWidth || 520, H = node.clientHeight || 360;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'links');
    node.append(svg);
    const you = hosts.filter((x) => x.kind === 'you'); const servers = hosts.filter((x) => x.kind !== 'you');
    const pos = {}; const cx = W / 2, low = H < 260; node.classList.toggle('low', low);
    you.forEach((hh, i) => pos[hh.name] = [W * 0.5 + (i - (you.length - 1) / 2) * 150, H - (low ? 40 : 64)]);
    servers.forEach((hh, i) => { const a = Math.PI * (0.18 + 0.64 * (servers.length === 1 ? 0.5 : i / (servers.length - 1))); pos[hh.name] = [cx + Math.cos(a - Math.PI) * Math.min(W, 560) * 0.37, low ? 36 : 70 + (i % 2) * 36]; });
    if (w.routed) { /* routers in the middle, each network's machines side by side above them */
      const row = (L, y, dy) => L.forEach((q, i) => (pos[q.name] = [W * (i + 1) / (L.length + 1), y + (i % 2) * dy])); const seg = (q) => q.nics[0].seg;
      row(servers.filter((q) => !q.forward || !q.role.includes('Router')).sort((p, q) => seg(p) < seg(q) ? -1 : 1), low ? 32 : 60, low ? 0 : 34); row(servers.filter((q) => q.forward && q.role.includes('Router')), H * 0.52, 0);
    }
    const wire = (y, hh) => { const [x1, y1] = pos[y.name], [x2, y2] = pos[hh.name]; const ln = document.createElementNS(svg.namespaceURI, 'line'); ln.setAttribute('x1', x1); ln.setAttribute('y1', y1); ln.setAttribute('x2', x2); ln.setAttribute('y2', y2); ln.setAttribute('class', hh.isolated ? 'ln iso' : 'ln'); svg.append(ln); };
    /* routed worlds: draw the real cables, machine to router. Otherwise: who you can reach. */
    if (w.routed) hosts.forEach((a, i) => hosts.slice(i + 1).forEach((b) => { const up = (q) => q.nics.filter((n) => n.up).map((n) => n.seg); if ((a.forward || b.forward || hosts.length === 2) && up(a).some((s) => up(b).includes(s))) wire(a, b); }));
    else for (const hh of servers) for (const y of you) if (y.ips.some((i) => w.routable(i, hh.ips[0]))) wire(y, hh);
    for (const hh of hosts) { const [x, y] = pos[hh.name] || [cx, H / 2]; const owned = hh.sessions.some((sx) => /203\.0\.113|198\.51/.test(sx.src)) || hh._owned; const cls = 'node' + (hh.kind === 'you' ? ' you' : '') + (hh.down ? ' down' : '') + (hh.isolated ? ' iso' : '') + (owned ? ' owned' : ''); node.append(h('div', { class: cls, style: { left: x + 'px', top: y + 'px' } }, h('div', { class: 'box', html: roleIcon(hh) }), h('div', { class: 'lab' }, hh.name), h('div', { class: 'ip' }, hh.ips[0] || 'link down'))); }
  };
  const off = w.on((e) => { if (['hosts', 'fw', 'isolate', 'login', 'priv', 'svc', 'net'].includes(e.type)) render(); });
  setTimeout(render, 30); const seen = new ResizeObserver(() => { if (node.clientWidth) render(); }); seen.observe(node);
  return { icon: ICON.map, title: 'Network Map', sub: 'lab', node, focus: render, dispose: () => { off(); seen.disconnect(); } };
}

export function ScoreApp(session, wm) {
  const node = h('div', { class: 'score' });
  const render = () => { node.innerHTML = ''; const got = session.flagsFound; node.append(h('div', { class: 'pad tiny muted' }, `${got.size} of ${session.targets.length} flags found. Use  submit FLAG{...}  in the terminal.`)); session.targets.forEach((t) => { const has = got.has(t.flag); node.append(h('div', { class: 'row score ' + (has ? 'got' : ''), style: {} }, ICON_span(ICON.flag), h('div', {}, linkTerms(h('div', { class: 'fl' }, t.name)), has ? h('div', { class: 'tiny', style: { color: 'var(--green)', fontFamily: 'var(--mono)' } }, t.flag) : null), h('span', { class: 'st' }, has ? 'captured' : 'hidden'))); }); };
  const off = session.w.on((e) => { if (e.type === 'flag') render(); }); render();
  return { icon: ICON.flag, title: 'Flags', sub: `${session.flagsFound.size}/${session.targets.length}`, node, focus: render, dispose: () => off() };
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
  <tr><td>Ctrl+M</td><td>Sound on or off</td></tr>
  <tr><td>Ctrl+click (in terminal)</td><td>Explain the word you click</td></tr>
  </table>
  <h3>Colors</h3>
  <p>Click <strong>Theme</strong> at the right end of the top bar to change the colors of the whole app. Your choice is remembered.</p>
  <h3>Sound</h3>
  <p>Click <strong>Sound</strong> in the top bar for the volume. Key clicks and the background hum have their own switches.</p>
  <h3>When a command fails</h3>
  <p>The Arch Knight says in one line what went wrong with it. He stays quiet on Expert. To turn him off, open the launcher and choose <strong>Mistake coach</strong>.</p>
  <h3>Boss fights</h3>
  <p>Every category in <strong>Missions</strong> ends with one opponent. It reacts to you, the clock runs, and you have something to lose. You can try one at any time, as often as you like. Press <strong>Pause</strong> in the top bar when you need a break.</p>
  <h3>Words you do not know</h3>
  <p>Click any word with a <span class="gl-sample">dotted line</span> under it for a plain explanation. Under every hint are links to the <strong>Glossary</strong>, which takes the command in the hint apart and shows how it works. It has every term and command in one place, with a search box.</p>
  <h3>In the terminal</h3>
  <p>Type <code>help</code> to list every command on the machine, and <code>man nmap</code> (or any command) for how to use it with examples. Start with the <strong>Foundations</strong> missions if the terminal is new to you.</p>
  <h3>Flags</h3>
  <p>Challenges hide a <code>FLAG{...}</code>. When you find one, hand it in with <code>submit FLAG{...}</code>.</p>`;
  node.querySelectorAll('p').forEach((p) => linkTerms(p));
  return { icon: ICON.help, title: 'Help', sub: 'getting started', node };
}
export { ICON_span };
