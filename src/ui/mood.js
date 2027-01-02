import { tension } from './sound.js';

/* How dangerous things are right now, from 0 to 1. The wallpaper and the background sound follow it.
   A boss fight sets its own, see src/ui/boss.js. */
const DEFENDING = ['Defense', 'Network Defense', 'Wireless', 'Phishing'];

export function liveMood(session, team) {
  const look = () => {
    if (!team.alive || session.w.paused) return tension(0);
    tension(team.rooted ? 0.9 : team.sessionPid ? 0.62 : [0.14, 0.3, 0.45][Math.min(team.stage, 2)]);
  };
  const t = setInterval(look, 500);
  atEnd(session, () => clearInterval(t));
}

/* In a mission every alert pushes it up, and it sinks again by itself. */
export function missionMood(session) {
  let x = 0,
    guard = DEFENDING.includes(session.mission.track);
  const off = session.w.on((e) => {
    if (e.type === 'defend') guard = true; // the second half of a purple team mission
    if (e.type === 'alert' && guard && !session._won)
      x = Math.max(x, { crit: 0.75, high: 0.6, med: 0.4 }[e.alert.sev] || 0.25);
  });
  const t = setInterval(() => {
    if (!x) return;
    x = session._won || x < 0.06 ? 0 : x * 0.93;
    tension(x);
  }, 600);
  atEnd(session, () => {
    off();
    clearInterval(t);
  });
}

function atEnd(session, stop) {
  const dispose = session.dispose.bind(session);
  session.dispose = () => {
    stop();
    tension(0);
    dispose();
  };
}
