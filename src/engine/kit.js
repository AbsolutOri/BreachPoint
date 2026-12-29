import { World } from './world.js';
import { ShopSite, PageSite } from './web.js';
import { Detector, STOCK_RULES } from './siem.js';
import { pick, rand } from './util.js';
import { attachDisk, FORENSIC_BIN } from './forensics.js';

const YEARS = ['2024', '2025', '2026'],
  NOUN =
    'summer winter autumn spring dragon monkey shadow football sunshine princess master welcome charlie freedom whatever trustno hunter ranger buster killer pepper ginger cookie banana orange purple silver golden diamond phoenix tiger falcon eagle panda rabbit turtle dolphin mustang ferrari yamaha guitar soccer hockey tennis baseball coffee chocolate butterfly rainbow flower garden mountain river ocean island forest thunder lightning blizzard volcano rocket galaxy pirate wizard knight castle'.split(
      ' ',
    );
export const WORDS = [
  '123456',
  'password',
  '12345678',
  'qwerty',
  '123456789',
  'letmein',
  'admin',
  'iloveyou',
  'abc123',
  'password1',
  ...NOUN.flatMap((n) => [n, n + '1', n + '123', ...YEARS.map((y) => n + y)]),
];
export const DIRS =
  'images css js img assets static uploads files login logout search products reviews about contact blog api v1 test dev old new tmp backup backups admin administrator config private secret docs download invoice robots.txt .git .env server-status phpmyadmin cgi-bin status health'.split(
    ' ',
  );
export const strong = () =>
  `${pick(['Copper', 'Velvet', 'Quartz', 'Maple', 'Harbor'])}-${pick(['otter', 'lantern', 'anvil', 'comet', 'thistle'])}-${rand(100, 999)}-${pick(['kite', 'moss', 'drum', 'fern'])}`;
export const weak = () => pick(WORDS.slice(30));
export const mkFlag = () => `FLAG{${Array.from({ length: 12 }, () => '0123456789abcdef'[rand(0, 15)]).join('')}}`;

export function newWorld(o) {
  const w = new World(o);
  w.data.words = new Set(WORDS);
  return w;
}
export function attacker(w, x = {}) {
  return w.addHost({
    name: 'tayri',
    ip: '10.10.14.5',
    os: 'TAyriBox workstation (Arch-style)',
    role: 'Your machine',
    kind: 'you',
    attacker: true,
    users: { learner: { pass: 'learner', groups: ['sudo', 'adm'] } },
    sudoers: ['learner ALL=(ALL) NOPASSWD: ALL'],
    ...x,
    files: {
      '/usr/share/wordlists/common.txt': WORDS.join('\n') + '\n',
      '/usr/share/wordlists/dirs.txt': DIRS.join('\n') + '\n',
      '/home/learner/.ssh/id_ed25519': {
        c: '-----BEGIN OPENSSH PRIVATE KEY-----\nKEY-learner\n-----END OPENSSH PRIVATE KEY-----\n',
        owner: 'learner',
        mode: 0o600,
      },
      '/home/learner/README.txt': {
        c: 'This is your lab machine. Everything you can reach from here is simulated.\nWordlists: /usr/share/wordlists\n',
        owner: 'learner',
      },
      ...(x.files || {}),
    },
  });
}
export const SOC_KEY = 'KEY-soc';
export function soc(w, x = {}) {
  const h = w.addHost({
    name: 'soc',
    ip: '10.10.20.5',
    ips: ['10.10.20.5', '10.10.10.5'],
    role: 'Your defense console',
    kind: 'you',
    os: 'TAyriBox SOC (Arch-style)',
    users: { analyst: { pass: 'analyst', groups: ['sudo', 'adm'] } },
    sudoers: ['analyst ALL=(ALL) NOPASSWD: ALL'],
    bin: ['isolate', 'nmap', 'hashid', 'john', 'whois', 'submit'],
    ...x,
    files: {
      '/usr/share/wordlists/common.txt': WORDS.join('\n') + '\n',
      '/home/analyst/.ssh/id_ed25519': {
        c: `-----BEGIN OPENSSH PRIVATE KEY-----\n${SOC_KEY}\n-----END OPENSSH PRIVATE KEY-----\n`,
        owner: 'analyst',
        mode: 0o600,
      },
      ...(x.files || {}),
    },
  });
  return h;
}
/* the forensics bench: no network needed, only evidence. `disks` = { sdb: image } */
export function bench(w, { disks = {}, files = {}, ...x } = {}) {
  const own = Object.fromEntries(
    Object.entries(files).map(([p, v]) => [
      p.replace(/^~/, '/home/analyst'),
      { owner: 'analyst', group: 'analyst', ...(typeof v === 'string' ? { c: v } : v) },
    ]),
  );
  const h = w.addHost({
    name: 'bench',
    ip: '10.10.20.9',
    role: 'Your forensics bench',
    kind: 'you',
    os: 'TAyriBox forensics bench (Arch-style)',
    users: { analyst: { pass: 'analyst', groups: ['sudo', 'adm'] } },
    sudoers: ['analyst ALL=(ALL) NOPASSWD: ALL'],
    ...x,
    bin: [...FORENSIC_BIN, ...(x.bin || [])],
    files: own,
  });
  h.fs.mkdirp('/home/analyst/case');
  for (const p of h.fs.walk('/home/analyst')) Object.assign(h.fs.get(p), { owner: 'analyst', group: 'analyst' });
  h.fs.mkdirp('/mnt');
  for (const [n, d] of Object.entries(disks)) attachDisk(h, n, d.img || d, d.img ? d : {});
  return h;
}
/* every defended server trusts the SOC key through the "ops" account */
export const opsUser = { ops: { keys: [SOC_KEY], groups: ['sudo', 'adm'], gecos: 'Operations' } };
export const opsSudo = ['ops ALL=(ALL) NOPASSWD: ALL'];
export function shopHost(w, o = {}) {
  const site = new ShopSite(o.site);
  const h = w.addHost({
    name: o.name || 'web01',
    ips: o.ips || ['10.10.10.20'],
    dns: o.dns || ['shop.tayri.lab'],
    role: 'Web shop',
    os: 'Debian GNU/Linux 12',
    users: { ...(o.users || {}) },
    sudoers: o.sudoers,
    services: [{ name: 'ssh', ...(o.ssh || {}) }, { name: 'nginx', site }, ...(o.services || [])],
    bin: o.bin,
    files: { ...ShopSite.files(o.conf), ...(o.files || {}) },
  });
  h.site = site;
  site.reload(h);
  return h;
}
export function detectors(w) {
  w.rules = STOCK_RULES.map((r) => ({ ...r }));
  w.detector = new Detector(w);
}
/* honest background traffic, so defenders have to tell people from attackers */
export const CUSTOMERS = ['198.51.100.14', '198.51.100.27', '198.51.100.63', '198.51.100.88'];
export function customers(w, url = 'http://shop.tayri.lab', ms = 2600) {
  w.data.uptime = { ok: 0, bad: 0 };
  const P = [
    '/',
    '/products?category=bags',
    '/products?category=camp',
    '/reviews',
    '/search?q=rope',
    '/download?file=stove.txt',
  ];
  return w.every(ms, async () => {
    const r = await w.http(pick(CUSTOMERS), { url: url + pick(P) });
    r.status && r.status < 500 ? w.data.uptime.ok++ : w.data.uptime.bad++;
    w.emit('uptime');
  });
}
/* cron: runs every root job that calls a script, every `ms` */
export function cron(w, h, ms = 12000) {
  return w.every(ms, async () => {
    for (const f of [
      ...h.fs.list('/etc/cron.d').map((n) => '/etc/cron.d/' + n),
      ...h.fs.list('/var/spool/cron').map((n) => '/var/spool/cron/' + n),
    ])
      for (const l of h.fs.read(f).split('\n')) {
        const sys = f.startsWith('/etc');
        const m = l.match(sys ? /^\S+ \S+ \S+ \S+ \S+ (\S+) (.+)$/ : /^\S+ \S+ \S+ \S+ \S+ (.+)$/);
        if (!m || l[0] === '#') continue;
        const u = sys ? m[1] : f.split('/').pop(),
          cmd = sys ? m[2] : m[1];
        if (h.users[u]) {
          await w.run(h, u, cmd);
          w.log(h, 'sys', `CRON[${rand(3000, 9000)}]: (${u}) CMD (${cmd})`, { user: u, type: 'cron' });
          w.emit('cron', { host: h.name, user: u, cmd });
        }
      }
  });
}
export { PageSite, ShopSite };
