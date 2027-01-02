/* Multiplayer without screens: two copies talk over a real connection on this computer, play both rounds, lose the
   connection, and meet strangers.
   node test/duel.mjs */
import assert from 'node:assert/strict';
import net from 'node:net';
import { createRequire } from 'node:module';
import './sql.mjs';
const { createNet, addresses, PORTS } = createRequire(import.meta.url)('../src/net.cjs');
const { makeCode, readCode } = await import('../src/duel/code.js');
const { forLab, forPlayer, Link } = await import('../src/duel/protocol.js');
const { Host, Guest } = await import('../src/duel/room.js');
const { Match, pair, winnerOf } = await import('../src/duel/match.js');
const { View, FarShell } = await import('../src/duel/view.js');
const { buildRandom, newCode, planOf, TRICKS } = await import('../src/missions/random.js');
const { Rng } = await import('../src/progress/rng.js');
const { strip } = await import('../src/engine/util.js');

const nap = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(ok, what, ms = 8000) {
  for (const from = Date.now(); !ok(); await nap(10))
    if (Date.now() - from > ms) assert.fail('waited too long for: ' + what);
}
const own = () => [{ name: 'lo', address: '127.0.0.1' }];
/* the desktop half of one copy */
function desk(version = '1.0.0') {
  const d = { listeners: [] };
  d.raw = createNet((e) => setTimeout(() => d.listeners.at(-1)?.(e)), { own, timeout: 1000 });
  d.net = { ...d.raw, version: async () => version, on: (fn) => d.listeners.push(fn) };
  return d;
}
const names = ['Ada', 'Lin'];

/* ---- codes ---- */
for (const c of [
  { address: '192.168.1.23', port: 0, secret: 5 },
  { address: '255.255.255.255', port: 7, secret: (1 << 20) - 1 },
  { address: '10.0.0.1', port: 3, secret: 777777 },
]) {
  const s = makeCode(c);
  assert.match(s, /^\w{4}-\w{4}-\w{4}$/);
  assert.deepEqual(readCode(s), c);
  assert.deepEqual(readCode(` ${s.toLowerCase().replaceAll('-', ' ')} `), c);
}
{
  const s = makeCode({ address: '192.168.1.23', port: 1, secret: 4242 });
  let missed = 0;
  for (let i = 0; i < s.length; i++)
    if (s[i] !== '-') for (const x of 'A7Z3') if (x !== s[i] && readCode(s.slice(0, i) + x + s.slice(i + 1))) missed++;
  assert.ok(missed < 6, `typing mistakes that slip through: ${missed}`);
  for (const no of ['', 'hello', 'K7QF-3', s + 'A', null]) assert.equal(readCode(no), null);
}
assert.deepEqual(
  addresses({
    'vEthernet (WSL)': [{ family: 'IPv4', internal: false, address: '172.20.0.1' }],
    lo: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }],
    'Wi-Fi': [
      { family: 'IPv6', internal: false, address: 'fe80::1' },
      { family: 'IPv4', internal: false, address: '192.168.1.5' },
    ],
  }).map((a) => a.address),
  ['192.168.1.5', '172.20.0.1'],
);

/* ---- what arrives is not trusted ---- */
for (const no of [
  null,
  'x',
  [],
  {},
  { t: 'constructor' },
  { t: '__proto__' },
  { t: 'line' },
  { t: 'line', term: '1', line: 'id' },
  { t: 'line', term: 1, line: { toString: 1 } },
  { t: 'save', edit: 1, text: 'x'.repeat(200001) },
  { t: 'round' },
])
  assert.equal(forLab(no), null, JSON.stringify(no)?.slice(0, 60));
assert.equal(forLab({ t: 'line', term: 1, line: 'x'.repeat(9999), more: 1 }).line.length, 4000);
assert.equal(forLab({ t: 'line', term: 1, line: 'x', more: 1 }).more, undefined);
assert.equal(forPlayer({ t: 'alert', rule: {}, sev: 'high' }), null);
assert.equal(forPlayer({ t: 'alert', rule: 'x', sev: '"><img>' }), null);

/* a stream with a cut in the middle arrives once and in order */
{
  const got = [],
    b = new Link((m) => got.push(m)),
    a = new Link(() => {});
  a.attach((s) => b.receive(s));
  a.send(1);
  a.send(2);
  a.attach(() => {}); // these get lost
  a.send(3);
  a.send(4);
  a.attach((s) => b.receive(s), b.got);
  a.send(5);
  b.receive('{"n":3,"m":"again"}');
  b.receive('not json');
  assert.deepEqual(got, [1, 2, 3, 4, 5]);
}

/* ---- two networks worth the same ---- */
for (let i = 0; i < 6; i++) {
  const steps = pair(2 + (i % 3)).map((c) => {
    const b = buildRandom(c, { speed: 0 });
    b.w.dispose();
    return b.stages.flatMap((s) => s.steps).length;
  });
  assert.ok(Math.abs(steps[0] - steps[1]) <= 4, 'unequal networks: ' + steps);
}
const side = (attacker, points, last) => ({ attacker, points, last });
assert.equal(winnerOf([side(0, 100, 5), side(1, 250, 9)]), 1);
assert.equal(winnerOf([side(1, 100, 5), side(0, 100, 9)]), 1);
assert.equal(winnerOf([side(0, 100, 5), side(1, 0, null)]), 0);
assert.equal(winnerOf([side(0, 0, null), side(1, 0, null)]), null);

/* ---- a player, seen from their own copy ---- */
class Player {
  constructor(send) {
    this.send = send;
    this.log = [];
  }
  receive(m) {
    this.log.push(m);
    if (m.t === 'round') {
      this.view?.dispose();
      this.round = m;
      this.view = new View(m, this.send);
      this.over = null;
    } else if (m.t === 'score') this.score = m;
    else if (m.t === 'clock') this.clock = m;
    else if (m.t === 'over') {
      this.over = m;
      this.view.dispose();
    } else if (m.t === 'end') this.ended = m;
    else if (m.t !== 'room' && m.t !== 'waiting') this.view.receive(m);
  }
  terminal() {
    const sh = new FarShell(this.view, this.round.entry);
    const run = async (line, answers = [], stop) => {
      const left = [...answers];
      let out = '';
      const signal = stop || new AbortController().signal;
      await sh.exec(line, {
        signal,
        out: (s) => (out += strip(s)),
        clear() {},
        prompt: async () => left.shift() ?? null,
        edit: (ctx) => (this.editing = ctx),
      });
      return out;
    };
    run.sh = sh;
    return run;
  }
}
/* takes every flag of the network the way its own notes say. returns how many it got */
async function raid(player, code, { flags = 99 } = {}) {
  const net = buildRandom(code, { speed: 0 });
  net.w.dispose();
  const main = player.terminal();
  let cookie = '',
    n = 0;
  for (const s of net.stages.slice(0, flags)) {
    const other = player.terminal();
    for (const step of s.steps) {
      let out = '';
      for (let i = 0; i < 200; i++) {
        out = await (step.desk ? other : main)(step.c.replace('COOKIE', cookie), step.a);
        if (!step.again || step.see.test(out)) break;
        await nap(10);
      }
      cookie = out.match(/session=([a-f0-9]{32})/)?.[1] || cookie;
      if (out.includes(s.flag) && /^cat .*(user|root)\.txt/.test(step.c)) {
        assert.match(await main(`submit ${s.flag}`), /Correct/);
        n++;
      }
    }
    other.sh.close();
  }
  return n;
}

/* ---- a room ---- */
async function room({ versions = ['1.0.0', '1.0.0'], patience = 3000, silent = 3000 } = {}) {
  const a = desk(versions[0]),
    b = desk(versions[1]),
    seen = { host: [], guest: [] },
    o = { a, b, seen };
  const note = (who, extra = {}) =>
    Object.fromEntries(
      ['joined', 'lost', 'back', 'gone'].map((k) => [
        k,
        (...x) => {
          seen[who].push(k);
          extra[k]?.(...x);
        },
      ]),
    );
  o.host = new Host(a.net, {
    name: names[0],
    patience,
    silent,
    on: {
      ...note('host', {
        lost: () => o.match?.hold(true),
        back: () => o.match?.hold(false),
        gone: () => o.match?.end('lost', 1),
      }),
      message: (m) => o.match?.receive(1, m),
    },
  });
  a.net.on((e) => o.host.event(e));
  o.code = (await o.host.open('127.0.0.1')).code;
  o.newGuest = (d = b) => {
    const g = new Guest(d.net, {
      name: names[1],
      patience,
      silent,
      on: { ...note('guest'), message: (m) => o.players[1].receive(m) },
    });
    d.net.on((e) => g.event(e));
    return g;
  };
  o.guest = o.newGuest();
  const local = (m) => o.match?.receive(0, forLab(JSON.parse(JSON.stringify(m))));
  o.players = [new Player(local), new Player((m) => o.guest.send(m))];
  o.play = (opt) => {
    o.match = new Match({
      names,
      size: 2,
      head: 0,
      speed: 0.0005,
      ...opt,
      send: (seat, m) => {
        const copy = JSON.parse(JSON.stringify(m));
        assert.ok(forPlayer(copy), 'a message with the wrong shape: ' + m.t);
        seat ? o.host.send(m) : o.players[0].receive(forPlayer(copy));
      },
    });
  };
  o.shut = () => {
    o.guest.close();
    o.host.close();
  };
  return o;
}

/* both rounds to the end, the guest attacks first */
{
  const r = await room();
  assert.ok(r.code);
  const j = await r.guest.join(r.code);
  assert.deepEqual(j, { name: 'Ada' });
  const codes = pair(2);
  r.play({ first: 1, codes });
  r.players[0].send({ t: 'ready' });
  assert.ok(!r.match.playing);
  r.guest.send({ t: 'ready' });
  const [ada, lin] = r.players;
  await until(() => lin.round && ada.round && lin.score && lin.view.hosts.tayri, 'the first round');
  assert.equal(lin.round.role, 'attack');
  assert.equal(ada.round.role, 'defend');
  assert.ok(!JSON.stringify(lin.log).includes('FLAG{'), 'the flags must not travel');
  assert.ok(!lin.view.hosts.soc && Object.keys(lin.view.hosts).length === 2, 'the attacker sees what can be reached');
  assert.equal(Object.keys(ada.view.hosts).length, 3);

  /* completion and a question with an answer travel too */
  const t = lin.terminal();
  assert.ok((await t.sh.complete('nma')).opts.includes('nmap '));
  const far = new AbortController(),
    long = t('ping ' + lin.round.range.replace('0/24', '1'), [], far.signal);
  setTimeout(() => far.abort(), 50);
  await long;
  t.sh.close();

  /* the defender cannot hand in flags, and the attacker cannot borrow the defender's key */
  const d = ada.terminal(),
    [web] = ada.round.servers;
  assert.match(await d('submit FLAG{x}'), /only the attacker|not found/);
  assert.match(await d('ssh ops@web01'), /web01|Linux|Last|^$/i);
  assert.match(await d('hostname; whoami'), /web01\s+ops/);
  assert.match(await d(`sudo cat /home/${web.user}/user.txt`), /FLAG/);
  await d('exit');
  await until(() => ada.view.events.length, 'logs for the defender');
  assert.equal(lin.view.events.length, 0);

  const n = await raid(lin, codes[0]);
  assert.equal(n, 4);
  await until(() => lin.over && ada.over, 'the end of round one');
  assert.equal(lin.over.why, 'flags');
  assert.equal(lin.over.sides[0].points >= 500, true);
  assert.equal(lin.over.winner, null);

  /* round two: sides are swapped, the host gives up with two flags */
  ada.send({ t: 'ready' });
  r.guest.send({ t: 'ready' });
  await until(() => ada.round.n === 1 && lin.round.n === 1 && ada.view.hosts.tayri, 'round two');
  assert.equal(ada.round.role, 'attack');
  assert.equal(await raid(ada, codes[1], { flags: 2 }), 2);
  await until(() => lin.score.flags.length === 2, 'the defender hears about it');
  lin.send({ t: 'giveup' }); // only the attacker may
  await nap(50);
  assert.ok(r.match.playing);
  ada.send({ t: 'giveup' });
  await until(() => lin.over?.last && ada.over?.last, 'the result');
  assert.equal(lin.over.winner, 1);
  assert.equal(lin.over.sides[1].spots.length, 4);
  r.shut();
}

/* every trick of the random networks still works with a defender around, and nothing counts as an outage by itself */
{
  const want = new Set(Object.entries(TRICKS).flatMap(([kind, l]) => l.map((t) => `${kind} ${t}`))),
    r = new Rng('matches'),
    codes = [];
  while (want.size) {
    const code = newCode(4, [], () => r.next()),
      p = planOf(code),
      mine = [`entry ${p.entry}`, ...p.moves.map((t) => `moves ${t}`), ...p.roots.map((t) => `roots ${t}`)];
    if (mine.filter((t) => want.delete(t)).length) codes.push(code);
  }
  /* one after the other: handing in a flag always means the match that started last */
  for (const code of codes) {
    const players = [0, 1].map((seat) => new Player((m) => match.receive(seat, m)));
    const match = new Match({
      names,
      head: 0,
      first: 0,
      speed: 0.0005,
      codes: [code, code],
      send: (seat, m) => players[seat].receive(structuredClone(m)),
    });
    match.start();
    await until(() => players[0].view.hosts.tayri, 'the round');
    assert.equal(await raid(players[0], code), 8, code);
    await until(() => players[0].over, 'the end of ' + code);
    assert.equal(players[0].over.sides[0].outage, 0, `${code} has an outage nobody caused`);
    match.end('quit', 0);
  }
}

/* the defender at work: fixes hold, outages cost, the console gets you back in */
{
  const r = await room();
  await r.guest.join(r.code);
  r.play({ first: 0, codes: ['6NGG-3', 'X35C-4'] });
  r.match.start();
  const [red, blue] = r.players;
  await until(() => blue.view?.hosts.soc && red.view?.hosts.tayri, 'the round');
  const d = blue.terminal(),
    a = red.terminal(),
    web = blue.round.servers[0],
    w = r.match.r.w;
  /* an editor on the other computer */
  await d('ssh ops@web01');
  await d('sudo nano /etc/motd');
  await until(() => blue.editing, 'the editor');
  blue.editing.fs.put('/etc/motd', 'hands off');
  await until(() => blue.log.some((m) => m.t === 'saved' && m.ok), 'the save');
  assert.equal(w.hosts.web01.fs.read('/etc/motd'), 'hands off');
  /* the tips in the match window do what they say */
  await d('ssh ops@web01');
  assert.match(await d('sudo find / -perm -4000'), /bin\/sudo/);
  assert.match(await d('sudo ls -laR /home /var/backups /opt'), /user\.txt/);
  w.hosts.web01.fs.get('/usr/bin/find').mode = 0o4755;
  await d('sudo chmod u-s /usr/bin/find');
  assert.equal(w.hosts.web01.fs.get('/usr/bin/find').mode & 0o4000, 0);
  w.hosts.web01.users[web.user].pass = 'leaked';
  const thief = red.terminal(),
    come = () => thief(`ssh ${web.user}@${web.ip}`, ['leaked']);
  await come();
  assert.match(await thief('whoami'), new RegExp(web.user));
  const pid = (await d('ps aux')).match(new RegExp(`${web.user}\\s+(\\d+).*sshd: ${web.user}@`))?.[1];
  assert.ok(pid, 'their session is in ps aux');
  await d(`sudo kill ${pid}`);
  assert.match(await thief('whoami'), /closed by remote host/);
  await d(`sudo ufw deny from ${w.hosts.tayri.ips[0]}`);
  await d('sudo ufw default allow; sudo ufw enable', ['y']);
  assert.doesNotMatch(await come(), /Linux web01/);
  await nap(100);
  assert.deepEqual(blue.score.down, [], 'a blocked attacker is not an outage');
  await thief('newip');
  assert.match(await come(), /Linux web01/);
  await thief('exit');
  await d(`sudo passwd ${web.user}`, ['New-pass-77', 'New-pass-77']);
  assert.doesNotMatch(await come(), /Linux web01/);
  /* the key of the defender, read off a server, is no way in for the attacker */
  await thief(
    "printf '-----BEGIN OPENSSH PRIVATE KEY-----\\nKEY-soc\\n-----END OPENSSH PRIVATE KEY-----\\n' > k; chmod 600 k",
  );
  assert.doesNotMatch(await thief(`ssh -i k ops@${web.ip}`), /Linux web01/);
  await thief('sed -i s/KEY-soc/KEY-s/ k');
  assert.match(await thief('cat k'), /KEY-s\n/);
  assert.doesNotMatch(await thief(`ssh -i k ops@${web.ip}`), /Linux web01/, 'half a key');
  await d('exit');
  /* locking everybody out of the website is an outage */
  await d('exit');
  await d('console web01');
  await d('ufw default deny incoming');
  await d('ufw --force enable');
  await until(() => blue.score?.down.length, 'the outage');
  assert.ok(blue.score.down.some((x) => x.includes('website')));
  await until(() => blue.score.outage === 150, 'the limit of an outage');
  await nap(100);
  assert.equal(blue.score.outage, 150);
  assert.equal(blue.score.points, 150);
  await d('ufw disable');
  await until(() => !blue.score.down.length, 'the repair');
  /* the attacker moves house three times at most, and open connections drop */
  const was = w.hosts.tayri.ips[0];
  assert.match(await a('newip'), /eth0 is now/);
  assert.notEqual(w.hosts.tayri.ips[0], was);
  await a('newip');
  assert.match(await a('newip'), /no other address/);
  /* deleting the data is no defense */
  await d(`rm /home/${web.user}/user.txt`);
  await until(() => blue.score.flags.some((f) => f.how === 'lost'), 'the lost flag');
  assert.equal(blue.score.points, 250);
  /* a locked account is an outage, a new password is not */
  await d(`usermod -L ${web.user}`);
  await until(() => blue.score.down.some((x) => x.includes('cannot log in')), 'the locked account');

  /* the connection drops: the lab stands still, and goes on where it was */
  const wire = r.guest.id;
  const left = r.match.left;
  r.b.raw.close(wire);
  await until(() => r.seen.host.includes('lost') && r.seen.guest.includes('lost'), 'both notice');
  await until(() => r.seen.host.includes('back') && r.seen.guest.includes('back'), 'the way back');
  assert.ok(!r.match.held && left - r.match.left < 3000);
  assert.match(await d('hostname'), /web01/, 'the same terminal still works');

  /* and if nobody comes back, the match ends */
  r.guest.over = true;
  r.b.raw.stop();
  await until(() => red.ended, 'the end without an opponent', 9000);
  assert.deepEqual([red.ended.why, red.ended.who], ['lost', 1]);
  r.shut();
}

/* a head start, the clock, and leaving */
{
  const r = await room();
  await r.guest.join(r.code);
  r.play({ first: 0, head: 60, codes: ['6NGG-3', 'X35C-4'] });
  r.match.minutes = 0.02;
  r.match.start();
  await until(() => r.players[1].view?.hosts.soc, 'the round');
  assert.match(await r.players[1].terminal()('id'), /shift starts/);
  await until(() => r.players[1].over, 'the clock');
  assert.equal(r.players[1].over.why, 'time');
  r.guest.send({ t: 'quit' });
  await until(() => r.players[0].ended, 'the goodbye');
  assert.equal(r.players[0].ended.who, 1);
  r.shut();
}

/* ---- who does not get in ---- */
{
  const r = await room();
  const good = readCode(r.code),
    wrong = makeCode({ ...good, secret: good.secret ^ 1 });
  assert.equal((await r.guest.join('ABCD')).error, 'typo');
  assert.equal((await r.guest.join(wrong)).error, 'code');
  assert.equal((await r.newGuest().join(r.code)).name, 'Ada');
  const third = desk();
  assert.equal((await r.newGuest(third).join(r.code)).error, 'full');
  /* rubbish on the port does nothing */
  const s = net.connect(PORTS[good.port], '127.0.0.1');
  s.on('error', () => {});
  s.write('GET / HTTP/1.1\r\n\r\n{"version":"1.0.0","nonce":{},"proof":[]}\n');
  await new Promise((done) => s.on('close', done).resume());
  third.raw.stop();
  r.host.close();
  await nap(400);
  const late = desk();
  assert.equal((await r.newGuest(late).join(r.code)).error, 'closed', 'nothing listens after the room is closed');
  r.b.raw.stop();
}
{
  const r = await room({ versions: ['1.0.0', '1.1.0'] }),
    j = await r.guest.join(r.code);
  assert.deepEqual([j.error, j.version], ['version', '1.0.0']);
  r.shut();
}
{
  /* guessing codes ends after five tries, also for the right one */
  const r = await room(),
    good = readCode(r.code);
  for (let i = 1; i <= 5; i++)
    assert.equal((await r.newGuest().join(makeCode({ ...good, secret: good.secret ^ i }))).error, 'code');
  assert.equal((await r.newGuest().join(r.code)).error, 'tries');
  r.shut();
}
{
  const d = desk();
  assert.equal((await d.raw.host('8.8.8.8')).error, 'address');
  assert.equal((await d.raw.join('127.0.0.1', 99)).error, 'address');
  assert.equal((await d.raw.join('example.org', 0)).error, 'address');
}
console.log('multiplayer: two rounds, a lost connection, outages, and everybody who should stay out');
process.exit(0);
