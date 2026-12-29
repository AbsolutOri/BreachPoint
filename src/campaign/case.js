import { md5, pick, rand } from '../engine/util.js';
import { newWorld, WORDS } from '../engine/kit.js';

/* The case file carries facts between chapters. They are rolled once per campaign, so a password from chapter 2 still works in 7. */
const KEY = 'bp-campaign';
const store = () => globalThis.localStorage;
export const INTRUDER = '203.0.113.66';
export const OLD = '10.10.10.77';
export const HOUR = '0217';
const DAY = 86400000;

export function loadCase() {
  try {
    const c = JSON.parse(store()?.getItem(KEY) || 'null');
    return c?.v === 1 ? c : null;
  } catch {
    return null;
  }
}
export function saveCase(c) {
  store()?.setItem(KEY, JSON.stringify(c));
}
export function dropCase() {
  store()?.removeItem(KEY);
}

export async function newCase() {
  const simple = WORDS.filter((w) => /^[a-z]+20\d\d$/.test(w));
  const deployPw = pick(simple);
  let supportPw = pick(simple);
  while (supportPw === deployPw) supportPw = pick(simple);
  const c = {
    v: 1,
    start: Date.now(),
    chapter: 0,
    done: [],
    levels: {},
    evidence: [],
    choices: {},
    home: {},
    night: null,
    ending: null,
    facts: {
      deployPw,
      supportPw,
      ticket: rand(3100, 3899),
      miraPw: md5(String(Math.random())).slice(0, 14),
      archives: {},
    },
  };
  /* the stolen archives are really encrypted, so they really have to be decrypted */
  const w = newWorld({ speed: 0 });
  const h = w.addHost({ name: 'x', ip: '10.0.0.1' });
  for (const n of [7, 8]) {
    h.fs.put('/tmp/o.csv', orders(n));
    const { out } = await w.run(
      h,
      'root',
      `openssl enc -aes-256-cbc -pbkdf2 -a -in /tmp/o.csv -pass pass:${archivePass(c)}`,
    );
    c.facts.archives[n] = out;
  }
  w.dispose();
  return c;
}
export const archivePass = (c) => `${c.facts.supportPw}-${HOUR}`;

const PEOPLE = ['R. Aldous', 'P. Imre', 'S. Okafor', 'T. Lindqvist', 'H. Marsh', 'V. Osei', 'L. Farrow', 'K. Duarte'];
function orders(n) {
  return (
    'order,customer,card,total\n' +
    PEOPLE.map(
      (p, i) =>
        `${n}${String(410 + i * 7)},${p},**** ${1000 + ((n * 977 + i * 1313) % 8999)},${(19 + ((n * 31 + i * 47) % 160)).toFixed(2)}`,
    ).join('\n') +
    `\n# pulled night ${n}\n`
  );
}

/* night n (1 to 9) at 02:17 plus some seconds. Night 9 is tonight. */
export function nightAt(c, n, sec = 0) {
  const d = new Date(c.start - (9 - n) * DAY);
  d.setHours(2, 17, 0, 0);
  return d.getTime() + sec * 1000;
}
export const dayOf = (c, back) => {
  const d = new Date(c.start - back * DAY);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
};

/* the player's own files travel with them */
export function packHome(c, host, home) {
  const out = {};
  let size = 0;
  for (const p of host.fs.walk(home)) {
    const n = host.fs.get(p),
      rel = p.slice(home.length + 1);
    if (n.type !== 'f' || rel.startsWith('.ssh/') || rel === 'README.txt' || rel.startsWith('tickets/')) continue;
    size += n.content.length;
    if (size > 60000) break;
    out[rel] = { c: n.content, m: n.mode };
  }
  c.home = out;
}
export function unpackHome(c, host, user) {
  const home = host.users[user].home;
  const dir = home + '/case';
  host.fs.mkdirp(dir, { owner: user, group: user });
  for (const [rel, f] of Object.entries(c.home)) {
    const parts = rel.split('/').slice(0, -1);
    let at = home;
    for (const s of parts) {
      at += '/' + s;
      host.fs.mkdirp(at, { owner: user, group: user });
    }
    host.fs.put(`${home}/${rel}`, f.c, { owner: user, group: user, mode: f.m });
  }
}
/* a chapter can be replayed from the state it started in */
const PARTS = ['done', 'evidence', 'choices', 'home', 'night', 'ending', 'wrong'];
export function mark(c, i) {
  (c.marks ??= {})[i] = JSON.parse(JSON.stringify(Object.fromEntries(PARTS.map((k) => [k, c[k] ?? null]))));
}
export function rewind(c, i) {
  if (!c.marks?.[i]) return false;
  Object.assign(c, JSON.parse(JSON.stringify(c.marks[i])));
  c.chapter = i;
  for (const k of Object.keys(c.marks)) if (+k > i) delete c.marks[k];
  return true;
}
export const has = (c, id) => c.evidence.includes(id);
