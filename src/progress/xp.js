/* XP, ranks, achievements and the daily streak. Each award key counts once, so repeating a mission can't farm XP.
   A higher value for the same key adds only the difference. */
export const SAVE_KEY = 'bp-progress';

export const RANKS = [
  { name: 'Initiate', at: 0 },
  { name: 'Scout', at: 100 },
  { name: 'Operative', at: 400 },
  { name: 'Breaker', at: 900 },
  { name: 'Infiltrator', at: 1600 },
  { name: 'Sentinel', at: 2600 },
  { name: 'Vanguard', at: 4000 },
  { name: 'Warden', at: 6000 },
  { name: 'Shadow Knight', at: 8500 },
  { name: 'Arch Knight', at: 12000 },
].map((r, i) => ({ ...r, tier: i }));

export function rankFor(xp) {
  let r = RANKS[0];
  for (const x of RANKS) if (xp >= x.at) r = x;
  const next = RANKS[r.tier + 1] || null;
  return {
    ...r,
    next,
    into: xp - r.at,
    span: next ? next.at - r.at : 0,
    pct: next ? (xp - r.at) / (next.at - r.at) : 1,
  };
}

export const XP = {
  mission: (m, level) => (50 + 50 * (m?.level || 1)) * (level === 'expert' ? 1.5 : 1),
  chapter: (level) => (level === 'expert' ? 300 : 200),
  campaign: 500,
  boss: (level) => (level === 'expert' ? 375 : 250),
  flag: 30,
  liveFirst: 200,
  liveDaily: 40,
  duelFirst: 200,
  duelDaily: 40,
  net: 20, // every new network
  netFirst: 150, // on top of it, the first time and then once a day
  netDaily: 40,
  daily: (streak) => 75 + 10 * Math.min(Math.max(streak - 1, 0), 7),
};

/* ---- calendar days, in the player's own time zone ---- */
const p2 = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const dayNum = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};
export const keyOfNum = (n) => new Date(n * 864e5).toISOString().slice(0, 10);

/* The streak stays alive all day today: it only breaks once a whole day was missed. */
export function streakOf(days, today) {
  let n = dayNum(today);
  if (!days[keyOfNum(n)]) n--;
  let s = 0;
  while (days[keyOfNum(n)]) {
    s++;
    n--;
  }
  return s;
}
export function bestStreak(days) {
  let best = 0,
    run = 0,
    prev = null;
  for (const n of Object.keys(days)
    .map(dayNum)
    .sort((a, b) => a - b)) {
    run = prev !== null && n === prev + 1 ? run + 1 : 1;
    prev = n;
    best = Math.max(best, run);
  }
  return best;
}

/* ---- achievements: progress(c) returns [have, need] ---- */
const count = (id, icon, name, desc, xp, get, need) => ({
  id,
  icon,
  name,
  desc,
  xp,
  progress: (c) => [Math.min(get(c), need), need],
});
export function achievementsFor(missions, tracks) {
  const deep = missions.filter((m) => m.level >= 4).map((m) => m.id);
  return [
    count('first-blood', 'target', 'First blood', 'Complete your first mission.', 25, (c) => c.done.size, 1),
    count('missions-5', 'book', 'Field tested', 'Complete 5 missions.', 50, (c) => c.done.size, 5),
    count('missions-15', 'book', 'Hardened', 'Complete 15 missions.', 100, (c) => c.done.size, 15),
    count('missions-30', 'book', 'Veteran', 'Complete 30 missions.', 200, (c) => c.done.size, 30),
    count(
      'deep-end',
      'swords',
      'Deep end',
      'Complete a mission of level 4 or higher.',
      50,
      (c) => deep.filter((i) => c.done.has(i)).length,
      1,
    ),
    ...tracks
      .map((t) => {
        const ids = missions.filter((m) => m.track === t).map((m) => m.id);
        return ids.length
          ? Object.assign(
              count(
                'track-' + t.toLowerCase().replace(/\W+/g, '-'),
                'shield',
                `${t} cleared`,
                `Complete every ${t} mission.`,
                100,
                (c) => ids.filter((i) => c.done.has(i)).length,
                ids.length,
              ),
              { track: t },
            )
          : null;
      })
      .filter(Boolean),
    count('flag-1', 'flag', 'Trespasser', 'Capture a flag in TAyriBox free-play.', 25, (c) => c.stat('flags'), 1),
    count(
      'flag-all',
      'flag',
      'Clean sweep',
      'Capture every TAyriBox flag in one run.',
      150,
      (c) => c.stat('sweeps'),
      1,
    ),
    count(
      'net-5',
      'flag',
      'Never the same twice',
      'Clear 5 different random networks.',
      100,
      (c) => c.stat('networks'),
      5,
    ),
    count('live-win', 'shield', 'Held the line', 'Win a live defense.', 50, (c) => c.stat('liveWins'), 1),
    count(
      'live-early',
      'shield',
      'Never got in',
      'Win a live defense before the attacker logs in.',
      100,
      (c) => c.stat('liveClean'),
      1,
    ),
    count('live-5', 'swords', 'Standing watch', 'Win 5 live defenses.', 100, (c) => c.stat('liveWins'), 5),
    count('duel-1', 'swords', 'Face to face', 'Finish a multiplayer match.', 50, (c) => c.stat('duels'), 1),
    count('duel-win', 'swords', 'Better half', 'Win a multiplayer match.', 100, (c) => c.stat('duelWins'), 1),
    count('boss-1', 'swords', 'Still standing', 'Win a boss fight.', 50, (c) => c.bosses, 1),
    count(
      'boss-clean',
      'shield',
      'Untouched',
      'Win a boss fight with the result Untouched.',
      100,
      (c) => c.stat('bossClean'),
      1,
    ),
    count(
      'boss-expert',
      'swords',
      'No instructions',
      'Win a boss fight on Expert.',
      100,
      (c) => c.stat('bossExpert'),
      1,
    ),
    count(
      'boss-all',
      'swords',
      'None left standing',
      'Beat the boss of every category.',
      300,
      (c) => c.bosses,
      tracks.length,
    ),
    count('daily-1', 'day', 'Reporting in', 'Solve a daily challenge.', 25, (c) => Object.keys(c.days).length, 1),
    count(
      'daily-clean',
      'day',
      'One shot',
      'Solve a daily challenge on the first answer.',
      25,
      (c) => Object.values(c.days).filter((d) => d.tries === 1).length,
      1,
    ),
    count(
      'daily-fast',
      'day',
      'Under pressure',
      'Solve a daily challenge in under 2 minutes.',
      50,
      (c) => Object.values(c.days).filter((d) => d.secs < 120).length,
      1,
    ),
    count('streak-3', 'flame', 'Three in a row', 'Reach a 3 day streak.', 50, (c) => bestStreak(c.days), 3),
    count('streak-7', 'flame', 'Full week', 'Reach a 7 day streak.', 100, (c) => bestStreak(c.days), 7),
    count('streak-30', 'flame', 'Sworn in', 'Reach a 30 day streak.', 300, (c) => bestStreak(c.days), 30),
    count('daily-25', 'day', 'Regular', 'Solve 25 daily challenges.', 150, (c) => Object.keys(c.days).length, 25),
  ];
}

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const num = (x) => (Number.isFinite(x) && x > 0 ? x : 0);

export class Progression {
  /* done: the live Set of completed mission ids, owned by the app */
  constructor({ storage, missions, tracks, done, now = () => new Date() }) {
    Object.assign(this, { storage, missions, done, now });
    this.subs = new Set();
    this.achievements = achievementsFor(missions, tracks);
    let raw = {};
    try {
      raw = obj(JSON.parse(storage.getItem(SAVE_KEY) || '{}'));
    } catch {
      /* unreadable save: missions are counted again below */
    }
    this.isNew = !raw.v;
    const awards = {};
    for (const [k, v] of Object.entries(obj(raw.awards))) if (num(v)) awards[k] = v;
    const days = {};
    for (const [k, v] of Object.entries(obj(raw.days)))
      if (/^\d{4}-\d\d-\d\d$/.test(k)) days[k] = { secs: num(v?.secs), tries: num(v?.tries) || 1 };
    this.s = { ...raw, v: 1, awards, days, stats: obj(raw.stats), got: obj(raw.got) };
    /* missions finished before XP existed still count, without a burst of pop-ups */
    const before = this.xp;
    for (const id of done) this.s.awards['mission:' + id] ??= XP.mission(missions.find((m) => m.id === id));
    this.check(true);
    this.recovered = this.xp - before;
    this.save();
  }
  on(fn) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  emit(e) {
    for (const f of [...this.subs]) f(e);
  }
  save() {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.s));
    } catch {
      /* storage full or blocked: keep playing */
    }
  }

  get xp() {
    return Object.values(this.s.awards).reduce((a, b) => a + b, 0);
  }
  get rank() {
    return rankFor(this.xp);
  }
  get days() {
    return this.s.days;
  }
  get today() {
    return dayKey(this.now());
  }
  get streak() {
    return streakOf(this.s.days, this.today);
  }
  /* the streak as it would stand once `day` is solved */
  streakIf(day) {
    return streakOf({ ...this.s.days, [day]: {} }, day);
  }
  get best() {
    return bestStreak(this.s.days);
  }
  stat(k) {
    return num(this.s.stats[k]);
  }
  get bosses() {
    return Object.keys(this.s.awards).filter((k) => k.startsWith('boss:')).length;
  }
  bump(k) {
    this.s.stats[k] = this.stat(k) + 1;
  }
  has(id) {
    return !!this.s.got[id];
  }

  /* returns the XP actually gained (0 when this key was already worth as much) */
  award(key, xp, label = '') {
    const had = num(this.s.awards[key]),
      gained = Math.max(0, Math.round(num(xp)) - had);
    const old = this.rank.tier;
    if (gained) {
      this.s.awards[key] = had + gained;
      this.emit({ type: 'xp', gained, label, key });
    }
    this.check();
    this.save();
    if (this.rank.tier > old) this.emit({ type: 'rank', rank: this.rank });
    return gained;
  }
  check(quiet = false) {
    for (const a of this.achievements) {
      if (this.has(a.id)) continue;
      const [n, of] = a.progress(this);
      if (n < of) continue;
      this.s.got[a.id] = this.now().getTime();
      this.s.awards['ach:' + a.id] = a.xp;
      if (!quiet) this.emit({ type: 'achievement', a });
    }
  }

  /* ---- things the app reports ---- */
  mission(m, level) {
    return this.award('mission:' + m.id, XP.mission(m, level), m.title);
  }
  chapter(id, level) {
    return this.award('chapter:' + id, XP.chapter(level), 'Campaign chapter');
  }
  /* returns everything this win was worth, new achievements included */
  boss(b, level, { grade } = {}) {
    const was = this.xp;
    if (grade === 'Untouched') this.bump('bossClean');
    if (level === 'expert') this.bump('bossExpert');
    this.award('boss:' + b.id, XP.boss(level), `${b.name} beaten`);
    return this.xp - was;
  }
  campaign() {
    return this.award('campaign', XP.campaign, 'Campaign complete');
  }
  flag(name) {
    this.bump('flags');
    return this.award('flag:' + name, XP.flag, name);
  }
  sweep() {
    this.bump('sweeps');
    return this.award('sweep', 0);
  }
  /* a flag in a random network: the XP comes when the whole network is cleared */
  netFlag() {
    this.bump('flags');
    return this.award('net:flag', 0);
  }
  network(code) {
    if (this.s.awards['net:' + code]) return 0;
    this.bump('networks');
    this.award('net:' + code, XP.net, 'Random network');
    return this.s.awards['net:first']
      ? this.award('net:' + this.today, XP.netDaily, 'Random network')
      : this.award('net:first', XP.netFirst, 'Random network');
  }
  live({ win, clean }) {
    if (!win) return 0;
    this.bump('liveWins');
    if (clean) this.bump('liveClean');
    return this.s.awards['live:first']
      ? this.award('live:' + this.today, XP.liveDaily, 'Live defense')
      : this.award('live:first', XP.liveFirst, 'Live defense');
  }
  /* a multiplayer match that was played to the end, won or lost */
  duel({ win }) {
    this.bump('duels');
    if (win) this.bump('duelWins');
    return this.s.awards['duel:first']
      ? this.award('duel:' + this.today, XP.duelDaily, 'Multiplayer match')
      : this.award('duel:first', XP.duelFirst, 'Multiplayer match');
  }
  /* day is the date the puzzle belongs to, even if it is solved after midnight */
  daily(day, { secs, tries }) {
    if (this.s.days[day]) return 0;
    this.s.days[day] = { secs: Math.round(secs), tries };
    return this.award('daily:' + day, XP.daily(streakOf(this.s.days, day)), 'Daily challenge');
  }
}
