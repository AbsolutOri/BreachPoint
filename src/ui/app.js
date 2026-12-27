
import { setSQL } from '../engine/web.js';
import { h, el } from './dom.js';
import { ICON } from './icons.js';
import { WM } from './wm.js';
import { Session, newWorld } from './session.js';
import { TermApp, LessonApp, LogApp, AlertApp, MapApp, ScoreApp, HelpApp, ICON_span } from './apps.js';
import { BrowserApp } from './browser.js';
import { Campaign } from './campaign.js';
import { recordLevel } from '../missions/difficulty.js';
import { MISSIONS, byId } from '../missions/missions.js';
import { buildSandbox } from '../missions/sandbox.js';
import { buildLive, RedTeam } from '../missions/live.js';
import { startTour, tourSeen } from './tour.js';

const DONE = new Set(JSON.parse(localStorage.getItem('ch-done') || '[]'));
const saveDone = () => localStorage.setItem('ch-done', JSON.stringify([...DONE]));

let wm, session, redteam, liveTray, campaign;

function clearAll() {
  if (redteam) { redteam.stop(); redteam = null; }
  if (session) { session.dispose(); session = null; }
  liveTray = null; wm.setTray([]);
  wm.wss = Array.from({ length: 5 }, () => []); wm.cur = 0; wm.focus = null; wm.layout();
}

function newTerm(ws = wm.cur) { if (!session) return; return wm.open(TermApp(session, session.entry, wm), { ws, tag: 'term' }); }

/* ---------- modes ---------- */
function openMissions() {
  const app = BrowserApp(DONE, (m) => startMission(m), () => campaign.open());
  wm.open(app, { tag: 'missions' });
}
/* run: the campaign passes { onStart, onWin } to wrap a chapter around the same screen */
function startMission(m, run = {}) {
  clearAll();
  const w = newWorld({ speed: 1 });
  const r = m.build(w);
  session = new Session({ w, mission: m, entry: r.entry, kind: 'mission' });
  session.onWin = () => {
    const level = session.easiest, first = recordLevel(m.id, level);
    if (!run.onWin) { DONE.add(m.id); saveDone(); wm.toast(`<b>Mission complete:</b> ${m.title}. Well done.`, 'good'); }
    window.dispatchEvent(new CustomEvent('bp-complete', { detail: { kind: run.onWin ? 'chapter' : 'mission', id: m.id, level, first } }));
    run.onWin?.(level);
  };
  // layout: lesson + terminal side by side on ws1
  wm.open(LessonApp(session, wm), { ws: 0, tag: m.track.toLowerCase() });
  const term = newTerm(0);
  // defense/hunt missions get the SOC tools on ws2
  if (r.siem || m.siem || m.track === 'Defense') { wm.open(LogApp(session, wm), { ws: 1, tag: 'logs' }); wm.open(AlertApp(session, wm), { ws: 1, tag: 'alerts' }); }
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
  if (m.onLog) session.onLogQuery = (q, res) => { m.onLog(q, res, session.progress); session.onCheck?.(); session.w.emit('query'); };
  if (m.verify) session._verifyTimer = setInterval(() => { m.verify(w); session.onCheck?.(); }, 1200);
  const oldDispose = session.dispose.bind(session); session.dispose = () => { clearInterval(session._verifyTimer); oldDispose(); };
  wm.goWs(0);
  if (r.autorun && term) setTimeout(() => term.term.runCanned(r.autorun, r.autoAnswers), 350);
  if (run.onStart) run.onStart(session, r); else wm.toast(`Started: <b>${m.title}</b>`, '');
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

/* ---------- launcher items ---------- */
function registerLauncher() {
  const L = [
    { name: 'Terminal', icon: ICON.term, desc: 'Super+Enter', run: () => { if (!session) startSandbox(); newTerm(); }, },
    { name: 'Missions', icon: ICON.book, desc: 'guided lessons', run: () => openMissions() },
    { name: 'Story campaign', icon: ICON.play, desc: 'The Ninth Night', run: () => campaign.open() },
    { name: 'TAyriBox free-play', icon: ICON.target, desc: 'attack the lab network', run: () => startSandbox() },
    { name: 'Live defense (red vs blue)', icon: ICON.swords, desc: 'realtime', run: () => startLive() },
    { name: 'Log Search', icon: ICON.log, desc: 'SOC', run: () => session && wm.open(LogApp(session, wm), { tag: 'logs' }) },
    { name: 'Alerts', icon: ICON.bell, desc: 'detections', run: () => session && wm.open(AlertApp(session, wm), { tag: 'alerts' }) },
    { name: 'Network Map', icon: ICON.map, desc: 'topology', run: () => session && wm.open(MapApp(session, wm), { tag: 'map' }) },
    { name: 'Flags', icon: ICON.flag, desc: 'scoreboard', run: () => session && session.targets.length && wm.open(ScoreApp(session, wm), { tag: 'flags' }) },
    { name: 'Color theme', icon: ICON.palette, desc: 'change the look', run: () => wm.themes.show() },
    { name: 'Guided tour', icon: ICON.shield, desc: 'with the Arch Knight', run: () => runTour() },
    { name: 'Help', icon: ICON.help, desc: 'how to use this', run: () => wm.open(HelpApp()) },
  ];
  L.forEach((i) => wm.addLaunch(i));
}

/* ---------- guided tour ---------- */
function home() { startSandbox(); openMissions(); wm.open(HelpApp(), { ws: wm.cur }); wm.goWs(0); }
function runTour() {
  return startTour({ wm, session: () => session, home, lab: startSandbox, missions: openMissions, mission: (id) => startMission(byId(id)) });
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
  campaign = new Campaign({ wm, startMission, clearAll, startSandbox });
  registerLauncher();
  // the first start opens with the Arch Knight; later ones land on the mission browser and help
  const first = !tourSeen();
  if (first) { startSandbox(); await boot(); runTour(); return; }
  await boot();
  home();
}
window.addEventListener('unhandledrejection', (e) => { if (e.reason && e.reason.name === 'AbortError') e.preventDefault(); });
window.addEventListener('DOMContentLoaded', main);
window.__ch = { get campaign() { return campaign; }, runTour, startMission, startSandbox, startLive, byId, get session() { return session; }, get wm() { return wm; }, get redteam() { return redteam; } };
