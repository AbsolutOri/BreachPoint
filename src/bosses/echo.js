import { soc, shopHost, detectors, customers, opsUser, opsSudo, weak } from '../engine/kit.js';
import { rand } from '../engine/util.js';

/* Two copies of one server. Whatever the player does to the mirror, Echo does to web01, as long as the same hole is open there. */
const web = (f) => f.w.hosts.web01,
  WEB_IP = '10.10.10.20';
const up = (f) => {
  const h = web(f);
  return h.svc.nginx.active && !h.isolated && h.fwAllows('198.51.100.14', 80);
};
const sshOpen = (f) => web(f).svc.ssh.active && web(f).fwAllows(f.s.ip, 22);
const HOLES = [
  {
    id: 'ping',
    label: 'Ping tool',
    open: (f) => !!web(f).site.vuln.cmdi && web(f).svc.nginx.active,
    trace: (f) => [
      'proc',
      'audit: EXECVE ppid=nginx uid=33 a0="sh" a1="-c" a2="ping -c 1 x; cat /srv/orders.csv"',
      { type: 'webcmd', sev: 'crit', user: 'www-data', ip: f.s.ip },
    ],
    say: 'It ran your command through the ping tool of web01 and took customer records.',
  },
  {
    id: 'pass',
    label: 'Password',
    open: (f) => {
      const h = web(f),
        d = h.users.deploy;
      return (
        sshOpen(f) && !!d && !d.locked && !d.nologin && d.pass === f.s.pass && h.sshConf.passwordauthentication !== 'no'
      );
    },
    trace: (f) => [
      'auth',
      `sshd[${rand(3000, 9000)}]: Accepted password for deploy from ${f.s.ip} port ${rand(40000, 60000)} ssh2`,
      { type: 'ssh_ok', sev: 'info', user: 'deploy', ip: f.s.ip },
    ],
    say: 'It logged in to web01 as deploy, with the password you both know.',
  },
  {
    id: 'sudo',
    label: 'Sudo rule',
    /* it kept a shell on web01, so a new password does not stop this one */
    open: (f) => /^\s*deploy\s+ALL=.*(find|ALL\s*$)/m.test(web(f).fs.read('/etc/sudoers')) && !!web(f).users.deploy,
    trace: () => [
      'proc',
      'audit: uid change 1000 -> 0 exe=/bin/bash',
      { type: 'privesc', sev: 'high', user: 'deploy' },
    ],
    say: 'It became root on web01 through the sudo rule of deploy.',
  },
];
const FILES = ['/srv/core-1.txt', '/home/deploy/core-2.txt', '/root/core-3.txt'];

function copyOf(f, n) {
  const hole = HOLES[n];
  if (!hole.open(f) || web(f).isolated) return;
  f.w.log(web(f), ...hole.trace(f));
  f.lose(f.standing()[0], hole.say);
}
const phase = (n, x) => ({
  ...x,
  done: (f) => f.s.taken.has(n) && !HOLES[n].open(f) && up(f),
});

export const ECHO = {
  id: 'echo',
  track: 'Purple Team',
  name: 'Echo',
  line: 'It does nothing that you have not done first.',
  limit: 600,
  floor: 3,
  unit: 'customer records safe',
  time: 8,
  brief: [
    'There is a second web server in the network. It is a copy of yours, with the same holes.',
    'Echo lives in it and watches your hands. Every trick you use on its machine, it uses on yours a moment later.',
    'So think on both sides. Close a hole at home first, and only then go through it over there. Bring back its three cores.',
  ],
  goal: 'Echo lives in `mirror.tayri.lab`, a copy of your server **web01** (`ssh ops@web01`). Take its three cores: `/srv/core-1.txt`, `core-2.txt` in the home of **deploy**, and `/root/core-3.txt`. Each one is behind a hole that web01 has as well, so close it at home before you use it. The shop must stay open.',
  win: 'You closed your mouth, and it had nothing left to say.',
  lose: {
    units: 'It learned everything from you. The records are gone.',
    time: 'The night is over, and it still has your voice.',
  },
  board: (f) => ({
    title: 'Holes in web01',
    cells: HOLES.map((h, i) => ({
      id: h.id,
      label: f.level === 'beginner' || i <= f.at ? h.label : 'Unknown',
      state: h.open(f) ? 'foe' : 'gone',
    })),
  }),
  build(w, f) {
    f.s.ip = '10.10.10.66';
    f.s.pass = weak() + '-' + rand(10, 99);
    f.s.taken = new Set();
    f.s.cores = FILES.map((_, i) => `CORE-${i + 1}-${rand(1e5, 9e5).toString(16)}`);
    soc(w, { bin: ['isolate', 'nmap', 'hashid', 'john', 'whois', 'submit', 'gobuster', 'hydra'] });
    const twin = (name, x) =>
      shopHost(w, {
        name,
        ...x,
        sudoers: [...(x.sudoers || []), 'deploy ALL=(ALL) NOPASSWD: /usr/bin/find'],
        users: { ...(x.users || {}), deploy: { pass: f.s.pass, gecos: 'Deploy' } },
        site: { openPing: true, secret: 'nothing here' },
        conf: {
          unsafe_sql: 'no',
          escape_html: 'yes',
          check_invoice_owner: 'yes',
          safe_downloads: 'yes',
          ping_tool: 'on',
        },
      });
    twin('web01', { ips: [WEB_IP, '10.10.20.20'], users: opsUser, sudoers: opsSudo });
    const [one, two, three] = f.s.cores;
    const m = twin('mirror', { ips: [f.s.ip], dns: ['mirror.tayri.lab'] });
    m.fs.put(FILES[0], `${one}\nThe password of deploy, here and on web01, is ${f.s.pass}\n`);
    m.fs.put(FILES[1], `${two}\nNow look at what deploy may do with sudo.\n`, { owner: 'deploy', mode: 0o600 });
    m.fs.put(FILES[2], `${three}\n`, { mode: 0o600 });
    detectors(w);
    customers(w);
    return {
      entry: { host: 'soc', user: 'analyst' },
      units: Array.from({ length: 12 }, (_, i) => ({
        id: 'rec-' + (i + 1),
        label: `Records ${String.fromCharCode(65 + i)}`,
      })),
    };
  },
  on(f, e) {
    if (e.type !== 'cmd') return;
    f.s.cores.forEach((core, i) => {
      if (f.s.taken.has(i) || !String(e.out).includes(core)) return;
      f.s.taken.add(i);
      if (!HOLES[i].open(f)) return;
      f.react('It saw how you did that, and web01 has the same hole. It is already typing.');
      f.rest('copy', -24);
    });
  },
  tick(f, dt) {
    const s = f.s;
    if (!up(f)) {
      if (f.every('shop', 14, dt))
        f.fine(
          12,
          s.dark ? 'The shop is still closed.' : 'The shop is closed. Customers are leaving, and you are losing time.',
        );
      s.dark = true;
    } else f.rest('shop');
    if (f.over || !HOLES[f.at]?.open(f)) return;
    /* slow while it has to guess, fast once it has seen the trick */
    if (f.every('copy', s.taken.has(f.at) ? 30 : 54, dt)) copyOf(f, f.at);
  },
  phases: [
    phase(0, {
      do: 'Both servers have the **ping tool** that runs whatever stands behind a `;`. Switch it off on **web01**, then use the one on `mirror.tayri.lab` to read `/srv/core-1.txt`.',
      how: 'ssh ops@web01   then   sudo sed -i \'s/ping_tool = on/ping_tool = off/\' /etc/shop/shop.conf   then   sudo systemctl restart nginx   then   exit   then   curl -d "host=127.0.0.1; cat /srv/core-1.txt" http://mirror.tayri.lab/admin/ping',
      land: 'One core. Its file also holds a password.',
    }),
    phase(1, {
      do: 'The file shows the password of **deploy**, and it is the same on both machines. Give deploy a new one on **web01**, then log in to the mirror with the old one and read `core-2.txt`.',
      how: 'ssh ops@web01   then   sudo passwd deploy   then   exit   then   ssh deploy@mirror.tayri.lab   and there   cat core-2.txt',
      start: (f) => {
        f.rest('copy');
        f.react('It has read that file as well. Now it knows the password too.');
      },
      land: 'Two cores. One is left, and only root can read it.',
    }),
    phase(2, {
      do: 'On both machines **deploy** may run `find` with sudo, and find can start a shell. Remove that rule on **web01**, then become root on the mirror and read `/root/core-3.txt`.',
      how: "ssh ops@web01   then   sudo sed -i '/^deploy/d' /etc/sudoers   then   exit   and on the mirror, as deploy   sudo find . -maxdepth 0 -exec /bin/bash \\;   and   cat /root/core-3.txt",
      start: (f) => {
        f.rest('copy');
        f.react('It kept a shell open on web01, and it is reading the sudo rules.');
      },
    }),
  ],
};
