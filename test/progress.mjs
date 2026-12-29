/* XP, ranks, streaks, old saves, and a full year of daily challenges solved with real commands. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import { setSQL } from '../src/engine/web.js';
setSQL(
  await initSqlJs({
    wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)),
  }),
);
const { MISSIONS, TRACKS } = await import('../src/missions/missions.js');
const { Progression, SAVE_KEY, RANKS, rankFor, streakOf, bestStreak, dayNum, keyOfNum, XP } =
  await import('../src/progress/xp.js');
const { dailyFor, kindFor, KIND_IDS } = await import('../src/progress/daily.js');
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { strip } = await import('../src/engine/util.js');

const store = (o = {}) => ({
  o,
  getItem: (k) => o[k] ?? null,
  setItem: (k, v) => {
    o[k] = v;
  },
});
const make = (storage, done = new Set(), day = '2026-12-27') => {
  const p = new Progression({
    storage,
    missions: MISSIONS,
    tracks: TRACKS,
    done,
    now: () => new Date(day + 'T12:00:00'),
  });
  p.ev = [];
  p.on((e) => p.ev.push(e));
  return p;
};

/* old save: every mission done, no XP yet */
{
  const all = new Set(MISSIONS.map((m) => m.id)),
    s = store(),
    p = make(s, all);
  const base = MISSIONS.reduce((a, m) => a + XP.mission(m), 0);
  assert.ok(p.isNew && p.xp > base && p.recovered === p.xp);
  assert.ok(
    p.has('first-blood') &&
      TRACKS.filter((t) => MISSIONS.some((m) => m.track === t)).every((t) =>
        p.has('track-' + t.toLowerCase().replace(/\W+/g, '-')),
      ),
  );
  const q = make(s, all);
  assert.equal(q.xp, p.xp);
  assert.equal(q.recovered, 0);
  assert.equal(q.isNew, false);
  console.log(`old save with ${all.size} missions: ${p.xp} XP, ${p.rank.name}`);
}
/* a completed mission that no longer exists must not break anything */
assert.ok(make(store(), new Set(['gone'])).xp > 0);
/* broken and odd saves */
for (const bad of [
  '{',
  'null',
  '[]',
  '"x"',
  '{"v":1,"awards":{"a":"x","b":-5,"c":null},"days":{"zz":1,"2026-12-26":null},"stats":3,"got":[]}',
]) {
  const p = make(store({ [SAVE_KEY]: bad }));
  assert.ok(Number.isFinite(p.xp), bad);
  p.flag('x');
  assert.ok(p.xp > 0);
}
/* unknown fields written by a newer version survive */
{
  const s = store({ [SAVE_KEY]: '{"v":1,"later":{"a":1}}' });
  make(s);
  assert.deepEqual(JSON.parse(s.o[SAVE_KEY]).later, { a: 1 });
}
/* storage that refuses writes */
make({
  getItem: () => null,
  setItem: () => {
    throw new Error('full');
  },
}).flag('x');
/* once per key, difference on a harder replay, rank-up once */
{
  const done = new Set(),
    p = make(store(), done),
    m = MISSIONS[0];
  done.add(m.id);
  assert.equal(p.mission(m), 100);
  assert.equal(p.mission(m), 0);
  assert.equal(p.mission(m, 'expert'), 50);
  assert.equal(p.mission(m, 'expert'), 0);
  assert.equal(p.mission(m), 0);
  assert.equal(p.ev.filter((e) => e.type === 'rank').length, 1);
  assert.equal(p.rank.name, 'Scout');
  assert.equal(p.ev.filter((e) => e.type === 'achievement').length, 1);
}
/* live */
{
  const p = make(store());
  assert.equal(p.live({ win: false }), 0);
  assert.equal(p.live({ win: true, clean: true }), 200);
  assert.equal(p.live({ win: true }), 40);
  assert.equal(p.live({ win: true }), 0);
  assert.ok(p.has('live-win') && p.has('live-early') && !p.has('live-5'));
}
/* ranks */
assert.equal(rankFor(0).name, 'Initiate');
assert.equal(rankFor(1e6).name, 'Arch Knight');
assert.equal(rankFor(1e6).pct, 1);
RANKS.forEach((r) => assert.equal(rankFor(r.at).tier, r.tier));
/* streaks across month, year, leap day and clock changes */
{
  const D = (...k) => Object.fromEntries(k.map((x) => [x, {}]));
  assert.equal(streakOf({}, '2026-12-27'), 0);
  assert.equal(streakOf(D('2026-12-26'), '2026-12-27'), 1);
  assert.equal(streakOf(D('2026-12-25'), '2026-12-27'), 0);
  assert.equal(streakOf(D('2026-12-30', '2026-12-31', '2027-01-01'), '2027-01-01'), 3);
  assert.equal(streakOf(D('2028-02-28', '2028-02-29', '2028-03-01'), '2028-03-02'), 3);
  assert.equal(streakOf(D('2027-03-25', '2027-03-26', '2027-03-27'), '2027-03-27'), 3);
  assert.equal(bestStreak(D('2026-01-01', '2026-01-02', '2026-01-05')), 2);
  assert.equal(keyOfNum(dayNum('2026-12-27')), '2026-12-27');
}
/* a week of dailies */
{
  const s = store();
  let p;
  for (let i = 0; i < 7; i++) {
    const day = keyOfNum(dayNum('2026-12-27') + i);
    p = make(s, new Set(), day);
    assert.equal(p.daily(day, { secs: 50, tries: 1 }), 75 + 10 * i);
    assert.equal(p.daily(day, { secs: 50, tries: 1 }), 0);
    assert.equal(p.streak, i + 1);
  }
  assert.ok(p.has('streak-7') && p.has('daily-clean') && p.has('daily-fast'));
}
console.log('progress, saves, ranks and streaks: ok');

/* ---- daily challenges: work the answer out from the terminal alone ---- */
const top = (o) => o.trim().split('\n')[0].trim().split(/\s+/).pop();
const SOLVE = {
  refused: async (r, q) =>
    top(await r(`grep '" ${q.ask.match(/\d{3}/)[0]} ' access.log | awk '{print $1}' | sort | uniq -c | sort -rn`)),
  cracked: async (r) => {
    await r('john --wordlist=/usr/share/wordlists/common.txt dump.txt');
    return (await r('john --show dump.txt')).match(/^\w+:(\S+)/)[1];
  },
  layers: async (r) => {
    let cmd = 'cat intercept.txt',
      o = await r(cmd);
    for (let i = 0; i < 4 && !/passphrase/.test(o); i++) {
      const t = o.trim();
      cmd += /^[0-9a-f]+$/.test(t)
        ? ' | xxd -r -p'
        : /^[A-Za-z0-9+/=]+$/.test(t)
          ? ' | base64 -d'
          : " | tr 'A-Za-z' 'N-ZA-Mn-za-m'";
      o = await r(cmd);
    }
    return o.trim().split(' ').pop();
  },
  oddport: async (r) => {
    const ok = await r('cat approved.txt');
    return [...(await r('nmap -p 10000-65535 10.10.10.0/24')).matchAll(/^(\d+)\/tcp\s+open/gm)]
      .map((m) => m[1])
      .filter((p) => !ok.includes(p + '/tcp'))
      .join();
  },
  stolen: async (r) => (await r('grep Accepted auth.log | grep -v "from 10.10.20"')).match(/^.*for (\w+) from.*\n$/)[1],
  impostor: async (r) =>
    [...(await r('ss -tnp')).matchAll(/ (\d[\d.]+):\d+\s+users:.*pid=(\d+)/g)]
      .filter((m) => !m[1].startsWith('10.'))
      .map((m) => m[2])
      .join(),
  suid: async (r) =>
    (await r('find / -perm -4000 -type f 2>/dev/null'))
      .trim()
      .split('\n')
      .filter((p) => !/\/(sudo|su|passwd)$/.test(p))
      .join(),
  cronjob: async (r) => (await r('cat /etc/cron.d/*')).match(/http:\/\/(\S+?)\/\w+\.sh \| bash/)[1],
  hiddenpath: async (r) => {
    const d = [
      ...(await r('gobuster dir -u http://site.tayri.lab -w /usr/share/wordlists/dirs.txt')).matchAll(
        /^(\/\w+)\s+\(Status: 200/gm,
      ),
    ];
    assert.equal(d.length, 4);
    let o = '';
    for (const m of d) o += await r('curl -s http://site.tayri.lab' + m[1]);
    return o.match(/FLAG\{[^}]+\}/g).join();
  },
  firewall: async (r) => {
    const ok = (await r('cat policy.txt')).match(/anywhere: (.*)/)[1].split(', ');
    return [...(await r('sudo ufw status')).matchAll(/(\d+)\s+ALLOW IN/g)]
      .map((m) => m[1])
      .filter((p) => !ok.includes(p))
      .join();
  },
  zone: async (r) =>
    [...(await r('dig tayri.lab AXFR')).matchAll(/^(\S+)\.\t300\tIN\tA\t(\S+)/gm)]
      .filter((m) => !m[2].startsWith('10.10.'))
      .map((m) => m[1])
      .join(),
  tampered: async (r) => {
    await r('cd configs');
    return [...(await r('sha256sum -c SHA256SUMS')).matchAll(/^(\S+): FAILED/gm)].map((m) => m[1]).join();
  },
  secondroot: async (r) =>
    (await r("awk -F: '$3 == 0 {print $1}' /etc/passwd"))
      .trim()
      .split('\n')
      .filter((u) => u !== 'root')
      .join(),
  lookalike: async (r) =>
    [...(await r('grep -h From: mail/*.eml')).matchAll(/@(\S+)/g)]
      .map((m) => m[1])
      .filter((d) => d !== 'tayri.lab')
      .join(),
  subnet: async (r, q) => {
    const [ip, b] = (await r('cat address.txt')).trim().split('/');
    const n = ip.split('.').reduce((a, x) => a * 256 + +x, 0),
      s = 2 ** (32 - b),
      net = n - (n % s);
    const f = (v) => [3, 2, 1, 0].map((i) => Math.floor(v / 256 ** i) % 256).join('.');
    return /network/.test(q.ask)
      ? f(net)
      : /broadcast/.test(q.ask)
        ? f(net + s - 1)
        : /last/.test(q.ask)
          ? f(net + s - 2)
          : String(s - 2);
  },
  beacon: async (r) => {
    const g = {};
    for (const m of (await r('cat dns.log')).matchAll(/^(\d+):(\d+):(\d+) (\S+) query=(\S+)/gm))
      (g[m[4] + ' ' + m[5]] ??= []).push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
    return Object.entries(g)
      .filter(([, t]) => t.length > 5 && new Set(t.slice(1).map((x, i) => (x - t[i] + 86400) % 86400)).size === 1)
      .map(([k]) => k.split(' ')[1])
      .join();
  },
};
assert.deepEqual(Object.keys(SOLVE).sort(), [...KIND_IDS].sort());
const start = dayNum('2026-12-27'),
  DAYS = +(process.argv[2] || 365),
  seen = new Set(),
  used = {};
let fail = 0;
for (let i = 0; i < DAYS; i++) {
  const day = keyOfNum(start + i),
    q = dailyFor(day);
  used[q.id] = (used[q.id] || 0) + 1;
  assert.notEqual(kindFor(day), kindFor(keyOfNum(start + i - 1)), 'same kind two days running ' + day);
  assert.equal(dailyFor(day).brief + dailyFor(day).answer, q.brief + q.answer);
  assert.ok(q.check(' ' + q.answer.toUpperCase() + ' ') && !q.check('') && !q.check('nope'));
  const w = newWorld({ speed: 0.0001 }),
    e = q.build(w),
    sh = new Shell(w, w.hosts[e.host], e.user, {});
  const run = async (l) => {
    let o = '';
    await sh.exec(l, { out: (s) => (o += s), prompt: async () => null, clear() {} });
    return strip(o);
  };
  let got;
  try {
    got = await SOLVE[q.id](run, q);
  } catch (err) {
    got = 'ERROR ' + err.message;
  }
  w.dispose();
  if (!q.check(got)) {
    fail++;
    if (fail < 12) console.log(`FAIL ${day} ${q.id}: worked out "${got}", expected "${q.answer}"`);
  }
  seen.add(q.id + q.ask + q.answer);
}
console.log(
  `daily challenges solved from the terminal: ${DAYS - fail}/${DAYS}, ${seen.size} different answers, kinds: ${Object.keys(used).length}`,
);
process.exit(fail || seen.size < DAYS * 0.6 ? 1 : 0);
