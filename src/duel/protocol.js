import { sha256 } from '../engine/util.js';

/* What two copies of the app say to each other. Everything that arrives is checked here against a fixed shape:
   unknown messages and fields are dropped, and text has a length limit. */
export const MAX_LINE = 4000,
  MAX_FILE = 200000;

const bad = Symbol('bad');
const str = (max) => (v) => (typeof v === 'string' ? v.slice(0, max) : bad);
const file = (v) => (typeof v === 'string' && v.length <= MAX_FILE ? v : bad);
const int = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : bad);
const bool = (v) => (typeof v === 'boolean' ? v : bad);
const maybe = (f) => (v) => (v == null ? null : f(v));
const list = (f, max) => (v) => {
  if (!Array.isArray(v)) return bad;
  const l = v.slice(0, max).map(f);
  return l.includes(bad) ? bad : l;
};
const one =
  (...names) =>
  (v) =>
    names.includes(v) ? v : bad;
const shape = (fields) => (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return bad;
  const o = {};
  for (const [k, f] of Object.entries(fields)) {
    const x = f(Object.hasOwn(v, k) ? v[k] : undefined);
    if (x === bad) return bad;
    o[k] = x;
  }
  return o;
};
const name = str(64),
  text = str(2000),
  word = (v) => (v == null ? undefined : typeof v === 'string' ? v.slice(0, 1000) : Number.isFinite(v) ? v : bad);

const PS1 = shape({ user: name, host: name, dir: text, root: bool });
const ROLE = one('attack', 'defend');
const SIDE = shape({
  attacker: int,
  points: int,
  outage: int,
  last: maybe(int),
  flags: list(shape({ name: text, points: int, how: maybe(one('taken', 'lost')), at: maybe(int) }), 12),
  spots: list(shape({ title: text, say: text }), 12),
});
const LOG = shape({
  id: int,
  t: int,
  host: name,
  source: name,
  msg: text,
  sev: word,
  ip: word,
  user: word,
  type: word,
  path: word,
  status: word,
  ua: word,
  method: word,
});

/* from a player to the lab */
const TO_LAB = {
  ready: {},
  quit: {},
  giveup: {},
  open: { term: int },
  close: { term: int },
  line: { term: int, line: str(MAX_LINE) },
  reply: { term: int, q: int, v: maybe(str(MAX_LINE)) },
  stop: { term: int },
  tab: { term: int, q: int, line: str(MAX_LINE) },
  save: { edit: int, text: file },
};
/* from the lab to a player */
const TO_PLAYER = {
  room: { names: list(str(24), 2), minutes: int, size: int, head: int, you: int },
  round: {
    n: int,
    role: ROLE,
    size: int,
    range: name,
    entry: shape({ user: name, host: name }),
    flags: list(shape({ name: text, points: int }), 12),
    servers: list(shape({ host: name, user: name, ip: name }), 8),
  },
  clock: { left: int, head: int, held: bool },
  score: {
    points: int,
    outage: int,
    down: list(text, 24),
    flags: list(shape({ i: int, how: one('taken', 'lost'), at: int }), 12),
  },
  hosts: {
    list: list(
      shape({
        name,
        role: name,
        kind: name,
        ips: list(name, 8),
        down: bool,
        isolated: bool,
        near: bool,
        owned: bool,
      }),
      12,
    ),
    cables: list(list(name, 2), 12),
  },
  logs: { list: list(LOG, 7000) },
  alert: { rule: text, sev: one('info', 'low', 'med', 'high', 'crit'), ip: word, tip: maybe(text), host: word },
  out: { term: int, s: str(400000) },
  clear: { term: int },
  ask: { term: int, q: int, text, hidden: bool },
  done: { term: int, ps1: PS1, depth: int },
  tabs: { term: int, q: int, word: str(MAX_LINE), opts: list(text, 400) },
  edit: { term: int, edit: int, host: name, path: text, user: name, text: file, ok: bool },
  saved: { path: text, ok: bool },
  over: { n: int, why: one('time', 'flags', 'giveup'), sides: list(SIDE, 2), winner: maybe(int), last: bool },
  waiting: { ready: list(bool, 2) },
  end: { why: one('quit', 'lost'), who: int },
};
const compile = (all) => Object.fromEntries(Object.entries(all).map(([t, f]) => [t, shape(f)]));
const toLab = compile(TO_LAB),
  toPlayer = compile(TO_PLAYER);
const check = (kinds, m) => {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string' || !Object.hasOwn(kinds, m.t)) return null;
  const o = kinds[m.t](m);
  return o === bad ? null : { t: m.t, ...o };
};
export const forLab = (m) => check(toLab, m);
export const forPlayer = (m) => check(toPlayer, m);

/* ---- the first words, before anybody trusts anybody ---- */
export const proof = (secret, ...parts) => sha256(`${secret}|${sha256([secret, ...parts].join('|'))}`);
export const nonce = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('');
export function parse(textLine) {
  try {
    const m = JSON.parse(textLine);
    return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
  } catch {
    return {};
  }
}

/* A numbered stream of messages that survives a lost connection: what the other side has not confirmed is kept and
   sent again on the next one. */
export class Link {
  constructor(onMessage, onBroken = () => {}) {
    this.onMessage = onMessage;
    this.onBroken = onBroken;
    this.sent = 0;
    this.got = 0;
    this.kept = [];
    this.size = 0;
    this.wire = null;
  }
  send(m) {
    const text = JSON.stringify({ n: ++this.sent, m });
    this.kept.push([this.sent, text]);
    this.size += text.length;
    if (this.size > 24e6) return this.onBroken();
    this.wire?.(text);
  }
  /* wire: a function that sends one line. theirs: the last number the other side has. */
  attach(wire, theirs = 0) {
    this.confirm(theirs);
    this.wire = wire;
    for (const [, text] of this.kept) wire(text);
  }
  detach() {
    this.wire = null;
  }
  confirm(n) {
    if (!Number.isSafeInteger(n)) return;
    while (this.kept.length && this.kept[0][0] <= n) this.size -= this.kept.shift()[1].length;
  }
  beat() {
    this.wire?.(JSON.stringify({ a: this.got }));
  }
  receive(line) {
    const { n, m, a } = parse(line);
    if (a !== undefined) this.confirm(a);
    if (n !== this.got + 1) return; // an old one again, or none at all
    this.got = n;
    if (n % 50 === 0) this.beat();
    this.onMessage(m);
  }
}
