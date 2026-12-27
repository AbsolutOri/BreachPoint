/* Difficulty changes how much guidance a mission gives. It never changes the lab itself.
     beginner  one step at a time, each with its how-to open and its commands explained
     standard  every step listed, hints open on request
     expert    only the goal: no step text and no hints */
export const LEVELS = [
  { id: 'beginner', name: 'Beginner', line: 'One step at a time, with the how-to already open.' },
  { id: 'standard', name: 'Standard', line: 'All steps listed. Open a hint when you want one.' },
  { id: 'expert', name: 'Expert', line: 'Only the goal. No steps, no hints.' },
];
export const rank = (id) => LEVELS.findIndex((l) => l.id === id);
export const levelName = (id) => LEVELS[rank(id)]?.name || '';

const store = () => globalThis.localStorage;
const readMap = () => { try { return JSON.parse(store()?.getItem('bp-levels') || '{}') || {}; } catch { return {}; } };
export function getLevel() { const v = store()?.getItem('bp-difficulty'); return rank(v) >= 0 ? v : 'standard'; }
export function setLevel(id) {
  if (rank(id) < 0) return;
  store()?.setItem('bp-difficulty', id);
  globalThis.dispatchEvent?.(new CustomEvent('bp-difficulty', { detail: id }));
}
/* best level each mission was finished at */
export const bestLevel = (id) => readMap()[id] || null;
export function recordLevel(id, level) {
  const m = readMap(); const first = !m[id] || rank(level) > rank(m[id]);
  if (first) { m[id] = level; store()?.setItem('bp-levels', JSON.stringify(m)); }
  return first;
}

/* What an expert is told instead of the steps. `must` lists the step indexes that
   have to be true at the end, for missions where the flag alone does not prove the work. */
export const GOALS = {
  'term-1': { goal: 'A flag is hidden somewhere in your home folder. Find it and submit it.' },
  'term-2': { goal: 'Work out which address hit the web server hardest in `~/access.log`, then find the flag and submit it.' },
  'recon-1': { goal: 'Map everything exposed in `10.10.10.0/24`, including software versions. The web shop leaks a flag. Submit it.' },
  'web-sqli': { goal: 'Get into the admin area of `shop.tayri.lab` with the real admin password, then submit the flag you find there.' },
  'creds-1': { goal: 'Get a shell on `shop.tayri.lab` as **deploy** and submit the flag from that account.' },
  'privesc-1': { goal: 'You have a shell as **deploy** on web01. Become root and submit the flag.' },
  'def-harden': { goal: 'Harden **web01** before it goes live. SSH must take keys only and never root, and the firewall must let in SSH and HTTPS and nothing else. Your account there is **ops**. The flag is in `/root/REWARD.txt`.', must: [1, 2, 3, 4] },
  'def-hunt': { goal: 'Someone broke into **web01**. Find their address in the logs and block it on the host. Your account there is **ops**. The flag is in `/root/incident-reward.txt`.', must: [3] },
  'def-webfix': { goal: 'Close every hole in the shop at `shop.tayri.lab` without taking it offline. Log in as **ops** with the password **TayriOps-2026**. The flag is in `/root/patched-flag.txt`.', must: [2, 4] },
};
export function goalOf(m) { return m.goal || GOALS[m.id]?.goal || m.brief.split('\n\n')[0]; }
export function mustOf(m) { return m.must || GOALS[m.id]?.must || []; }

/* finished = every step for beginner and standard. An expert may take any route,
   so only the last step and the `must` steps count. */
export function progressOf(m, level, done) {
  if (level !== 'expert') { const left = m.steps.map((_, i) => i).filter((i) => !done(i)); return { won: !left.length, left }; }
  const need = [...new Set([...mustOf(m), m.steps.length - 1])];
  const left = need.filter((i) => !done(i));
  return { won: !left.length, left, flagOnly: left.length > 0 && done(m.steps.length - 1) };
}

/* commands named in a how-to, for the beginner's "commands in this step" list */
export function commandsIn(hint, MAN) {
  const seen = new Set();
  for (const m of String(hint || '').matchAll(/(?<=^|[|;`:(]\s*|&&\s*|\bthen:?\s+|\bsudo\s+)([a-z][a-z0-9-]*)(?=\s|$|`|,|;)/g)) if (MAN[m[1]]) seen.add(m[1]);
  return [...seen];
}
