import { attacker, PageSite } from '../engine/kit.js';
import { pick, rand } from '../engine/util.js';
import { START } from '../missions/helpers.js';

const GW = '10.30.10.1',
  PORTS = [445, 22, 3389],
  KEY = { keys: ['KEY-learner'], groups: ['sudo', 'adm'] };
const smb = { name: 'smb', product: 'Samba', version: '4.17', port: 445 },
  rdp = { name: 'rdp', product: 'xrdp', version: '0.9', port: 3389 };
const PCS = [
  ['laptop1', '10.30.30.51', 'Guest laptop'],
  ['laptop2', '10.30.30.52', 'Guest laptop'],
  ['tablet', '10.30.30.53', 'Guest tablet'],
  ['desk01', '10.30.10.21', 'Office computer'],
  ['desk02', '10.30.10.22', 'Office computer'],
  ['desk03', '10.30.10.23', 'Office computer'],
  ['desk04', '10.30.10.24', 'Office computer'],
  ['erp', '10.30.20.10', 'Office software'],
  ['files', '10.30.20.15', 'File server'],
  ['db', '10.30.20.20', 'Database'],
];
const H = (f, n) => f.w.hosts[n],
  seg = (n) => PCS.find((p) => p[0] === n)[1].split('.')[2];
const sick = (f, all) =>
  f.units.filter((u) => (u.state === 'lost' || (all && f.s.ill.has(u.id))) && !H(f, u.id).isolated).map((u) => u.id);
const reach = (f, a, b, ports) => ports.find((p) => f.w.reach(H(f, a), H(f, b).ips[0], p).state === 'open');
/* asks the router alone, so a machine you already cut off does not hide an open road */
const reachSim = (f, a, b) => [...PORTS, 5432].some((p) => H(f, 'router').forwards(H(f, a).ips[0], H(f, b).ips[0], p));
const office = (f) => H(f, 'router').forwards(H(f, 'desk01').ips[0], '10.30.20.10', 80);
const roadsShut = (f) =>
  !['laptop1', 'desk02'].some((a) =>
    ['desk01', 'files', 'db', 'erp'].some((b) => seg(a) !== seg(b) && reachSim(f, a, b)),
  );

export const ROT = {
  id: 'rot',
  track: 'Network Defense',
  name: 'Rot',
  line: 'One machine is sick. It will not stay one.',
  limit: 540,
  floor: 3,
  unit: 'machines healthy',
  time: 9,
  brief: [
    'A guest brought something in on a laptop.',
    'Rot spreads from machine to machine, through any port that lets it. Your router lets everything through.',
    'You cannot heal what it has taken. Close the roads between the networks, cut off the sick, and keep the office working while you do it.',
  ],
  goal: 'A worm is loose in three networks. On the router (`ssh netadmin@router`), let nothing cross except the office `10.30.10.0/24` to erp `10.30.20.10` on port 80. Cut every infected machine off with `sudo isolate NAME`. Then find the machine that poses as your gateway. `~/inventory.csv` lists all addresses.',
  win: 'It has nowhere left to go. The rest of them are healthy.',
  lose: { units: 'There is no healthy machine left worth saving.', time: 'It outlived your shift.' },
  grade: (f) => {
    const k = f.standing().length;
    return k >= 8 && !f.fined ? 'Untouched' : k >= 6 ? 'Clean' : 'Scarred';
  },
  build(w, f) {
    w.routed = true;
    const inv = ['device,ip,mac'];
    const t = attacker(w, { ip: '10.30.10.5', gw: GW, bin: ['isolate'] });
    t.tap = true;
    const r = w.addHost({
      name: 'router',
      ips: [GW, '10.30.20.1', '10.30.30.1'],
      role: 'Router',
      forward: true,
      users: { netadmin: KEY },
      sudoers: ['netadmin ALL=(ALL) NOPASSWD: ALL'],
      services: [{ name: 'ssh' }],
    });
    Object.assign(r.fw, { on: true, def: 'allow', touched: true, rdef: 'allow' });
    f.s.mac = r.nics[0].mac;
    inv.push(`router,${GW},${f.s.mac}`);
    for (const [name, ip, role] of PCS) {
      const h = w.addHost({
        name,
        ip,
        role,
        gw: ip.replace(/\.\d+$/, '.1'),
        services: [
          { name: 'ssh' },
          { ...smb },
          { ...rdp },
          ...(name === 'erp' ? [{ name: 'nginx', site: new PageSite({ '/': '<h1>ERP</h1>\n' }) }] : []),
          ...(name === 'db' ? [{ name: 'postgres', product: 'PostgreSQL', version: '15.6', port: 5432 }] : []),
        ],
      });
      inv.push(`${name},${ip},${h.nics[0].mac}`);
    }
    t.fs.put('/home/learner/inventory.csv', inv.join('\n') + '\n', { owner: 'learner' });
    f.s.ill = new Map();
    f.s.port = 0;
    f.s.first = pick(['laptop1', 'laptop2']);
    const units = PCS.map(([id, ip]) => ({
      id,
      label: id,
      note: ip,
      group: { 30: 'Guests', 10: 'Office', 20: 'Servers' }[ip.split('.')[2]],
    }));
    units.find((u) => u.id === f.s.first).state = 'lost';
    w.hosts[f.s.first]._owned = true;
    return { entry: START.entry, units };
  },
  tick(f, dt) {
    const s = f.s,
      w = f.w;
    /* it shows itself a while after it has moved in */
    for (const [id, at] of s.ill)
      if (f.t >= at) {
        s.ill.delete(id);
        H(f, id)._owned = true;
        f.lose(id, s.told ? '' : `${id} fell. It spreads through port ${PORTS[s.port]}.`);
        s.told = true;
        w.emit('hosts');
        if (f.over) return;
      }
    for (const u of f.units)
      if (u.state !== 'lost') {
        const off = H(f, u.id).isolated;
        u.state = off ? 'off' : 'ok';
      }
    const S = sick(f, true);
    for (const a of S)
      if (Math.random() < 0.5) {
        const b = pick(PCS);
        if (b[0] !== a)
          w.pkt({
            src: H(f, a).ips[0],
            dst: b[1],
            proto: 'TCP',
            flags: 'S',
            sport: rand(40000, 60000),
            dport: PORTS[s.port],
            seq: rand(1, 9e6),
          });
      }
    if (S.length && f.at < 2 && f.every('spread', f.t < 40 ? 44 : 60, dt)) {
      const ports = PORTS.slice(0, s.port + 1),
        fresh = f.units.filter((u) => u.state === 'ok' && !s.ill.has(u.id)),
        ways = S.flatMap((a) => fresh.filter((u) => reach(f, a, u.id, ports)).map((u) => [a, u.id]));
      const far = ways.filter(([a, b]) => seg(a) !== seg(b));
      if (ways.length) {
        const [, b] = pick(far.length && Math.random() < 0.6 ? far : ways);
        s.ill.set(b, f.t + (f.level === 'beginner' ? 3 : 9));
      }
      if (
        !far.length &&
        s.port < PORTS.length - 1 &&
        S.some((a) => fresh.some((u) => seg(a) !== seg(u.id) && reach(f, a, u.id, PORTS)))
      ) {
        s.port++;
        f.react(
          `Port ${PORTS[s.port - 1]} is shut, so it learned port ${PORTS[s.port]}. Closing one port at a time will not hold it.`,
        );
      }
    }
    if (!office(f)) {
      if (f.every('work', 16, dt))
        (f.fine(
          12,
          s.idle
            ? 'The office is still cut off from erp.'
            : 'The office cannot open erp. They need port 80, and they are calling you.',
        ),
          (s.idle = true));
    } else f.rest('work');
    if (f.at === 2 && w.spoof) {
      if (f.t % 3 < dt)
        w.pkt({
          src: H(f, s.liar).ips[0],
          dst: '10.30.10.5',
          proto: 'ARP',
          info: `Reply ${GW} is-at ${H(f, s.liar).nics[0].mac}`,
        });
      if (!s.pinned && f.every('blind', 24, dt)) {
        const L = f.units.filter((u) => u.state === 'ok' && u.id !== s.liar);
        if (L.length)
          f.lose(
            L[rand(0, L.length - 1)],
            s.blind ? '' : 'It reads your commands on the way to the router, and used one of them.',
          );
        s.blind = true;
      }
    }
    s.pinned = H(f, 'tayri').arp[GW]?.perm && H(f, 'tayri').arp[GW].mac === s.mac;
  },
  phases: [
    {
      do: 'Close the roads **between** the networks. The office may open erp on port 80. Nothing else crosses the router.',
      how: 'ssh netadmin@router   then   sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80   then   sudo ufw default deny routed',
      done: (f) => roadsShut(f) && office(f),
      land: 'It can no longer cross. Inside each network it still walks freely.',
    },
    {
      do: 'Now the sick ones. Cut every infected machine off with `sudo isolate NAME` from your own machine. Some do not show it yet: the infected ones knock on every door they can find.',
      how: "The board marks the ones that fell. The rest:   sudo tcpdump -n -c 15 'tcp[tcpflags] == tcp-syn and not port 80'   The address before the > is infected, and inventory.csv has its name. Then   sudo isolate NAME",
      done: (f) => !sick(f, true).length,
      land: null,
    },
    {
      do: `One is left, and it hides **between you and the router**: it claims to be your gateway, \`${GW}\`. Pin the real one, find out which machine lies, and cut that off.`,
      how: `ping -c 1 ${GW}   then   ip neigh   shows the MAC address of the liar. grep it in inventory.csv for its name, and take the router's own MAC from the same list. Then   sudo ip neigh replace ${GW} lladdr REAL-MAC dev eth0 nud permanent   and   sudo isolate NAME`,
      start: (f) => {
        const L = f.units.filter((u) => seg(u.id) === '10'),
          healthy = L.filter((u) => u.state === 'ok');
        f.s.liar = (healthy.length ? pick(healthy) : L.map((u) => ((H(f, u.id).isolated = false), u))[0]).id;
        f.w.spoof = { by: f.s.liar, seg: '10.30.10', ips: [GW] };
        H(f, f.s.liar).forward = true;
        delete H(f, 'tayri').arp[GW];
        f.rest('blind', 6);
        f.onHit('react', {});
        f.say('One of them was never sick. It was waiting. Something is sitting between you and your router.', 'warn');
      },
      done: (f) =>
        f.s.liar && H(f, f.s.liar).isolated && H(f, 'tayri').arp[GW]?.perm && H(f, 'tayri').arp[GW].mac === f.s.mac,
    },
  ],
};
