
import { setSQL } from '../engine/web.js';
import { h, el } from './dom.js';
import { ICON } from './icons.js';
import { WM } from './wm.js';
import { Session, newWorld } from './session.js';
import { TermApp, LessonApp, LogApp, AlertApp, MapApp, ScoreApp, HelpApp, ICON_span } from './apps.js';
import { BrowserApp } from './browser.js';
import { GlossaryApp, initGlossary } from './glossary.js';
import { MISSIONS, byId } from '../missions/missions.js';
import { buildSandbox } from '../missions/sandbox.js';
import { buildLive, RedTeam } from '../missions/live.js';

const DONE = new Set(JSON.parse(localStorage.getItem('ch-done') || '[]'));
const saveDone = () => localStorage.setItem('ch-done', JSON.stringify([...DONE]));

let wm, session, redteam, liveTray;

function clearAll() {
  if (redteam) { redteam.stop(); redteam = null; }
  if (session) { session.dispose(); session = null; }
  liveTray = null; wm.setTray([]);
  wm.wss = Array.from({ length: 5 }, () => []); wm.cur = 0; wm.focus = null; wm.layout();
}

function newTerm(ws = wm.cur) { if (!session) return; return wm.open(TermApp(session, session.entry, wm), { ws, tag: 'term' }); }

/* ---------- modes ---------- */
function openMissions() {
  const app = BrowserApp(DONE, (m) => startMission(m));
  wm.open(app, { tag: 'missions' });
}
function startMission(m) {
  clearAll();
  const w = newWorld({ speed: 1 });
  const r = m.build(w);
  session = new Session({ w, mission: m, entry: r.entry, kind: 'mission' });
  session.onWin = () => { DONE.add(m.id); saveDone(); wm.toast(`<b>Mission complete:</b> ${m.title}. Well done.`, 'good'); };
  // layout: lesson + terminal side by side on ws1
  wm.open(LessonApp(session, wm), { ws: 0, tag: m.track.toLowerCase() });
  const term = newTerm(0);
  // defense/hunt missions get the SOC tools on ws2
  if (r.siem || m.track === 'Defense') { wm.open(LogApp(session, wm), { ws: 1, tag: 'logs' }); wm.open(AlertApp(session, wm), { ws: 1, tag: 'alerts' }); }
  wm.open(MapApp(session, wm), { ws: 2, tag: 'map' });
  // hunt mission: clicking the stock queries marks the step checks
  if (m.id === 'def-hunt') {
    session.onLogQuery = (q, res) => {
      const p = session.progress;
      if (/type:ssh_fail/.test(q) && res.alerts?.length) p.marks.foundBadIp = true;
      if (/type:ssh_ok/.test(q) && res.hits.some((e) => e.ip === '203.0.113.66')) p.marks.foundBreach = true;
      if (/type:privesc/.test(q) && res.hits.length) p.marks._priv = true;
      if (/type:useradd/.test(q) && res.hits.length) p.marks._user = true;
      p.marks.foundPost = p.marks._priv && p.marks._user;
      session.onCheck?.();
    };
  }
  if (m.verify) session._verifyTimer = setInterval(() => { m.verify(w); session.onCheck?.(); }, 1200);
  const oldDispose = session.dispose.bind(session); session.dispose = () => { clearInterval(session._verifyTimer); oldDispose(); };
  wm.goWs(0);
  if (r.autorun && term) setTimeout(() => term.term.runCanned(r.autorun, r.autoAnswers), 350);
  wm.toast(`Started: <b>${m.title}</b>`, '');
}
function startSandbox() {
  clearAll();
  const sb = buildSandbox();
  session = new Session({ w: sb.w, entry: sb.entry, targets: sb.targets, flags: sb.flags, kind: 'sandbox' });
  session.onFlag = (v, ok) => { if (ok) wm.toast(`<b>Flag captured</b> — ${session.flagsFound.size}/${session.targets.length}`, 'good'); if (session.flagsFound.size === session.targets.length) wm.toast('<b>All flags captured — TAyriBox cleared!</b>', 'good'); };
  newTerm(0);
  wm.open(MapApp(session, wm), { ws: 0, tag: 'map' });
  wm.open(ScoreApp(session, wm), { ws: 1, tag: 'flags' });
  wm.open(HelpApp(), { ws: 1 });
  wm.goWs(0);
  wm.toast('<b>TAyriBox free-play</b> — 4 machines, 8 flags. Start with: nmap -sn 10.10.10.0/24', '');
}
function startLive() {
  clearAll();
  const L = buildLive({ speed: 1 });
  session = new Session({ w: L.w, entry: L.entry, kind: 'live', targets: [] });
  const scoreState = { ended: false };
  redteam = new RedTeam(L.w, L.web, {
    pace: 1,
    onNarrate: ({ sev, text }) => wm.toast(text, sev === 'high' ? 'bad' : sev === 'med' ? 'warn' : ''),
    onEnd: ({ win, reason }) => { scoreState.ended = true; endLive(win, reason); },
  });
  wm.open(AlertApp(session, wm), { ws: 0, tag: 'alerts' });
  wm.open(LogApp(session, wm), { ws: 0, tag: 'logs' });
  newTerm(0);
  wm.open(MapApp(session, wm), { ws: 1, tag: 'map' });
  // tray: live status + pause + stop
  liveTray = h('div', { class: 'tray live' }, h('span', { class: 'dot' }), h('b', {}, 'RED TEAM LIVE'));
  const pauseBtn = h('button', { class: 'tray', onclick: () => { L.w.paused = !L.w.paused; pauseBtn.innerHTML = L.w.paused ? '▶ Resume' : '⏸ Pause'; } }, '⏸ Pause');
  wm.setTray([liveTray, pauseBtn]);
  wm.goWs(0);
  redteam.start();
  wm.toast('<b>Live defense started.</b> You are the analyst on the SOC. Open a terminal and stop them. Try: ssh ops@web01', 'warn');
  session._live = L;
}
function endLive(win, reason) {
  wm.setTray([h('div', { class: 'tray' }, h('b', { style: { color: win ? 'var(--green)' : 'var(--red)' } }, win ? '✓ DEFENDED' : '✗ BREACHED'))]);
  wm.toast(`<b>${win ? 'You held the line!' : 'They got in.'}</b> ${reason}`, win ? 'good' : 'bad');
}

/* One glossary window at a time: reuse it wherever it is open. */
function openGlossary(id) {
  const ws = wm.wss.findIndex((l) => l.some((x) => x.app.glossary));
  if (ws < 0) return wm.open(GlossaryApp(id), { tag: 'glossary' });
  const win = wm.wss[ws].find((x) => x.app.glossary);
  wm.goWs(ws); if (id) win.app.show(id); wm.setFocus(win);
}

/* ---------- launcher items ---------- */
function registerLauncher() {
  const L = [
    { name: 'Terminal', icon: ICON.term, desc: 'Super+Enter', run: () => { if (!session) startSandbox(); newTerm(); }, },
    { name: 'Missions', icon: ICON.book, desc: 'guided lessons', run: () => openMissions() },
    { name: 'TAyriBox free-play', icon: ICON.target, desc: 'attack the lab network', run: () => startSandbox() },
    { name: 'Live defense (red vs blue)', icon: ICON.swords, desc: 'realtime', run: () => startLive() },
    { name: 'Log Search', icon: ICON.log, desc: 'SOC', run: () => session && wm.open(LogApp(session, wm), { tag: 'logs' }) },
    { name: 'Alerts', icon: ICON.bell, desc: 'detections', run: () => session && wm.open(AlertApp(session, wm), { tag: 'alerts' }) },
    { name: 'Network Map', icon: ICON.map, desc: 'topology', run: () => session && wm.open(MapApp(session, wm), { tag: 'map' }) },
    { name: 'Flags', icon: ICON.flag, desc: 'scoreboard', run: () => session && session.targets.length && wm.open(ScoreApp(session, wm), { tag: 'flags' }) },
    { name: 'Color theme', icon: ICON.palette, desc: 'change the look', run: () => wm.themes.show() },
    { name: 'Glossary', icon: ICON.glossary, desc: 'F1 · terms explained', run: () => openGlossary() },
    { name: 'Help', icon: ICON.help, desc: 'how to use this', run: () => wm.open(HelpApp()) },
  ];
  L.forEach((i) => wm.addLaunch(i));
}

/* ---------- boot ---------- */
const BOOT = ['[ OK ] Reached target TAyriBox base system', '[ OK ] Started simulated network 10.10.10.0/24', '[ OK ] Started lab web + database services', '[ OK ] Loaded detection rules', '[ OK ] Mounted self-contained sandbox (no real network access)', '[ OK ] Started tiling desktop'];
async function boot() {
  const logEl = el('#boot .log');
  for (const l of BOOT) { logEl.append(h('div', { html: l.replace('[ OK ]', '<span class="ok">[ OK ]</span>') })); await new Promise((r) => setTimeout(r, 230)); }
  await new Promise((r) => setTimeout(r, 350));
  const b = el('#boot'); b.style.opacity = '0'; setTimeout(() => b.remove(), 500);
}

async function main() {
  const SQL = await window.initSqlJs({ locateFile: () => 'sql-wasm.wasm' });
  setSQL(SQL);
  wm = new WM(el('#root'));
  registerLauncher();
  initGlossary({ open: openGlossary });
  wm.addBarButton(h('button', { title: 'Look up a term or command (F1)', onclick: () => openGlossary() }, h('span', { html: ICON.glossary }), 'Glossary'));
  await boot();
  // land on the mission browser + help, with a friendly sandbox terminal ready
  startSandbox();
  openMissions();
  wm.open(HelpApp(), { ws: wm.cur });
  wm.goWs(0);
}
window.addEventListener('unhandledrejection', (e) => { if (e.reason && e.reason.name === 'AbortError') e.preventDefault(); });
window.addEventListener('DOMContentLoaded', main);
window.__ch = { startMission, startSandbox, startLive, byId, openGlossary, get session() { return session; }, get wm() { return wm; }, get redteam() { return redteam; } };
