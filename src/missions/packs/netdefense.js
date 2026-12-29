import { attacker, PageSite } from '../../engine/kit.js';
import { rand } from '../../engine/util.js';
import { flagFor, START, submitStep } from '../helpers.js';

const KEY = { keys: ['KEY-learner'], groups: ['sudo', 'adm'] };
const check =
  'Run labcheck. It lists anything that is still open, and gives you the flag when all is well. Then submit it.';
const web = (text) => ({ name: 'nginx', site: new PageSite({ '/': `<h1>${text}</h1>\n` }) });
const db = { name: 'postgres', product: 'PostgreSQL', version: '15.6', port: 5432, banner: 'PostgreSQL 15.6\n' };

export const NETDEFENSE = [
  {
    id: 'nd-firewall',
    track: 'Network Defense',
    level: 2,
    time: 16,
    title: 'Let in only who needs to come in',
    brief: `A **firewall** is a doorman with a list. For every new connection it reads its rules **from top to bottom**, and the **first** rule that fits decides. If none fits, the default applies.\n\nTwo mistakes happen all the time: a rule that lets in **everybody** where one machine would do, and a good rule placed **below** a bad one, where it is never reached.\n\nThe database server **db01** (\`10.10.10.40\`) makes both. Only the web server **web01** (\`10.10.10.20\`) needs the database on port 5432. Only the admin network \`10.10.14.0/24\`, where you are, needs SSH.\n\nYou can log in with \`ssh ops@db01\`.`,
    build(w) {
      this._flag = flagFor('least-access');
      attacker(w);
      w.addHost({
        name: 'web01',
        ip: '10.10.10.20',
        dns: ['shop.tayri.lab'],
        role: 'Web server',
        services: [web('Tayri Gear'), { name: 'ssh' }],
      });
      const h = w.addHost({
        name: 'db01',
        ip: '10.10.10.40',
        dns: ['db.tayri.lab'],
        role: 'Database',
        users: { ops: KEY },
        sudoers: ['ops ALL=(ALL) NOPASSWD: ALL'],
        services: [{ name: 'ssh' }, db],
      });
      Object.assign(h.fw, {
        on: true,
        def: 'deny',
        touched: true,
        rules: [
          { act: 'allow', port: '22', from: 'any' },
          { act: 'allow', port: '5432', from: 'any' },
        ],
      });
      return START;
    },
    audit(w) {
      const d = '10.10.10.40',
        s = (h, p) => w.reach(w.hosts[h], d, p).state;
      return [
        [w.hosts.db01.fw.on && w.hosts.db01.fw.def === 'deny', 'the firewall is on and denies by default'],
        [s('web01', 5432) === 'open', 'web01 can reach the database, so the shop works'],
        [s('tayri', 5432) !== 'open', 'your machine cannot reach the database'],
        [!w.hosts.db01.fwAllows('198.51.100.14', 5432), 'outside addresses cannot reach the database'],
        [s('tayri', 22) === 'open', 'you can still log in from the admin network'],
        [s('web01', 22) !== 'open' && !w.hosts.db01.fwAllows('198.51.100.14', 22), 'nobody else can reach SSH'],
      ];
    },
    steps: [
      {
        do: 'See it from the outside first. Your machine has no business with the database. Can you reach it anyway?',
        hint: 'nmap -p 22,5432 db01',
        check: (p) => p.out(/5432\/tcp\s+open/, /nmap/) || p.out(/5432.*open/, /nc /),
      },
      {
        do: 'Log in to db01 and list the firewall rules. Which **rule number** opens the database to everybody?',
        hint: 'ssh ops@db01   then   sudo ufw status numbered',
        ask: {
          accept: ['2', '[2]', 'rule 2'],
          why: '"Anywhere" in the From column means every address in the world.',
          nope: 'Find the line for 5432 and read the number in brackets.',
        },
      },
      {
        do: 'First the tempting fix: add a rule that denies your admin network. Read the note that ufw prints.',
        hint: 'sudo ufw deny from 10.10.14.0/24 to any port 5432',
        check: (p) => p.out(/matches first|no effect/, /ufw deny/),
      },
      {
        do: 'The new rule is never reached, because rule 2 says yes first. Do it properly: delete the rule that lets everybody in, and allow **only web01** to use port 5432.',
        hint: 'sudo ufw delete 2   then   sudo ufw allow from 10.10.10.20 to any port 5432',
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(1, 4)
            .every((r) => r[0]),
      },
      {
        do: 'Do the same for SSH: allow port 22 only from `10.10.14.0/24`. Add the new rule **before** you delete the old one, or you lock yourself out.',
        hint: 'sudo ufw allow from 10.10.14.0/24 to any port 22   then   sudo ufw delete allow 22',
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(4)
            .every((r) => r[0]),
      },
      submitStep('Check the result from every side, and submit the flag.', check),
    ],
  },
  {
    id: 'nd-segment',
    track: 'Network Defense',
    level: 3,
    time: 20,
    title: 'Separate the guests from the servers',
    brief: `In a **flat** network, everything can reach everything. One infected guest laptop, and the attacker is standing next to your database.\n\n**Segmentation** splits the network into zones, and the router between them decides what may cross. This office has three:\n\n- office \`10.30.10.0/24\` (you are \`10.30.10.5\`)\n- servers \`10.30.20.0/24\`, with **erp** at .10 and **db** at .20\n- guest Wi-Fi \`10.30.30.0/24\`\n\nRight now the router passes everything. The rules should be:\n\n- the office may open the erp web page, port 80\n- your own machine may use SSH, port 22, to anywhere\n- nothing else crosses\n\nThe router is \`ssh netadmin@router\`, and a guest laptop for testing is \`ssh guest@laptop\`. On a router, \`ufw route\` controls traffic that passes **through** it.`,
    build(w) {
      this._flag = flagFor('segmented');
      w.routed = true;
      attacker(w, { ip: '10.30.10.5', gw: '10.30.10.1' });
      const r = w.addHost({
        name: 'router',
        ips: ['10.30.10.1', '10.30.20.1', '10.30.30.1'],
        role: 'Router',
        forward: true,
        users: { netadmin: KEY },
        sudoers: ['netadmin ALL=(ALL) NOPASSWD: ALL'],
        services: [{ name: 'ssh' }],
      });
      Object.assign(r.fw, { on: true, def: 'allow', touched: true, rdef: 'allow' });
      w.addHost({ name: 'desk01', ip: '10.30.10.21', gw: '10.30.10.1', role: 'Office computer' });
      w.addHost({
        name: 'erp',
        ip: '10.30.20.10',
        gw: '10.30.20.1',
        role: 'Office software',
        services: [web('ERP'), { name: 'ssh' }],
      });
      w.addHost({ name: 'db', ip: '10.30.20.20', gw: '10.30.20.1', role: 'Database', services: [db, { name: 'ssh' }] });
      w.addHost({
        name: 'laptop',
        ip: '10.30.30.50',
        gw: '10.30.30.1',
        role: 'Guest laptop',
        users: { guest: { keys: ['KEY-learner'] } },
        services: [{ name: 'ssh' }],
      });
      return START;
    },
    audit(w) {
      const s = (h, ip, p) => w.reach(w.hosts[h], ip, p).state === 'open';
      return [
        [s('desk01', '10.30.20.10', 80), 'the office can open the erp page'],
        [
          !s('laptop', '10.30.20.10', 80) && !s('laptop', '10.30.20.20', 5432) && !s('laptop', '10.30.20.20', 22),
          'guests cannot reach any server',
        ],
        [
          !s('desk01', '10.30.20.20', 5432) && !s('desk01', '10.30.20.10', 22),
          'office computers reach nothing on the servers except the erp page',
        ],
        [
          s('tayri', '10.30.20.20', 22) && s('tayri', '10.30.30.50', 22),
          'your machine can use SSH to the servers and the laptop',
        ],
        [s('erp', '10.30.20.20', 5432), 'erp can still use its database'],
      ];
    },
    steps: [
      {
        do: "See the problem through a guest's eyes. Log in to the guest laptop and try the database port.",
        hint: 'ssh guest@laptop   then   nc -zv db 5432   and   exit',
        check: (p) => p.cmds.some((c) => c.host === 'laptop' && /5432.*open/.test(c.out)),
      },
      {
        do: 'Log in to the router and look at the default for traffic that passes through. It is the word before **(routed)**. What is it?',
        hint: 'exit the laptop first, then   ssh netadmin@router   and   sudo ufw status',
        ask: {
          accept: 'allow',
          why: 'Everything that no rule mentions gets through. It should be the other way round.',
          nope: 'Read the "Default:" line of sudo ufw status.',
        },
      },
      {
        do: 'Write the exceptions first, so nobody is cut off. Let the **office network** reach the erp page, port 80.',
        hint: 'sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80',
        check: (p) =>
          p
            .host('router')
            .fw.froutes.some(
              (r) =>
                r.act === 'allow' &&
                r.from === '10.30.10.0/24' &&
                /^10\.30\.20\.10(\/32)?$/.test(r.to) &&
                r.port === '80',
            ),
      },
      {
        do: 'Let **your own machine** use SSH to anywhere.',
        hint: 'sudo ufw route allow from 10.30.10.5 to any port 22',
        check: (p) =>
          p
            .host('router')
            .fw.froutes.some((r) => r.act === 'allow' && /^10\.30\.10\.5(\/32)?$/.test(r.from) && r.port === '22'),
      },
      {
        do: 'Now close everything else.',
        hint: 'sudo ufw default deny routed',
        check: (p) => p.host('router').fw.rdef === 'deny' && p.host('router').fw.on,
      },
      {
        do: 'Be the guest once more and try the database again. Use nc and not ping: ufw lets ping through on purpose.',
        hint: 'exit   then   ssh guest@laptop   then   nc -zv db 5432',
        check: (p) => p.cmds.some((c) => c.host === 'laptop' && /5432.*timed out/.test(c.out)),
      },
      submitStep(
        'Check all zones at once, and submit the flag. Note that erp still reaches its database: they are in the same zone, so that traffic never passes the router.',
        check,
      ),
    ],
  },
  {
    id: 'nd-arp',
    track: 'Network Defense',
    level: 4,
    time: 18,
    title: 'Unmask the machine in the middle',
    brief: `On your own street, machines find each other with **ARP**: "Who has 10.40.0.1?" Whoever answers is believed. Nobody checks.\n\nAn attacker can use that. Their machine keeps announcing "10.40.0.1? That is me!", and your computer starts handing it all your traffic. It quietly passes everything on, so nothing seems broken, while it reads along. This is **ARP spoofing**, a classic **man-in-the-middle** attack.\n\nYour connection feels a little slow today. Your gateway should be \`10.40.0.1\`. A list of the office equipment is in \`inventory.csv\`.`,
    build(w) {
      this._flag = flagFor('no-middleman');
      w.routed = true;
      const n = rand(60, 200),
        ip = (this._bad = `10.40.0.${n}`);
      attacker(w, { ip: '10.40.0.21', gw: '10.40.0.1' });
      const gw = w.addHost({ name: 'gateway', ips: ['10.40.0.1', '198.51.100.1'], role: 'Router', forward: true }),
        cam = w.addHost({ name: 'kiosk', ip, gw: '10.40.0.1', forward: true, role: 'Lobby kiosk' }),
        f = w.addHost({
          name: 'files',
          ip: '10.40.0.30',
          gw: '10.40.0.1',
          role: 'File server',
          services: [web('Files')],
        });
      w.addHost({
        name: 'portal',
        ip: '198.51.100.10',
        gw: '198.51.100.1',
        dns: ['portal.tayri.lab'],
        role: 'Web server',
        services: [web('Portal')],
      });
      this._mac = gw.nics[0].mac;
      this._evil = cam.nics[0].mac;
      w.spoof = { by: 'kiosk', seg: '10.40.0', ips: ['10.40.0.1'] };
      w.hosts.tayri.fs.put(
        '/home/learner/inventory.csv',
        `device,ip,mac\ngateway,10.40.0.1,${this._mac}\nfiles,10.40.0.30,${f.nics[0].mac}\nkiosk,${ip},${this._evil}\n`,
        { owner: 'learner' },
      );
      w.every(3500, () =>
        w.pkt({ src: ip, dst: '10.40.0.21', proto: 'ARP', info: `Reply 10.40.0.1 is-at ${this._evil}` }),
      );
      return START;
    },
    audit(w) {
      const t = w.trip(w.hosts.tayri, '198.51.100.10', 80);
      return [
        [t.ok, 'your machine still reaches the outside'],
        [!t.hops.some((h) => h.host.name === 'kiosk'), 'your traffic no longer passes through the stranger'],
        [
          !!w.hosts.tayri.arp['10.40.0.1']?.perm && w.hosts.tayri.arp['10.40.0.1'].mac === this._mac,
          'the real gateway address is pinned, so new lies are ignored',
        ],
      ];
    },
    steps: [
      {
        do: 'Trace the way to `portal.tayri.lab`. The first hop should be your gateway, but something else is there. What is the **IP address** of that first hop?',
        hint: 'traceroute portal.tayri.lab',
        ask: {
          accept() {
            return this._bad;
          },
          why: 'Everything you send passes through that machine first.',
          nope: 'It is the address in brackets on line 1.',
        },
      },
      {
        do: 'Contact both the gateway and that stranger once, then look at the MAC addresses your machine remembers. Two IP addresses share **one MAC address**. Which MAC is it?',
        hint: 'ping -c 1 10.40.0.1   and   ping -c 1 STRANGER   then   ip neigh',
        ask: {
          accept() {
            return this._evil;
          },
          why: 'One network card is claiming to be two machines. That is the fingerprint of ARP spoofing.',
          nope: 'Run ip neigh and find the lladdr value that appears twice.',
        },
      },
      {
        do: 'Catch it lying. Watch the ARP packets for a few seconds: the stranger keeps claiming to be your gateway.',
        hint: 'sudo tcpdump -n -c 2 arp',
        check: (p) => p.out(/Reply 10\.40\.0\.1 is-at/, /tcpdump/),
      },
      {
        do: 'Look up the **real** MAC address of the gateway in the equipment list.',
        hint: 'cat inventory.csv',
        ask: {
          accept() {
            return this._mac;
          },
          why: 'That is not what your machine was told.',
          nope: 'It is the last value on the "gateway" line.',
        },
      },
      {
        do: 'Pin the right answer, so your machine stops asking and stops believing lies: a **permanent** entry for 10.40.0.1.',
        hint: 'sudo ip neigh replace 10.40.0.1 lladdr REAL-MAC dev eth0 nud permanent',
        check: (p) => {
          const a = p.host('tayri').arp['10.40.0.1'];
          return !!a?.perm && a.mac === p._mission._mac;
        },
      },
      {
        do: 'Trace the way once more. The stranger should be gone.',
        hint: 'traceroute portal.tayri.lab',
        check: (p) => p.out(/\n 1  gateway/, /traceroute|tracepath/),
      },
      submitStep(
        'Check the result and submit the flag. On a large network, the switches do this job for everybody; the feature is called Dynamic ARP Inspection.',
        check,
      ),
    ],
  },
];
