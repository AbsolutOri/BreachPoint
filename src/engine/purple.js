import { c, rand, strip } from './util.js';
import { Shell } from './shell.js';
import { soc, SOC_KEY } from './kit.js';

/* Both sides of one attack. While the learner attacks, every command is taped. After `defend` the same commands
   come back from other addresses, and a fix only counts if they no longer reach the prize.
   A mission starts it with purple(w, { finds, prize, route }):
   finds: [{ id, name, re }] what an attacker can learn on the way. A capture group is a secret, such as a password.
   prize: the id of the find the attack is about.
   wait: why it is too early to change sides, or an empty text.
   route: a known way in, [{ line, answers, second, wait }], for when the learner's own cannot be repeated. */
const ME = 'tayri',
  HOME = ['/home/learner', '/tmp', '/root'],
  GAME = /^\s*(submit|answer|labcheck|defend|replay|newip|help|man|clear)\b/,
  LISTENS = /\b(nc|ncat|netcat)\s+(-\w+\s+)*-\w*l|http\.server/;
const at = (sh) => `${sh.f.u.name}@${sh.f.h.name}`;

export function purple(w, { finds, prize, route, wait = () => '' }) {
  const P = (w.purple = {
    side: 'red',
    finds,
    prize,
    route,
    wait,
    tape: [],
    runs: [],
    keep: new Map(),
    used: new Set(),
    ip: null,
  });
  P.off = w.on((e) => {
    if (e.type === 'typed' && P.side === 'red' && !GAME.test(e.cmd.line)) P.tape.push(e.cmd);
  });
  P.has = (id) => seen(P, P.tape, id);
  return P;
}
const findOf = (P, id) => P.finds.find((f) => f.id === id);
const seen = (P, tape, id) => tape.some((r) => findOf(P, id).re.test(strip(r.out)));

/* what each command gave the attacker: new finds, new accounts, and the prize every time */
function gains(P, tape) {
  const had = new Set(),
    been = new Set([`learner@${ME}`]);
  return tape.map((r) => {
    const got = P.finds.filter((f) => (f.id === P.prize || !had.has(f.id)) && f.re.test(strip(r.out)));
    got.forEach((f) => had.add(f.id));
    const place = r.now && `${r.now.user}@${r.now.host}`,
      fresh = place && !been.has(place);
    if (place) been.add(place);
    return { got, place: fresh ? r.now : null };
  });
}
const words = ({ got, place }) => [
  ...(place ? [`a shell on ${place.host} as ${place.user}`] : []),
  ...got.map((f) => f.name),
];

/* Runs a tape again. The attacker keeps what it stole: saved files stay, and a secret that changed is replaced by the
   new one if the same trick still shows it. */
async function run(w, ip, { onLine = () => {}, pace = 0, sleep } = {}) {
  const P = w.purple,
    me = Object.create(w.hosts[ME]),
    signal = { aborted: false, hurry: true },
    desks = new Map(),
    runs = [],
    first = gains(P, P.tape),
    secrets = [];
  me.ips = [ip, ...me.ips];
  P.tape.forEach((r, i) =>
    first[i].got.forEach((f) => {
      const old = strip(r.out).match(f.re)[1];
      if (old) secrets.push({ f, old, heard: LISTENS.test(r.line) });
    }),
  );
  const now = (f) => runs.map((q) => strip(q.out).match(f.re)?.[1]).findLast(Boolean);
  const swap = (s) => secrets.reduce((t, { f, old }) => (t.includes(old) ? t.replaceAll(old, now(f) || old) : t), s);
  const desk = (key) => {
    if (!desks.has(key)) desks.set(key, { sh: new Shell(w, me, 'learner', { onTyped: () => {} }), busy: null });
    return desks.get(key);
  };
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  /* what this command got the first time, and what it gets now */
  const tell = async (q) => {
    if (q.told || !q.was.length) return;
    q.told = true;
    const { place, got } = q.first,
      there = place && at(q.desk.sh) === `${place.user}@${place.host}`;
    q.got = words({ place: there ? place : null, got: got.filter((f) => f.re.test(strip(q.out))) });
    await onLine(q);
    if (pace) await sleep(pace);
  };
  try {
    for (const [i, rec] of P.tape.entries()) {
      const listens = LISTENS.test(rec.line),
        was = words(first[i]);
      if (!listens && rec.code !== 0 && !was.length) continue;
      const d = desk(rec.sh);
      /* a secret that comes in by itself, such as a stolen cookie, may need a moment */
      for (const { f } of secrets.filter((s) => s.heard && rec.line.includes(s.old))) {
        for (let t = 0; t < 16 && !now(f); t++) await w.sleep(200);
        for (const q of runs.filter((r) => r.listens && r.first.got.includes(f))) await tell(q);
      }
      if (d.busy) {
        await Promise.race([d.busy, nap(400)]);
        for (const q of runs.filter((r) => r.listens && r.desk === d)) await tell(q);
      }
      const q = { line: rec.line, was, first: first[i], desk: d, listens, out: '', got: [] };
      runs.push(q);
      if (at(d.sh) === `${rec.user}@${rec.host}`) {
        const answers = rec.typed.filter((v) => v != null).flatMap((v) => [...new Set([swap(v), v])]);
        const p = d.sh.exec(swap(rec.line), {
          out: (s) => (q.out += s),
          prompt: async () => answers.shift() ?? null,
          clear() {},
          edit() {},
          signal,
        });
        if (listens) {
          d.busy = p;
          await nap(20);
        } else await Promise.race([p, nap(15000)]);
        for (const path of P.keep.keys()) keepLoot(P, me, path);
      }
      if (!listens) await tell(q);
    }
    for (const q of runs) await tell(q);
  } finally {
    signal.aborted = true;
    hangUp(w, [ip]);
  }
  return { ok: seen(P, runs, P.prize), lines: runs.filter((q) => q.was.length) };
}
/* a download that now brings an error page must not overwrite what was stolen earlier */
function keepLoot(P, me, path) {
  const old = P.keep.get(path),
    n = me.fs.get(path);
  if (!n) me.fs.n.set(path, { ...old });
  else if (n.content !== old.content && P.finds.some((f) => f.re.test(old.content) && !f.re.test(n.content)))
    Object.assign(n, { content: old.content });
}
/* ends every session and shell that came from these addresses */
function hangUp(w, ips) {
  for (const h of Object.values(w.hosts)) {
    if (h.name === ME) continue;
    const from = h.procs.filter((p) => ips.includes(p.src)).map((p) => p.pid),
      conns = h.conns.filter((x) => ips.some((i) => x.peer.startsWith(i + ':'))).map((x) => x.pid);
    /* from there it may have gone on to the next machine */
    if (from.length)
      for (const o of Object.values(w.hosts))
        for (const p of o.procs.filter((q) => h.ips.includes(q.src) && o !== h)) o.kill(p.pid);
    for (const pid of new Set([...from, ...conns])) h.kill(pid);
  }
}
/* an address this attacker has not used yet */
function address(P) {
  let ip;
  do ip = `203.0.113.${rand(20, 250)}`;
  while (P.used.has(ip) && P.used.size < 200);
  P.used.add(ip);
  return ip;
}

/* plays a mission's own route once, to have a tape of it */
async function tapeOf(w, route) {
  const tape = [],
    signal = { aborted: false, hurry: true },
    desks = [0, 1].map(() => new Shell(w, w.hosts[ME], 'learner', { onTyped: (rec) => tape.push(rec) }));
  for (const step of route) {
    const { line, answers = [], second, wait } = typeof step === 'function' ? step(tape) : step,
      A = [...answers];
    const p = desks[second ? 1 : 0].exec(line, {
      out() {},
      prompt: async () => A.shift() ?? null,
      clear() {},
      edit() {},
      signal,
    });
    if (LISTENS.test(line)) await new Promise((r) => setTimeout(r, 20));
    else await p;
    if (wait) await w.sleep(wait);
  }
  signal.aborted = true;
  hangUp(w, w.hosts[ME].ips);
  return tape;
}

/* true if the taped attack no longer reaches the prize */
export async function stopped(w) {
  const P = w.purple;
  if (P?.side !== 'blue') return false;
  const r = await run(w, address(P));
  P.runs.push(r);
  w.emit('replay', { ok: r.ok });
  return !r.ok;
}
/* the two rows every purple labcheck ends with */
export async function purpleRows(w, host = 'web01') {
  const h = w.hosts[host],
    r = await w.http('198.51.100.14', { url: 'http://shop.tayri.lab/' }),
    keys = h.fs.read('/home/ops/.ssh/authorized_keys');
  return [
    [
      r.status === 200 && !!h.svc.ssh.active && h.fwAllows('10.10.10.5', 22) && keys.includes(SOC_KEY) && !!h.users.ops,
      'the shop is open for customers, and you can still log in as ops',
    ],
    [await stopped(w), 'your own attack, played back from a new address, no longer works'],
  ];
}

export function installPurple({ def, E }) {
  const show = (x, r) => {
    x.out(`  ${c.dim('$')} ${r.line}\n`);
    for (const n of r.was)
      x.out(
        r.got.includes(n)
          ? `      ${c.red('got')} ${n}\n`
          : `      ${c.green('stopped:')} no ${n.replace(/^(a|the) /, '')}\n`,
      );
  };
  const play = async (x, ip) => {
    const r = await run(x.w, ip, { onLine: (q) => show(x, q), pace: 260, sleep: x.sleep });
    x.w.purple.runs.push(r);
    x.w.emit('replay', { ok: r.ok });
    return r;
  };
  def(
    'defend',
    async (x) => {
      const P = x.w.purple,
        m = x.w._mission;
      if (!P) throw E('defend: you have not attacked anything in this lab');
      if (P.side === 'blue') throw E('defend: you are already defending. Your attack comes back with: replay');
      if (!P.has(P.prize)) throw E(`defend: finish the attack first. You do not have ${findOf(P, P.prize).name} yet.`);
      if (P.wait()) throw E(`defend: ${P.wait()}`);
      P.side = 'busy';
      const me = x.w.hosts[ME];
      hangUp(x.w, me.ips);
      x.w.listeners.clear();
      for (const p of HOME.flatMap((d) => me.fs.walk(d))) {
        const n = me.fs.get(p);
        if (n.type === 'f') P.keep.set(p, { ...n });
      }
      me.kind = 'foe';
      me.role = 'The attacker: you, a moment ago';
      if (!x.w.hosts.soc) soc(x.w);
      m.turn?.call(m, x.w);
      P.ip = address(P);
      x.sh.frames.length = 1;
      x.sh.push(x.w.hosts.soc, 'analyst', { via: 'defend' });
      P.side = 'blue';
      x.w.emit('defend');
      x.out(
        `${c.magenta('You change sides.')} You now sit at the defense console of the same network.\n\nSomebody at ${c.yellow(P.ip)} has found your way in, and does what you did:\n\n`,
      );
      let r = await play(x, P.ip);
      if (!r.ok) {
        P.tape = await tapeOf(x.w, P.route);
        x.out(c.dim('\nPart of your route works only once, so they take a shorter one:\n\n'));
        r = await play(x, P.ip);
      }
      x.out(
        `\n${c.red(`They have ${findOf(P, P.prize).name}.`)} Close the way in, then type ${c.bold('replay')} to send them again.\n`,
      );
    },
    { builtin: 1 },
  );
  def(
    'replay',
    async (x) => {
      const P = x.w.purple;
      if (!P) throw E('replay: there is no attack to play back in this lab');
      if (P.side !== 'blue') throw E('replay: first finish your attack and change sides with: defend');
      const ip = address(P),
        name = findOf(P, P.prize).name;
      x.out(`Your attack comes again, this time from ${c.yellow(ip)}:\n\n`);
      const r = await play(x, ip);
      x.out(r.ok ? c.red(`\nIt still ends with ${name}.\n`) : c.green(`\nIt is stopped before it reaches ${name}.\n`));
    },
    { builtin: 1 },
  );
}
