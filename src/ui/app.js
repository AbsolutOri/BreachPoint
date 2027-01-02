import { setSQL } from '../engine/web.js';
import { h, el } from './dom.js';
import { ICON } from './icons.js';
import { WM } from './wm.js';
import { Session, newWorld } from './session.js';
import { TermApp, LessonApp, LogApp, AlertApp, MapApp, ScoreApp, HelpApp, ICON_span } from './apps.js';
import { BrowserApp } from './browser.js';
import { Campaign } from './campaign.js';
import { getLevel, rank, recordLevel } from '../missions/difficulty.js';
import { MISSIONS, TRACKS, byId } from '../missions/missions.js';
import { GlossaryApp, initGlossary } from './glossary.js';
import { buildSandbox } from '../missions/sandbox.js';
import { buildRandom, newCode, planOf, SIZES } from '../missions/random.js';
import { buildLive, RedTeam } from '../missions/live.js';
import { startTour, tourSeen } from './tour.js';
import { Progression } from '../progress/xp.js';
import { dailyFor } from '../progress/daily.js';
import { CardApp } from './card.js';
import { missionBand, mountProgress, whenFree, ProfileApp, PICON } from './progress.js';
import { DailyApp } from './daily.js';
import * as sound from './sound.js';
import { BackupApp } from './backup.js';
import { MailApp } from './mail.js';
import { AirApp, hasAir } from './air.js';
import { BossesApp, startBoss } from './boss.js';
import { BOSSES, bossById } from '../bosses/index.js';
import { records } from '../bosses/fight.js';
import { nextUp } from '../missions/next.js';
import { coachOn, setCoach } from './term.js';
import { calm, leave, T } from './motion.js';
import { liveMood, missionMood } from './mood.js';
import { rewardsUpTo, setTier } from './looks.js';
import { idleFor, lock, mountLock } from './lock.js';
import { startPhoto, stopPhoto } from './photo.js';
import { Duel } from './duel.js';

let done = [];
try {
  done = [].concat(JSON.parse(localStorage.getItem('ch-done') || '[]'));
} catch {
  /* a damaged save must not stop the app */
}
const DONE = new Set(done);
const saveDone = () => localStorage.setItem('ch-done', JSON.stringify([...DONE]));

const progression = new Progression({ storage: localStorage, missions: MISSIONS, tracks: TRACKS, done: DONE });
/* the campaign and difficulty levels report through window events */
window.addEventListener('bp-complete', ({ detail: d }) => {
  if (d?.kind === 'boss') return;
  if (d?.kind === 'chapter') progression.chapter(d.id, d.level);
  else {
    const m = byId(d?.id);
    if (m) progression.mission(m, d.level);
  }
});
window.addEventListener('bp-campaign-end', () => progression.campaign());

/* the rank decides which looks are unlocked */
const rankLooks = () => setTier(progression.rank.tier);
rankLooks();
progression.on(rankLooks);

/* full-screen things that own the keyboard */
const SCENES = '#boot, .lock, .kbrief:not(.out), .story:not(.bye), .bintro:not(.out), .bend:not(.out), .bpause';

let wm, session, redteam, liveTray, campaign, duel;

/* a match is no place to start something else: the other player would sit there alone */
function free() {
  if (!duel?.playing) return true;
  wm.toast('You are in a match. Leave it in the Multiplayer window first.', 'warn');
  return false;
}

function clearAll() {
  stopPhoto();
  wm.watch(true); // a new desk: windows close and open, no workspace slides
  wm.wss.flat().forEach((w) => w.app.dispose?.());
  if (redteam) {
    redteam.stop();
    redteam = null;
  }
  if (session) {
    session.dispose();
    session = null;
  }
  liveTray = null;
  wm.setTray([]);
  wm.toasts.replaceChildren();
  wm.launch.classList.remove('show');
  wm.wss = Array.from({ length: 5 }, () => []);
  wm.cur = 0;
  wm.focus = null;
  wm.layout();
}

/* tools that read the running lab need one */
const needLab = (ok, open, why = 'Start a mission or TAyriBox free-play first.') => (ok ? open() : wm.toast(why));

function newTerm(ws = wm.cur) {
  if (!session) return;
  return wm.open(TermApp(session, session.entry, wm), { ws, tag: 'term' });
}

/* ---------- modes ---------- */
function openMissions() {
  const app = BrowserApp(
    DONE,
    (m) => startMission(m),
    () => free() && campaign.open(),
    fightBoss,
    goOn(),
  );
  wm.open(app, { tag: 'missions' });
  return app;
}
function openBosses() {
  wm.open(BossesApp(DONE, fightBoss), { tag: 'bosses' });
}
/* the way on from a mission or a boss, as the lesson and the end of a fight show it */
function nextFrom(from) {
  const n = nextUp(from, DONE, records());
  if (!n)
    return {
      last: true,
      label: 'Nothing left',
      name: 'Every mission and boss is done',
      button: 'All missions',
      go: openMissions,
    };
  if (n.boss)
    return {
      label: `${n.boss.track}, the final fight`,
      name: n.boss.name,
      button: 'Boss fight',
      go: () => fightBoss(n.boss),
    };
  const { track, title } = n.mission;
  return {
    label: track === from.track ? 'Up next' : `Next category: ${track}`,
    name: title,
    button: 'Next mission',
    go: () => startMission(n.mission),
  };
}
/* What was played last: "story", "boss:<id>" or a mission id. The lab itself is not saved, only where you were. */
const LAST = 'bp-last';
function goOn() {
  const last = localStorage.getItem(LAST) || '',
    running = (session?.mission && !session._won) || session?.kind === 'boss';
  if (running) return null; // it would throw away the lab on the screen
  if (last === 'story' && !campaign.c?.ending)
    return {
      label: 'Continue the story',
      name: `The Ninth Night, chapter ${Math.min(8, (campaign.c?.chapter ?? 0) + 1)}`,
      button: 'Continue',
      go: () => campaign.begin(),
    };
  const boss = last.startsWith('boss:') && bossById(last.slice(5)),
    m = byId(last);
  if (boss && !records()[boss.id])
    return { label: 'Continue with the boss fight', name: boss.name, button: 'Continue', go: () => fightBoss(boss) };
  if (m && !DONE.has(m.id))
    return { label: `Where you left off, ${m.track}`, name: m.title, button: 'Continue', go: () => startMission(m) };
  const n = nextFrom(m || { track: boss?.track || TRACKS[0] });
  return n.last ? null : { ...n, button: DONE.size ? 'Continue' : 'Start' };
}
function fightBoss(boss) {
  if (!free()) return;
  localStorage.setItem(LAST, 'boss:' + boss.id);
  return startBoss(boss, {
    wm,
    clearAll,
    setSession: (s) => {
      session = s;
    },
    openMissions: (id) => {
      const app = openMissions();
      if (id) app.node.querySelector(`[data-boss="${id}"]`)?.scrollIntoView({ block: 'center' });
    },
    next: () => nextFrom({ track: boss.track }),
    onWin: (b, level, r) => {
      window.dispatchEvent(
        new CustomEvent('bp-complete', { detail: { kind: 'boss', id: b.id, level, first: r.first } }),
      );
      return progression.boss(b, level, r);
    },
  });
}
/* run: the campaign passes { onStart, onWin, again } to wrap a chapter around the same screen */
function startMission(m, run = {}) {
  if (!free()) return;
  localStorage.setItem(LAST, run.onWin ? 'story' : m.id);
  clearAll();
  const w = newWorld({ speed: 1 });
  const r = m.build(w);
  session = new Session({ w, mission: m, entry: r.entry, kind: 'mission' });
  missionMood(session);
  session.onWin = () => {
    wm.scenery.settle(true);
    const level = session.easiest,
      first = recordLevel(m.id, level);
    if (!run.onWin) {
      DONE.add(m.id);
      saveDone();
      missionBand(m.title);
    }
    window.dispatchEvent(
      new CustomEvent('bp-complete', { detail: { kind: run.onWin ? 'chapter' : 'mission', id: m.id, level, first } }),
    );
    run.onWin?.(level);
  };
  // layout: lesson + terminal side by side on ws1
  const lesson = LessonApp(session, wm, {
    again: run.again || (() => startMission(m, { word: 'Restarted' })),
    next: run.onWin ? null : () => nextFrom(m),
  });
  wm.open(lesson, { ws: 0, tag: m.track.toLowerCase() });
  const term = newTerm(0);
  if (m.track === 'Purple Team') {
    const s = session;
    w.on((e) => {
      if (e.type === 'defend') s.entry = { host: 'soc', user: 'analyst' }; // new terminals open on this side now
    });
  }
  // defense/hunt missions get the SOC tools on ws2
  if (r.siem || m.siem || m.track === 'Defense') {
    wm.open(LogApp(session, wm), { ws: 1, tag: 'logs' });
    wm.open(AlertApp(session, wm), { ws: 1, tag: 'alerts' });
  }
  if (w.inbox) wm.open(MailApp(session, wm), { ws: 1, tag: 'mail' });
  if (hasAir(w)) wm.open(AirApp(session), { ws: 1, tag: 'air' });
  if (!['Forensics', 'Malware Analysis'].includes(m.track) || Object.keys(w.hosts).length > 1)
    wm.open(MapApp(session, wm), { ws: 2, tag: 'map' }); // evidence is studied on one machine
  // missions can react to what the learner searches for in Log Search
  if (m.onLogQuery)
    session.onLogQuery = (q, res) => {
      m.onLogQuery(q, res, session.progress);
      session.onCheck?.();
      session.w.emit('query');
    };
  if (m.verify)
    session._verifyTimer = setInterval(() => {
      m.verify(w);
      session.onCheck?.();
    }, 1200);
  const oldDispose = session.dispose.bind(session);
  session.dispose = () => {
    clearInterval(session._verifyTimer);
    oldDispose();
  };
  wm.goWs(0);
  if (r.autorun && term) {
    const s = session;
    setTimeout(() => {
      if (session === s) term.app.term.runCanned(r.autorun, r.autoAnswers);
    }, 350);
  }
  if (run.onStart) run.onStart(session, r);
  else wm.toast(`${run.word || 'Started'}: <b>${m.title}</b>`, '');
}
/* the permanent lab, or the random network behind a code */
function startSandbox(code) {
  if (!free()) return;
  clearAll();
  const sb = code ? buildRandom(code) : buildSandbox();
  session = new Session({ w: sb.w, entry: sb.entry, targets: sb.targets, flags: sb.flags, kind: 'sandbox' });
  session.random = code ? sb : null;
  session.openNet = openNet;
  session.onFlag = (v, ok) => {
    if (ok) countFlag(v);
    if (ok) wm.toast(`<b>Flag captured</b> — ${session.flagsFound.size}/${session.targets.length}`, 'good', 'flag');
    if (session.flagsFound.size === session.targets.length)
      wm.toast('<b>All flags captured — TAyriBox cleared!</b>', 'good', 'complete');
  };
  const term = newTerm(0);
  wm.open(MapApp(session, wm), { ws: 0, tag: 'map' });
  wm.setFocus(term); // the keys go to the terminal, so it has the frame
  wm.open(ScoreApp(session, wm), { ws: 1, tag: 'flags' });
  wm.open(HelpApp(), { ws: 1 });
  wm.goWs(0);
  wm.toast(
    code
      ? `<b>Random network ${code}</b><br>${sb.plan.size} machines, ${sb.targets.length} flags. Start with: nmap -sn ${sb.range}`
      : '<b>TAyriBox free-play</b> — 4 machines, 8 flags. Start with: nmap -sn 10.10.10.0/24',
    '',
  );
}
/* A code, or a number of machines for a network nobody has seen. Without either, the size follows the difficulty. */
const RECENT = [];
function openNet(what = SIZES[rank(getLevel())]) {
  if (!free()) return;
  if (!wm.may('run:TAyriBox random network')) return;
  const code = typeof what === 'number' ? newCode(what, RECENT) : what;
  RECENT.push(planOf(code).entry);
  if (RECENT.length > 4) RECENT.shift();
  startSandbox(code);
}
function countFlag(v) {
  const t = session.targets.find((x) => x.flag === v);
  if (!t || (session._counted ??= new Set()).has(v)) return;
  session._counted.add(v);
  const all = session._counted.size === session.targets.length;
  if (session.random) {
    progression.netFlag();
    if (all) progression.network(session.random.code);
    return;
  }
  progression.flag(t.name);
  if (all) progression.sweep();
}
function startDaily() {
  if (!free()) return;
  clearAll();
  const puzzle = dailyFor(progression.today),
    w = newWorld({ speed: 1 }),
    entry = puzzle.build(w);
  session = new Session({ w, entry, flags: puzzle.accepted, kind: 'daily' });
  wm.open(DailyApp(session, progression, puzzle), { ws: 0, tag: 'daily' });
  newTerm(0);
}
function openProfile() {
  for (const [i, ws] of wm.wss.entries()) {
    const w = ws.find((x) => x.tag === 'rank');
    if (w) {
      wm.goWs(i);
      wm.setFocus(w);
      return;
    }
  }
  wm.open(ProfileApp(progression, { openCard }), { tag: 'rank' });
}
function openBackup() {
  for (const l of wm.wss) l.filter((w) => w.tag === 'save').forEach((w) => wm.close(w));
  wm.open(BackupApp(), { tag: 'save' });
}
/* the rank card, or the certificate of one category */
function openCard(track = '') {
  if (!wm.may('run:Rank card')) return;
  for (const [i, ws] of wm.wss.entries()) {
    const w = ws.find((x) => x.tag === 'card');
    if (w) {
      wm.goWs(i);
      wm.setFocus(w);
      w.app.choose(track);
      return;
    }
  }
  wm.open(CardApp(progression, TRACKS, { wm, show: track }), { tag: 'card' });
}
function startLive() {
  if (!free()) return;
  clearAll();
  const L = buildLive({ speed: 1 });
  session = new Session({ w: L.w, entry: L.entry, kind: 'live', targets: [] });
  const scoreState = { ended: false };
  redteam = new RedTeam(L.w, L.web, {
    pace: 1,
    onNarrate: ({ sev, text }) => wm.toast(text, sev === 'high' ? 'bad' : sev === 'med' ? 'warn' : ''),
    onEnd: ({ win, reason }) => {
      scoreState.ended = true;
      endLive(win, reason);
    },
  });
  wm.open(AlertApp(session, wm), { ws: 0, tag: 'alerts' });
  wm.open(LogApp(session, wm), { ws: 0, tag: 'logs' });
  newTerm(0);
  wm.open(MapApp(session, wm), { ws: 1, tag: 'map' });
  // tray: live status + pause + stop
  liveTray = h('div', { class: 'tray live' }, h('span', { class: 'dot' }), h('b', {}, 'RED TEAM LIVE'));
  const pauseBtn = h(
    'button',
    {
      class: 'tray',
      onclick: () => {
        L.w.paused = !L.w.paused;
        pauseBtn.innerHTML = L.w.paused ? '▶ Resume' : '⏸ Pause';
      },
    },
    '⏸ Pause',
  );
  wm.setTray([liveTray, pauseBtn]);
  wm.goWs(0);
  liveMood(session, redteam);
  redteam.start();
  wm.toast(
    '<b>Live defense started.</b> You are the analyst on the SOC. Open a terminal and stop them. Try: ssh ops@web01',
    'warn',
  );
  session._live = L;
}
function endLive(win, reason) {
  sound.tension(0);
  wm.scenery.settle(win);
  progression.live({ win, clean: !redteam?.narrated.login });
  wm.setTray([
    h(
      'div',
      { class: 'tray' },
      h('b', { style: { color: win ? 'var(--green)' : 'var(--red)' } }, win ? '✓ DEFENDED' : '✗ BREACHED'),
    ),
    h('button', { class: 'tray', onclick: () => startLive() }, 'Play again'),
  ]);
  wm.toast(
    `<b>${win ? 'You held the line!' : 'They got in.'}</b> ${reason}`,
    win ? 'good' : 'bad',
    win ? 'win' : 'lose',
  );
}

/* One glossary window at a time: reuse it wherever it is open. */
function openGlossary(id, ctx) {
  if (!wm.may('run:Glossary')) return false;
  const ws = wm.wss.findIndex((l) => l.some((x) => x.app.glossary));
  if (ws < 0) {
    wm.open(GlossaryApp(id, ctx), { tag: 'glossary' });
    return true;
  }
  const win = wm.wss[ws].find((x) => x.app.glossary);
  if (ctx && ws !== wm.cur) {
    wm.watch();
    wm.wss[ws].splice(wm.wss[ws].indexOf(win), 1);
    wm.wss[wm.cur].push(win);
    wm.layout();
  } // from a hint: next to the lesson, not on another workspace
  else wm.goWs(ws);
  if (id) win.app.show(id, { ctx });
  wm.setFocus(win);
  return true;
}

/* ---------- lock screen and photo mode ---------- */
/* nothing on the desk that runs against a clock or that somebody is in the middle of */
const resting = () =>
  (!session || session.kind === 'sandbox' || session._won) &&
  !session?.terms.some((t) => t.busy) &&
  !wm.gate &&
  !document.hidden &&
  !document.querySelector(SCENES);
const fighting = () => session?.kind === 'boss' || duel?.playing || (session?.kind === 'live' && redteam?.alive);
function lockNow() {
  if (document.querySelector(SCENES)) return;
  if (fighting()) wm.toast('Not now. They would not wait for you.', 'warn');
  else lock();
}
function photo() {
  if (document.querySelector(SCENES)) return;
  if (session?.kind === 'boss') wm.toast('Not during a boss fight.', 'warn');
  else startPhoto(wm);
}

/* ---------- launcher items ---------- */
function registerLauncher() {
  const L = [
    {
      name: 'Terminal',
      icon: ICON.term,
      desc: 'Alt+Enter',
      run: () => {
        if (!session) startSandbox();
        newTerm();
      },
    },
    {
      name: 'Continue',
      icon: ICON.play,
      hide: () => !goOn(),
      get desc() {
        return goOn()?.name || '';
      },
      run: () => goOn()?.go(),
    },
    { name: 'Missions', icon: ICON.book, desc: 'guided lessons', run: () => openMissions() },
    { name: 'Story campaign', icon: ICON.play, desc: 'The Ninth Night', run: () => free() && campaign.open() },
    { name: 'Boss fights', icon: ICON.swords, desc: 'one opponent per category', run: () => openBosses() },
    { name: 'TAyriBox free-play', icon: ICON.target, desc: 'attack the lab network', run: () => startSandbox() },
    {
      name: 'TAyriBox random network',
      icon: ICON.target,
      desc: 'a new one every time',
      run: () => openNet(),
    },
    { name: 'Live defense (red vs blue)', icon: ICON.swords, desc: 'realtime', run: () => startLive() },
    { name: 'Multiplayer', icon: ICON.swords, desc: 'against a friend on the same Wi-Fi', run: () => duel.open() },
    { name: 'Daily challenge', icon: PICON.day, desc: 'new every day', run: () => startDaily() },
    { name: 'Rank and achievements', icon: PICON.rank, desc: 'your progress', run: () => openProfile() },
    { name: 'Rank card', icon: ICON.shield, desc: 'save and share', run: () => openCard() },
    { name: 'Save backup', icon: ICON.shield, desc: 'progress to a file and back', run: () => openBackup() },
    {
      name: 'Log Search',
      icon: ICON.log,
      desc: 'SOC',
      run: () => needLab(session, () => wm.open(LogApp(session, wm), { tag: 'logs' })),
    },
    {
      name: 'Alerts',
      icon: ICON.bell,
      desc: 'detections',
      run: () => needLab(session, () => wm.open(AlertApp(session, wm), { tag: 'alerts' })),
    },
    {
      name: 'Network Map',
      icon: ICON.map,
      desc: 'topology',
      run: () => needLab(session, () => wm.open(MapApp(session, wm), { tag: 'map' })),
    },
    {
      name: 'Flags',
      icon: ICON.flag,
      desc: 'scoreboard',
      run: () =>
        needLab(
          session?.targets.length,
          () => wm.open(ScoreApp(session, wm), { tag: 'flags' }),
          session?.kind === 'duel'
            ? 'The flags of a match are in the Multiplayer window.'
            : session
              ? 'There are no flags to find in this one.'
              : undefined,
        ),
    },
    { name: 'Wallpaper', icon: ICON.picture, desc: 'behind the windows', run: () => wm.themes.show('wall') },
    { name: 'Terminal style', icon: ICON.term, desc: 'font, prompt, cursor', run: () => wm.themes.show('term') },
    { name: 'Photo mode', icon: ICON.camera, desc: 'a clean picture of the desk', run: photo },
    { name: 'Lock screen', icon: PICON.lock, desc: 'Alt+L', run: lockNow },
    { name: 'Text size', icon: ICON.palette, desc: 'Ctrl+plus, Ctrl+minus', run: () => wm.themes.show() },
    { name: 'Color theme', icon: ICON.palette, desc: 'change the look', run: () => wm.themes.show('colors') },
    {
      name: 'Drawing',
      icon: ICON.map,
      hide: () => !DRAWING,
      get desc() {
        return drawNext === DRAWING ? `${WITH[DRAWING]} · switch` : `${WITH[drawNext]} from the next start`;
      },
      run: switchDrawing,
    },
    {
      name: 'Mistake coach',
      icon: ICON.help,
      get desc() {
        return coachOn() ? 'on · turn it off' : 'off · turn it on';
      },
      run: () => {
        setCoach(!coachOn());
        wm.toast(
          coachOn()
            ? 'The Arch Knight points out what went wrong with a command. He stays quiet on Expert.'
            : 'The mistake coach is off.',
        );
      },
    },
    { name: 'Guided tour', icon: ICON.shield, desc: 'with the Arch Knight', run: () => free() && runTour() },
    { name: 'Glossary', icon: ICON.glossary, desc: 'F1 · terms explained', run: () => openGlossary() },
    { name: 'Help', icon: ICON.help, desc: 'how to use this', run: () => wm.open(HelpApp()) },
  ];
  L.forEach((i) => wm.addLaunch(i));
}

/* ---------- guided tour ---------- */
function home() {
  startSandbox();
  openMissions();
  wm.open(HelpApp(), { ws: wm.cur });
  wm.goWs(0);
}
function runTour() {
  return startTour({
    wm,
    session: () => session,
    home,
    lab: () => startSandbox(),
    missions: openMissions,
    mission: (id) => startMission(byId(id)),
  });
}

/* ---------- boot ---------- */
const BOOT = [
  '[ OK ] Reached target TAyriBox base system',
  '[ OK ] Started simulated network 10.10.10.0/24',
  '[ OK ] Started lab web + database services',
  '[ OK ] Loaded detection rules',
  '[ OK ] Mounted self-contained sandbox (no real network access)',
  '[ OK ] Started tiling desktop',
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/* Any key or click skips it. The crest then takes its place in the bar while the desktop opens behind it. */
async function boot() {
  const b = el('#boot'),
    log = el('#boot .log');
  let skip;
  const skipped = new Promise((r) => {
    skip = r;
  });
  let over = false;
  const stop = () => {
    over = true;
    skip();
  };
  for (const t of ['keydown', 'pointerdown']) addEventListener(t, stop, true);
  for (const l of BOOT) {
    log.append(h('div', { html: l.replace('[ OK ]', '<span class="ok">[ OK ]</span>') }));
    if (!over) await Promise.race([pause(120), skipped]);
  }
  if (!over) await Promise.race([pause(260), skipped]);
  for (const t of ['keydown', 'pointerdown']) removeEventListener(t, stop, true);
  b.classList.add('out');
  const logo = el('#boot .logo'),
    to = el('#bar .brandimg'),
    a = logo.getBoundingClientRect(),
    z = to.getBoundingClientRect();
  if (a.width && !calm()) {
    document.body.append(logo);
    Object.assign(logo.style, {
      position: 'fixed',
      left: a.x + 'px',
      top: a.y + 'px',
      width: a.width + 'px',
      zIndex: 91,
      transformOrigin: '0 0',
      pointerEvents: 'none',
    });
    to.style.opacity = 0;
    leave(
      logo,
      [{ transform: 'none' }, { transform: `translate(${z.x - a.x}px,${z.y - a.y}px) scale(${z.width / a.width})` }],
      () => {
        to.style.opacity = '';
        logo.remove();
      },
      { ms: T.scene, ease: 'cubic-bezier(.5,0,.15,1)' },
    );
  }
  leave(b, [{ opacity: 1 }, { opacity: 0 }], () => b.remove(), { ms: 340, ease: 'ease-out' });
}

/* what draws the app: the desktop shell says it in the address and keeps the choice, see src/main.cjs */
const START = new URLSearchParams(location.search),
  DRAWING = START.get('drawing'),
  WITH = { graphics: 'with the graphics card', software: 'with the processor' };
let drawNext = DRAWING;
function switchDrawing() {
  drawNext = drawNext === 'graphics' ? 'software' : 'graphics';
  window.open('breachpoint:' + drawNext);
  wm.toast(
    `From the next start, Breachpoint draws <b>${WITH[drawNext]}</b>.${drawNext === 'graphics' ? ' If the window stays black, close it and open it again. After the second time, the processor takes over.' : ''}`,
    '',
  );
}

/* somebody who already had a rank when the rewards came hears about them once */
const TOLD = 'bp-looks-told';
function tellRewards() {
  const n = rewardsUpTo(progression.rank.tier);
  if (localStorage.getItem(TOLD)) return;
  localStorage.setItem(TOLD, '1');
  if (!n || !tourSeen()) return;
  whenFree(wm, () => {
    const t = h(
      'button',
      {
        class: 'toast look-t',
        onclick: () => {
          t.remove();
          wm.themes.show('wall');
        },
      },
      h('b', {}, `Your rank unlocked ${n === 1 ? 'a new look' : `${n} new looks`}.`),
      ' Wallpapers and prompts are under Theme',
    );
    wm.push(t, 12000);
  });
}

async function main() {
  const SQL = await window.initSqlJs({ locateFile: () => 'sql-wasm.wasm' });
  setSQL(SQL);
  wm = new WM(el('#root'));
  campaign = new Campaign({ wm, startMission, clearAll, startSandbox });
  duel = new Duel({
    wm,
    clearAll,
    progression,
    setSession: (s) => {
      session = s;
    },
  });
  registerLauncher();
  initGlossary({ open: openGlossary });
  wm.addBarButton(
    h(
      'button',
      { title: 'Look up a term or command (F1)', onclick: () => openGlossary() },
      h('span', { html: ICON.glossary }),
      'Glossary',
    ),
  );
  sound.mountSound(wm);
  mountProgress(wm, progression, { openProfile, openDaily: startDaily, openCard });
  mountLock(wm, progression, resting);
  tellRewards();
  if (START.has('tell'))
    setTimeout(
      () =>
        wm.push(
          h(
            'div',
            { class: 'toast' },
            'Breachpoint now draws ',
            h('b', {}, 'with the processor'),
            ', because the last starts with the graphics card did not go well. Your save is as it was. To switch back, choose Drawing in the launcher.',
          ),
          14000,
        ),
      5000,
    );
  // the first start opens with the Arch Knight; later ones land on the mission browser and help
  const first = !tourSeen();
  if (first) {
    startSandbox();
    await boot();
    runTour();
    return;
  }
  await boot();
  home();
}
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason && e.reason.name === 'AbortError') e.preventDefault();
});
window.addEventListener('DOMContentLoaded', main);
window.__ch = {
  lock,
  idleFor,
  photo,
  openCard,
  sound,
  startDaily,
  openProfile,
  progression,
  get campaign() {
    return campaign;
  },
  runTour,
  startMission,
  startSandbox,
  openNet,
  startLive,
  fightBoss: (id) => fightBoss(bossById(id)),
  byId,
  missions: MISSIONS,
  bosses: BOSSES,
  finished: DONE,
  openGlossary,
  get session() {
    return session;
  },
  get wm() {
    return wm;
  },
  get duel() {
    return duel;
  },
  get redteam() {
    return redteam;
  },
};
