import { attacker, PageSite } from '../engine/kit.js';
import { rand } from '../engine/util.js';
import { START, mine } from '../missions/helpers.js';

const WARD = '10.50.2.10',
  NS = '10.50.1.53',
  GW = '10.50.1.1';
const me = (f) => f.w.hosts.tayri,
  r1 = (f) => f.w.hosts.r1;
const link = (f) => {
  const w = f.w,
    ip = w.resolve('ward.tayri.lab', me(f));
  return ip === WARD && w.reach(me(f), WARD, 80).state === 'open';
};
/* every way it can cut the line, and what counts as mended */
const FAULTS = {
  card: {
    hit: (f) => {
      me(f).nics[0].up = false;
      me(f).syncNics();
    },
    ok: (f) => me(f).nics[0].up,
    how: 'ip link   says whether the card is up or down. Then   sudo ip link set eth0 up',
  },
  gateway: {
    hit: (f) => {
      me(f).rt = [{ dst: '0.0.0.0/0', via: '10.50.1.254', dev: 'eth0' }];
    },
    ok: (f) => me(f).rt.some((r) => r.dst === '0.0.0.0/0' && r.via === GW) || f.w.trip(me(f), WARD, 80).ok,
    how: `ip route   shows the way out after "default via". Compare it with network-card.txt. Then   sudo ip route replace default via ${GW}`,
  },
  dns: {
    hit: (f) => {
      me(f).fs.put('/etc/resolv.conf', '# DNS servers this machine asks\nnameserver 203.0.113.9\n');
    },
    ok: (f) => f.w.nameservers(me(f)).some((s) => f.w.dnsUp(me(f), s)),
    how: `cat /etc/resolv.conf   shows which name server is asked. Then   echo "nameserver ${NS}" | sudo tee /etc/resolv.conf`,
  },
  hosts: {
    hit: (f) => {
      me(f).fs.append('/etc/hosts', '10.50.1.66 ward.tayri.lab\n');
    },
    ok: (f) => f.w.resolve('ward.tayri.lab', me(f)) !== '10.50.1.66',
    how: "getent hosts ward.tayri.lab   shows the address your machine believes. A line in /etc/hosts wins over DNS. Then   sudo sed -i '/ward/d' /etc/hosts",
  },
  route: {
    hit: (f) => {
      r1(f).rt = r1(f).rt.filter((r) => r.dst !== '10.50.2.0/24');
    },
    ok: (f) => f.w.trip(r1(f), WARD, 80).ok,
    how: 'traceroute 10.50.2.10   shows the last router that answers. Then   ssh netadmin@r1   and   sudo ip route add 10.50.2.0/24 via 10.50.9.2',
  },
};
function strike(f, name) {
  f.s.fault = name;
  f.s.used.push(name);
  FAULTS[name].hit(f);
  f.rest('dark', 14);
  f.w.emit('net', { host: 'tayri' });
  f.w.emit('hosts');
}
const relayUp = (f) => r1(f).svc.relay.active;
const fix = (f) =>
  f.s.fault
    ? FAULTS[f.s.fault].how
    : 'ping -c 1 10.50.1.1   tests the first step. While the line is up, you can already look for the one who cuts it:   nmap -p- 10.50.1.1';
const mend = (n) => ({
  do: (f) =>
    !f.s.fault
      ? 'The line holds, for the moment. Use the quiet. Somebody is doing this, and from somewhere.'
      : [
          'The line to the ward is cut. Test it **from the bottom up**: the card, the gateway, the route, the name. Mend what is broken.',
          'It cut the line somewhere else. Start at the bottom again.',
          'A third cut. It is moving outward, away from your own machine.',
        ][n - 1],
  how: fix,
  done: (f) => f.s.fault && FAULTS[f.s.fault].ok(f) && link(f),
  land: [
    'The monitors are back. Nobody cuts a line by accident. Expect another.',
    'Two. It is quick, and it knows your settings.',
    null,
  ][n - 1],
  start:
    n === 1
      ? undefined
      : (f) => {
          f.s.fault = null;
          f.s.wait = 7;
        },
});

export const BLACKOUT = {
  id: 'blackout',
  track: 'Networking Basics',
  name: 'Blackout',
  line: 'It cuts lines faster than you can blame the weather.',
  limit: 680,
  floor: 3,
  unit: 'monitors alive',
  time: 11,
  brief: [
    'Night shift at a clinic. Ten patients, ten monitors, and one line that carries them to this desk.',
    'Blackout is on that line. It will cut it, and when you mend it, it will cut it somewhere else.',
    'Test from the bottom up. And while you mend, ask yourself where it is sitting.',
  ],
  goal: 'Keep `http://ward.tayri.lab` reachable from this desk while it is being cut. The right settings are in `~/network-card.txt`, and you may log in to `r1` as **netadmin**. The cuts end when you find the program it runs on the router and stop it.',
  win: 'The line holds. Ten rooms, and somebody is watching every one of them.',
  lose: { units: 'Too many rooms went dark.', time: 'The shift is over, and the line is still being cut.' },
  build(w, f) {
    w.routed = true;
    w.strictDns = true;
    f.s.used = [];
    f.s.port = rand(20000, 48000);
    const key = { keys: ['KEY-learner'], groups: ['sudo', 'adm'] };
    attacker(w, {
      ip: '10.50.1.20',
      gw: GW,
      ns: NS,
      files: {
        '/home/learner/network-card.txt': mine(
          `Night desk, network settings\n\naddress   10.50.1.20/24\ngateway   ${GW}\ndns       ${NS}\n\nThe ward server is ward.tayri.lab, ${WARD}. It is behind two routers:\n  this desk -> r1 -> r2 -> ward\nr1 reaches the ward network 10.50.2.0/24 through r2, 10.50.9.2.\nRouter login: ssh netadmin@r1   (r1 is ${GW})\n`,
        ),
      },
    });
    w.addHost({
      name: 'ns1',
      ip: NS,
      gw: GW,
      role: 'DNS server',
      services: [{ name: 'dns', product: 'BIND', version: '9.18', port: 53 }],
    });
    w.addHost({
      name: 'r1',
      ips: [GW, '10.50.9.1'],
      rt: { '10.50.2.0/24': '10.50.9.2' },
      forward: true,
      role: 'Router',
      users: { netadmin: key },
      sudoers: ['netadmin ALL=(ALL) NOPASSWD: ALL'],
      services: [
        { name: 'ssh' },
        {
          name: 'relay',
          product: 'netmgmt-helper',
          version: '0.1',
          port: f.s.port,
          banner: 'blackout relay\n',
          cmd: `/usr/lib/netmgmt-helper --listen ${f.s.port}`,
        },
      ],
    });
    w.addHost({
      name: 'r2',
      ips: ['10.50.9.2', '10.50.2.1'],
      rt: { '10.50.1.0/24': '10.50.9.1' },
      forward: true,
      role: 'Router',
    });
    w.addHost({
      name: 'ward',
      ip: WARD,
      gw: '10.50.2.1',
      dns: ['ward.tayri.lab'],
      role: 'Ward server',
      services: [{ name: 'nginx', site: new PageSite({ '/': '<h1>Ward 3</h1>\n<p>All monitors reporting.</p>\n' }) }],
    });
    w.dns.r1 = GW;
    const a = Math.random() < 0.5;
    f.s.plan = [a ? 'card' : 'gateway', a ? 'dns' : 'hosts', 'route'];
    f.s.spare = a ? ['gateway', 'hosts'] : ['card', 'dns'];
    strike(f, f.s.plan[0]);
    return {
      entry: START.entry,
      units: Array.from({ length: 10 }, (_, i) => ({ id: 'bed-' + (i + 1), label: `Room ${301 + i}` })),
    };
  },
  on(f, e) {
    const v = r1(f)?.svc.relay;
    if (e.type === 'kill' && e.host === 'r1' && v && e.proc.pid === v.pid) r1(f).stopSvc('relay');
  },
  tick(f, dt) {
    const s = f.s,
      up = link(f),
      early = !relayUp(f);
    s.up = up;
    /* the relay can be found and stopped at any moment; then nothing new is cut */
    if (early && !s.toldEarly && f.at < 3) {
      s.toldEarly = true;
      f.say('You found its hand on the router and cut it off. Now mend what it already broke.');
    }
    if (s.wait != null && (s.wait -= dt * f.speed) <= 0) {
      s.wait = null;
      const next = f.at < 3 ? s.plan[f.at] : s.spare[(s.turn = ((s.turn ?? -1) + 1) % s.spare.length)];
      if (!early) {
        strike(f, next);
        f.react(
          f.at < 3
            ? ['', 'The line is dead again.', 'Dead again. This time your own machine looks fine.'][f.at]
            : 'It cut the line once more. It will go on until you take away its way in.',
        );
      } else {
        s.fault = 'card';
      }
    }
    if (f.at === 3 && s.wait == null && up) s.wait = 100;
    for (const u of f.units) if (u.state !== 'lost') u.state = up ? 'ok' : 'hurt';
    if (!up && f.every('dark', 54, dt)) {
      const L = f.standing();
      f.lose(L[rand(0, L.length - 1)], s.lost ? '' : 'A monitor ran out of battery. That room is dark.');
      s.lost = true;
    }
  },
  phases: [
    mend(1),
    mend(2),
    mend(3),
    {
      do: 'Three cuts, and always one step ahead of you. It has a **program listening on r1**. Look for a port that should not be open, log in to the router and stop it. Keep the line alive meanwhile.',
      how: (f) =>
        !link(f) && !FAULTS[f.s.fault]?.ok(f)
          ? `The line is cut again. Mend it first:   ${fix(f)}`
          : 'nmap -p- 10.50.1.1   finds the strange port. Then   ssh netadmin@10.50.1.1   and   sudo ss -tulpn   to see which PID holds it, and   sudo kill PID',
      start: (f) => {
        f.s.wait = 70;
        f.say('It never touched your desk. It sits on the router, and it listens there.');
      },
      done: (f) => !relayUp(f) && link(f),
    },
  ],
};
