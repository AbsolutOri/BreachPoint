/* Phishing missions done wrong or in another way, and the mail checks behind them.
   node test/phishing.mjs */
import './sql.mjs';
const { byId } = await import('../src/missions/missions.js');
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { spf, dmarcPolicy, readMail, compose, decide, takes } = await import('../src/engine/mail.js');

let n = 0,
  bad = 0;
const check = (ok, what) => {
  n++;
  if (ok) return;
  bad++;
  console.log('FAILED', what);
};
const open = (id) => {
  const w = newWorld({ speed: 0.001 }),
    m = byId(id),
    { entry } = m.build(w),
    sh = new Shell(w, w.hosts[entry.host], entry.user, {});
  let answers = [];
  const io = { prompt: async () => answers.shift() ?? null, clear() {}, edit() {} };
  const run = async (line, ...a) => {
    let out = '';
    answers = a;
    await sh.exec(line, { ...io, out: (s) => (out += s) });
    return out;
  };
  return { w, m, run, rows: () => m.audit(w).map((r) => r[0]), pass: () => m.audit(w).every((r) => r[0]) };
};

/* SPF and DMARC */
{
  const w = newWorld();
  const is = (record, ip, want) => {
    w.zone = {
      'a.example': [
        ['MX', '10 mx.a.example'],
        ['TXT', record],
      ],
      'mx.a.example': [['A', '198.51.100.5']],
      'b.example': [['TXT', 'v=spf1 ip4:192.0.2.0/24 -all']],
      'loop.example': [['TXT', 'v=spf1 include:loop.example -all']],
    };
    const got = spf(w, 'a.example', ip);
    check(got === want, `SPF "${record}" for ${ip} is ${got}, not ${want}`);
  };
  is('v=spf1 mx -all', '198.51.100.5', 'pass');
  is('v=spf1 mx -all', '198.51.100.6', 'fail');
  is('v=spf1 ip4:198.51.100.0/28 ~all', '198.51.100.200', 'softfail');
  is('v=spf1 include:b.example -all', '192.0.2.77', 'pass');
  is('v=spf1 include:b.example -all', '203.0.113.1', 'fail');
  is('v=spf1 -all include:b.example', '192.0.2.77', 'fail');
  is('v=spf1 +all', '203.0.113.1', 'pass');
  is('v=spf1 mx', '203.0.113.1', 'neutral');
  is('v=spf1 include:loop.example -all', '203.0.113.1', 'fail');
  is('v=spf1 nonsense!', '203.0.113.1', 'permerror');
  is('something else', '203.0.113.1', 'none');
  w.zone = { '_dmarc.a.example': [['TXT', 'v=DMARC1; p=reject; sp=none']] };
  check(dmarcPolicy(w, 'a.example') === 'reject' && dmarcPolicy(w, 'b.example') === 'none', 'DMARC policies');
  w.dispose();
}
/* a message survives being written and read */
{
  const v = readMail(
    compose({
      from: 'Ada & Co <ada@a.example>',
      to: 'x',
      subject: 'Hi',
      t: 0,
      text: 'One <two> "three"\n\nSee [this & that](https://a.example/?a=1&b=2), it\'s here.',
    }),
  );
  check(v.name === 'Ada & Co' && v.address === 'ada@a.example', 'name and address');
  check(v.body[0][0].text === 'One <two> "three"', 'text with special characters');
  check(v.body[1][1].text === 'this & that' && v.body[1][1].href === 'https://a.example/?a=1&b=2', 'links');
  check(v.body[1][2].text === ", it's here.", 'text after a link');
}
/* sorting: marking everything the same way is never enough */
for (const verdict of ['report', 'keep']) {
  const g = open('ph-inbox');
  await g.run(`${verdict} 1 2 3 4 5 6 7 8 9`);
  check(!g.pass(), `${verdict} everything does not pass`);
  check(/still open/.test(await g.run('labcheck')), 'labcheck gives no flag');
  g.w.inbox.list.forEach((m) => decide(g.w, m.n, m.fake ? 'report' : 'keep'));
  check(g.pass(), 'changing the decisions repairs it');
  check(/no message 99/.test(await g.run('report 99')), 'an unknown number is refused');
  g.w.dispose();
}
/* blocking */
{
  const g = open('ph-trace'),
    file = '/etc/postfix/client_access.cidr';
  await g.run('ssh ops@mx1');
  await g.run(`echo "${g.m._ip} REJECT" | sudo tee -a ${file}`);
  check(!g.pass(), 'a rule does nothing before postfix has read it');
  await g.run('sudo systemctl restart postfix');
  check(g.pass(), 'it works after a restart as well');
  await g.run(`echo "0.0.0.0/0 REJECT" | sudo tee -a ${file}`);
  await g.run('sudo systemctl reload postfix');
  check(!g.pass(), 'blocking the whole world does not pass');
  await g.run(`echo "${g.m._ip} REJECT" | sudo tee ${file}`);
  await g.run('sudo systemctl reload postfix');
  check(!g.pass(), 'losing the old rule does not pass');
  g.w.dispose();
}
{
  const g = open('ph-trace');
  await g.run('ssh ops@mx1');
  await g.run('sudo systemctl stop postfix');
  check(!g.pass(), 'a mail server that is switched off does not pass');
  g.w.dispose();
}
/* payments */
{
  const g = open('ph-invoice');
  await g.run("sed -i 's/approved/hold/' payments.csv");
  check(!g.pass(), 'holding every payment does not pass');
  g.w.dispose();
  const k = open('ph-invoice');
  await k.run("sed -i '/Kestrel/s/approved/hold/' payments.csv");
  check(!k.pass(), 'holding only the payment of Kestrel Ropes does not pass');
  await k.run(`sed -i '/${k.m._acct}/s/approved/hold/' payments.csv`);
  check(k.pass(), 'holding both does');
  k.w.dispose();
}
/* the wave */
{
  const g = open('ph-wave');
  await g.run('ssh ops@mail01');
  await g.run('sudo rm -r /var/mail');
  check(!g.rows()[3], 'deleting all mail does not pass');
  g.w.dispose();
  const k = open('ph-wave'),
    name = k.m._link.slice(8);
  await k.run('ssh ops@mail01');
  await k.run(`sudo rm $(sudo grep -rl ${name} /var/mail)`);
  check(!k.rows()[3], 'the warning of a colleague counts as genuine');
  await k.run(`sudo passwd -l ${k.m._who}`);
  check(k.rows()[4] && !k.rows()[5], 'a locked account still has its session');
  const before = k.w.hosts.mail01.fs.walk('/var/mail').length;
  await new Promise((r) => setTimeout(r, 120));
  check(k.w.hosts.mail01.fs.walk('/var/mail').length > before, 'the wave goes on until it is blocked');
  check(takes(k.w, k.w.hosts.mail01, { ip: k.m._ip, from: 'a@b.example' }).ok, 'nothing blocks it by itself');
  k.w.dispose();
}
/* whatever is rolled, the questions have one clear answer */
for (let i = 0; i < 150; i++) {
  const a = open('ph-auth'),
    from = a.w.inbox.list.slice(0, 3).map((m) => m.raw.match(/\[([\d.]+)\]/)[1]);
  const out = from.map((ip, k) => [spf(a.w, 'northpeak.example', ip), k + 1]).filter((x) => x[0] !== 'pass');
  check(out.length === 1 && out[0][1] === a.m._fake, `ph-auth: fake ${a.m._fake}, SPF says ${JSON.stringify(out)}`);
  a.w.dispose();
  const l = open('ph-link'),
    posts = l.w.hosts.soc.fs.read('/home/analyst/proxy.log').match(/.*POST http:\/\/203.*/g);
  check(posts.length === 1 && posts[0].includes(` ${l.m._victim} `), 'ph-link: one password was sent');
  check(l.m._code.endsWith('=') === false, 'ph-link: the code has no padding');
  l.w.dispose();
  const p = open('ph-invoice');
  check(p.m._phone !== p.m._trap && new Set(p.m._list.map((r) => r[2])).size === 7, 'ph-invoice: clear accounts');
  p.w.dispose();
}
console.log(bad ? `${bad} of ${n} checks failed` : `Phishing: ${n} checks ok`);
process.exit(bad ? 1 : 0);
