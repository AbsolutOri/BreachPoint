import { soc, opsUser, opsSudo, SOC_KEY } from '../engine/kit.js';
import { rand } from '../engine/util.js';
import { Shell } from '../engine/shell.js';
import { COMMANDS } from '../engine/commands.js';
import { buildRandom, newCode, planOf } from '../missions/random.js';

/* One match: two rounds on two networks of the same size, the players swap sides in between. Everything runs here, on
   the computer of the host. Both players, the host included, only send what they type and get back what they may see.
   The attacker collects points, and whoever collected more in their own round wins. */

export const MINUTES = [10, 15, 20];
export const HEADS = [0, 60, 120]; // seconds the attacker has before the defender may type
export const POINTS = { user: 100, root: 150, outage: 5, outageMax: 150 };
const CHECK = 5000,
  MOVES = 3,
  TERMINALS = 8;
const OUTSIDE = ['198.51.100.14', '203.0.113.9', '198.51.100.63', '203.0.113.31'];

/* two networks that take about the same work */
export function pair(size, random = Math.random) {
  const cost = (code) => {
    const b = buildRandom(code, { speed: 0 });
    b.w.dispose();
    return b.stages.map((s) => s.steps.length);
  };
  const a = newCode(size, [], random),
    ca = cost(a),
    sum = (l) => l.reduce((x, y) => x + y, 0);
  let best = null;
  for (let i = 0; i < 30; i++) {
    const b = newCode(size, [planOf(a).entry], random),
      cb = cost(b),
      off = Math.abs(sum(ca) - sum(cb)) + Math.abs(ca[0] - cb[0]);
    if (!best || off < best.off) best = { off, code: b };
    if (off <= 1) break;
  }
  return [a, best.code];
}

/* a random network with somebody to defend it */
function arena(code, speed) {
  const b = buildRandom(code, { speed }),
    { w } = b,
    outside = b.range.split('.').slice(0, 3).join('.');
  const servers = b.staff.map((s) => w.hosts[s.host]),
    nets = [...new Set(servers.flatMap((h) => h.ips.map((ip) => ip.split('.').slice(0, 3).join('.'))))];
  soc(w, { ips: ['10.10.20.5'], bin: ['console', 'isolate', 'nmap', 'hashid', 'john', 'whois'] });
  for (const h of servers) {
    h.addUser('ops', opsUser.ops);
    h.fs.append('/etc/sudoers', opsSudo[0] + '\n');
    /* Against a person, a key has to be the whole key, and the one of the defender works from their machine only:
       a server holds just the public half. */
    const auth = h.sshAuth.bind(h);
    h.sshAuth = (who, how = {}, src) => {
      const listed = h.fs.read(`${h.users[who]?.home}/.ssh/authorized_keys`) || '',
        good = listed.split(/\s+/).includes(how.key) && (how.key !== SOC_KEY || src === '10.10.20.5');
      return how.key && !good ? { ok: false, reason: 'key' } : auth(who, how, src);
    };
  }
  w.routes = {
    '203.0.113': [outside],
    '198.51.100': [outside],
    [outside]: ['203.0.113', '198.51.100'],
    '10.10.20': nets,
  };
  const red = w.hosts.tayri;
  const move = () => {
    const old = red.ips[0];
    do red.nics[0].addrs[0].ip = `203.0.113.${rand(40, 250)}`;
    while (red.nics[0].addrs[0].ip === old);
    red.syncNics();
    return old;
  };
  move();
  let left = MOVES;
  w.newIp = async (x) => {
    if (!left) return (x.err('newip: no other address left in this round\n'), 1);
    left--;
    x.out('Switching to another address. Open connections will drop.\n');
    await x.sleep(4000);
    const old = move();
    for (const h of servers) for (const p of h.procs.filter((q) => q.src === old)) h.kill(p.pid);
    x.out(`eth0 is now \x1b[36m${red.ips[0]}\x1b[0m. Changes left: ${left}\n`);
    w.emit('hosts');
    return 0;
  };
  return { ...b, servers, red, outside };
}

export class Match {
  /* send(seat, message); names: [host, guest]; first: the seat that attacks first */
  constructor({ send, names, size = 3, minutes = 15, head = 60, first = rand(0, 1), codes, speed = 1, onOver }) {
    Object.assign(this, { send, names, size, head, first, speed, onOver });
    this.minutes = minutes;
    this.codes = codes || pair(size);
    this.n = 0;
    this.sides = [];
    this.ready = [false, false];
    this.held = false;
    this.playing = false;
    this.ended = false;
    for (const seat of [0, 1]) send(seat, { t: 'room', names, minutes, size, head, you: seat });
  }
  both(m) {
    this.send(0, m);
    this.send(1, m);
  }

  /* ---- a round ---- */
  start() {
    const n = this.n++;
    this.ready = [false, false];
    const r = (this.r = arena(this.codes[n], this.speed));
    const { w } = r;
    Object.assign(r, {
      n,
      attacker: n ? 1 - this.first : this.first,
      spent: 0,
      points: 0,
      outage: 0,
      last: null,
      got: new Map(),
      down: [],
      failing: {},
      terms: [new Map(), new Map()],
      edits: new Map(),
      queue: [[], []],
      edit: 0,
    });
    r.defender = 1 - r.attacker;
    r.flags = r.targets.map((t, i) => ({ ...t, points: i % 2 ? POINTS.root : POINTS.user }));
    r.expected = r.servers.map((h) =>
      Object.values(h.svc)
        .filter((s) => s.active && s.name !== 'staging')
        .map((s) => ({ name: s.name, port: s.port })),
    );
    this.playing = true;
    COMMANDS.submit.run = (x) => this.submit(x);
    for (const seat of [0, 1]) {
      const attack = seat === r.attacker;
      this.send(seat, {
        t: 'round',
        n,
        role: attack ? 'attack' : 'defend',
        size: r.plan.size,
        range: r.range,
        entry: attack ? { user: 'learner', host: 'tayri' } : { user: 'analyst', host: 'soc' },
        flags: r.flags.map((f) => ({ name: f.name, points: f.points })),
        servers: attack ? [] : r.staff,
      });
    }
    w.on((e) => {
      if (e.type === 'log') this.post(r.defender, { t: 'logs', list: [e.ev] });
      else if (e.type === 'alert') {
        const { rule, sev, ip, tip, host } = e.alert;
        this.post(r.defender, { t: 'alert', rule, sev, ip, tip, host });
      } else if (['hosts', 'fw', 'isolate', 'login', 'priv', 'svc', 'net', 'kill'].includes(e.type)) this.hostsSoon();
    });
    this.hosts();
    this.score();
    r.at = Date.now();
    r.tick = setInterval(() => this.tick(), 250);
    r.flush = setInterval(() => this.flush(), 40);
    w.every(CHECK, () => this.health());
    this.clock();
  }
  get left() {
    return Math.max(0, this.minutes * 60000 - this.r.spent);
  }
  get wait() {
    return Math.max(0, this.head * 1000 - this.r.spent);
  }
  clock() {
    this.both({ t: 'clock', left: Math.round(this.left), head: Math.round(this.wait), held: this.held });
  }
  tick() {
    const r = this.r,
      now = Date.now(),
      was = Math.floor(r.spent / 1000);
    if (!this.held) r.spent += now - r.at;
    r.at = now;
    if (Math.floor(r.spent / 1000) !== was) this.clock();
    if (!this.left) this.finish('time');
  }
  /* somebody's connection is gone: the lab stands still */
  hold(on) {
    this.held = on;
    if (!on && !this.playing && !this.ended && this.ready.every(Boolean)) return this.start();
    if (!this.playing) return;
    this.r.w.paused = on;
    this.clock();
  }

  /* ---- messages wait a moment, so that a busy command does not send a thousand ---- */
  post(seat, m) {
    const q = this.r.queue[seat],
      last = q.at(-1);
    if (last && m.t === last.t && m.t === 'out' && m.term === last.term && last.s.length < 100000) last.s += m.s;
    else if (last && m.t === last.t && m.t === 'logs' && last.list.length < 500) last.list.push(...m.list);
    else q.push(m);
    if (['done', 'ask', 'tabs'].includes(m.t) && !this.r.now) this.r.now = setTimeout(() => this.flush());
  }
  flush() {
    this.r.now = null;
    for (const seat of [0, 1]) for (const m of this.r.queue[seat].splice(0)) this.send(seat, m);
  }

  /* ---- what each side sees of the network ---- */
  hostsSoon() {
    const r = this.r;
    if (r.due) return;
    r.due = true;
    setTimeout(() => {
      r.due = false;
      if (this.playing && this.r === r) this.hosts();
    }, 80);
  }
  hosts() {
    const r = this.r,
      { w } = r;
    for (const seat of [0, 1]) {
      const attack = seat === r.attacker,
        you = attack ? r.red : w.hosts.soc,
        seen = [you, ...r.servers.filter((h) => !attack || !w.unseen.has(h.name))],
        names = seen.map((h) => h.name);
      this.post(seat, {
        t: 'hosts',
        list: seen.map((h) => ({
          name: h.name,
          role: h.role,
          kind: h.kind,
          ips: attack && h !== you ? h.ips.slice(0, 1) : h.ips,
          down: !!h.down,
          isolated: !!h.isolated,
          near: h === you || you.ips.some((ip) => w.routable(ip, h.ips[0])),
          owned: attack && this.sits(h),
        })),
        cables: w.cables.filter((c) => c.every((x) => names.includes(x))),
      });
    }
  }
  sits(h) {
    for (const t of this.r.terms[this.r.attacker].values()) if (t.sh.frames.some((f) => f.h === h)) return true;
    return false;
  }

  /* ---- is everybody able to work? An outage is worth points to the attacker. ---- */
  async health() {
    const r = this.r,
      { w } = r,
      bad = [];
    for (const [i, h] of r.servers.entries()) {
      const from = i ? r.servers[i - 1].ips.find((ip) => w.routable(ip, h.ips[0])) : null;
      for (const s of r.expected[i]) {
        const open = (src) => w.reach(src, h.ips[0], s.port).state === 'open';
        let ok = i ? open(from) : OUTSIDE.slice(0, 2).every(open);
        if (ok && !i && s.name === 'nginx') {
          const a = await w.http(OUTSIDE[rand(0, 3)], { url: `http://${h.ips[0]}:${s.port}/` });
          ok = a.status > 0 && a.status < 500;
        }
        if (!ok) bad.push(`${h.name}: ${s.name === 'nginx' ? 'the website' : s.name} cannot be reached`);
      }
      const { user } = r.staff[i],
        u = h.users[user],
        path = `/home/${user}/user.txt`;
      if (!u || u.locked) bad.push(`${h.name}: ${user} cannot log in`);
      else if (h.fs.get(path) && !h.fs.can(u, path, 'r')) bad.push(`${h.name}: ${user} cannot read their own file`);
    }
    if (!this.playing || this.r !== r) return;
    /* a flag that is gone counts as taken: deleting the data is no defense */
    r.flags.forEach((f, i) => {
      const h = w.hosts[f.host],
        path = i % 2 ? '/root/root.txt' : `/home/${r.staff[i >> 1].user}/user.txt`;
      if (!r.got.has(i) && !h.fs.read(path).includes(f.flag)) this.take(i, 'lost');
    });
    const now = {};
    for (const b of bad) now[b] = (r.failing[b] || 0) + 1;
    r.failing = now;
    r.down = bad.filter((b) => now[b] > 1); // a restart is not an outage
    r.outage = Math.min(POINTS.outageMax, r.outage + r.down.length * POINTS.outage);
    this.score();
    if (r.got.size === r.flags.length) this.finish('flags');
  }
  score() {
    const r = this.r;
    r.points = r.outage + [...r.got.keys()].reduce((a, i) => a + r.flags[i].points, 0);
    const flags = [...r.got].map(([i, g]) => ({ i, ...g })),
      state = JSON.stringify([r.points, r.down, flags]);
    if (state === r.told) return;
    r.told = state;
    for (const seat of [0, 1]) this.post(seat, { t: 'score', points: r.points, outage: r.outage, down: r.down, flags });
  }
  take(i, how) {
    const r = this.r;
    r.got.set(i, { how, at: Math.round(r.spent) });
    r.last = Math.round(r.spent);
  }
  submit(x) {
    const v = (x.args[0] || '').trim(),
      r = this.r;
    if (!v) return (x.err('usage: submit FLAG{...}\n'), 1);
    if (!this.playing || x.sh.seat !== r.attacker) return (x.err('submit: only the attacker hands in flags\n'), 1);
    const i = r.flags.findIndex((f) => f.flag === v);
    if (i < 0) return (x.out('\x1b[31mThat is not a flag of this network.\x1b[0m\n'), 1);
    if (r.got.has(i)) return (x.out('You already have that one.\n'), 0);
    this.take(i, 'taken');
    x.out(`\x1b[32mCorrect! ${r.flags[i].points} points.\x1b[0m\n`);
    this.score();
    if (r.got.size === r.flags.length) setTimeout(() => this.r === r && this.finish('flags'), 50);
    return 0;
  }

  /* ---- what a player sends, already checked by forLab() ---- */
  receive(seat, m) {
    if (this.ended) return;
    if (m.t === 'quit') return this.end('quit', seat);
    if (m.t === 'ready') {
      if (this.playing || this.n > 1) return;
      this.ready[seat] = true;
      if (this.ready.every(Boolean) && !this.held) this.start();
      else this.both({ t: 'waiting', ready: this.ready });
      return;
    }
    if (!this.playing) return;
    const r = this.r;
    if (m.t === 'giveup') {
      if (seat === r.attacker) this.finish('giveup');
      return;
    }
    if (m.t === 'save') return this.save(seat, m);
    if (m.t === 'open') return this.open(seat, m.term);
    const t = r.terms[seat].get(m.term);
    if (!t) return;
    if (m.t === 'close') this.shut(seat, t);
    else if (m.t === 'line') this.line(seat, t, m.line);
    else if (m.t === 'stop') {
      t.ask?.res(null);
      t.abort?.abort();
    } else if (m.t === 'reply') {
      if (t.ask?.q === m.q) t.ask.res(m.v);
    } else if (m.t === 'tab') {
      const { word, opts } = t.abort ? { word: '', opts: [] } : t.sh.complete(m.line);
      this.post(seat, { t: 'tabs', term: t.id, q: m.q, word, opts: opts.slice(0, 400) });
    }
  }
  open(seat, id) {
    const r = this.r,
      attack = seat === r.attacker;
    if (r.terms[seat].has(id) || r.terms[seat].size >= TERMINALS) return;
    const sh = new Shell(r.w, attack ? r.red : r.w.hosts.soc, attack ? 'learner' : 'analyst');
    sh.seat = seat;
    r.terms[seat].set(id, { id, sh, abort: null, ask: null, q: 0 });
  }
  shut(seat, t) {
    this.r.terms[seat].delete(t.id);
    t.ask?.res(null);
    t.abort?.abort();
    for (const f of t.sh.frames.splice(1))
      if (f.pid) for (const k of ['procs', 'conns', 'sessions']) f.h[k] = f.h[k].filter((q) => q.pid !== f.pid);
    this.hostsSoon();
  }
  async line(seat, t, line) {
    const r = this.r,
      say = (m) => this.playing && this.r === r && r.terms[seat].has(t.id) && this.post(seat, { ...m, term: t.id }),
      done = () => say({ t: 'done', ps1: t.sh.ps1, depth: t.sh.frames.length });
    const no = this.held
      ? 'The match is on hold until the other player is back.'
      : seat === r.defender && this.wait
        ? `Your shift starts in ${Math.ceil(this.wait / 1000)} seconds. Look around until then: map, logs, alerts.`
        : '';
    if (t.abort) return;
    if (no) {
      say({ t: 'out', s: `\x1b[33m${no}\x1b[0m\n` });
      return done();
    }
    t.abort = new AbortController();
    if (line.trim()) t.sh.hist.push(line);
    const io = {
      signal: t.abort.signal,
      out: (s) => {
        s = String(s);
        for (let i = 0; i < s.length; i += 100000) say({ t: 'out', s: s.slice(i, i + 100000) });
      },
      clear: () => say({ t: 'clear' }),
      prompt: (text, hidden) =>
        new Promise((res) => {
          t.ask = {
            q: ++t.q,
            res: (v) => {
              t.ask = null;
              res(v);
            },
          };
          say({ t: 'ask', q: t.q, text, hidden: !!hidden });
        }),
      edit: ({ host, path, user, fs }) => {
        const text = fs.read(path) || '';
        if (text.length > 200000) return io.out('This file is too large for the editor.\n');
        r.edits.set(++r.edit, { seat, t, host, path, user, fs });
        say({ t: 'edit', edit: r.edit, host: host.name, path, user: user.name, text, ok: fs.canCreate(user, path) });
      },
    };
    try {
      await t.sh.exec(line, io);
    } catch (e) {
      io.out(`\x1b[31m${e.message}\x1b[0m\n`);
    }
    t.abort = null;
    done();
    if (this.playing && this.r === r) this.hostsSoon();
  }
  save(seat, { edit, text }) {
    const e = this.r.edits.get(edit);
    if (!e || e.seat !== seat) return;
    /* whoever lost the connection to a machine cannot save on it any more */
    const on = e.t.sh.frames.findLast((f) => f.h === e.host),
      alive = on && (!on.pid || (e.host.procs.some((p) => p.pid === on.pid) && !e.host.isolated)),
      ok = !this.held && !!alive && e.fs.canCreate(e.user, e.path);
    if (ok) {
      e.fs.put(e.path, text, e.fs.get(e.path) ? {} : { owner: e.user.name });
      this.r.w.emit('fs', { host: e.host.name, path: e.path });
    }
    this.post(seat, { t: 'saved', path: e.path, ok });
  }

  /* ---- the end of a round, and of the match ---- */
  close() {
    const r = this.r;
    if (!this.playing) return;
    this.flush();
    this.playing = false;
    clearInterval(r.tick);
    clearInterval(r.flush);
    for (const l of r.terms)
      for (const t of l.values()) {
        t.ask?.res(null);
        t.abort?.abort();
      }
    r.w.dispose();
  }
  finish(why) {
    if (!this.playing) return;
    const r = this.r;
    this.score();
    this.close();
    this.sides.push({
      attacker: r.attacker,
      points: r.points,
      outage: r.outage,
      last: r.last,
      flags: r.flags.map((f, i) => ({ name: f.name, points: f.points, ...(r.got.get(i) || { how: null, at: null }) })),
      spots: r.stages.map((s) => ({ title: s.title, say: s.say })),
    });
    const last = this.sides.length === 2;
    this.both({ t: 'over', n: r.n, why, sides: this.sides, winner: last ? winnerOf(this.sides) : null, last });
    if (last) {
      this.ended = true;
      this.onOver?.();
    }
  }
  end(why, who) {
    if (this.ended) return;
    this.close();
    this.ended = true;
    this.both({ t: 'end', why, who });
    this.onOver?.();
  }
}

/* more points, then the earlier last flag. null is a draw. */
export function winnerOf([a, b]) {
  if (a.points !== b.points) return a.points > b.points ? a.attacker : b.attacker;
  const t = (s) => s.last ?? Infinity;
  return t(a) === t(b) ? null : t(a) < t(b) ? a.attacker : b.attacker;
}
