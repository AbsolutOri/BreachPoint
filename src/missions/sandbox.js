import {
  newWorld,
  attacker,
  soc,
  shopHost,
  detectors,
  customers,
  opsUser,
  opsSudo,
  strong,
  mkFlag,
} from '../engine/kit.js';
import { pick, rand } from '../engine/util.js';

/* TAyriBox free-play: a full network you can poke at with no fixed steps.
   Flags are hidden across the hosts; a scoreboard tracks what you find. */
export function buildSandbox() {
  const w = newWorld({ speed: 1 });
  const you = attacker(w);
  const flags = {};
  const F = (k) => (flags[k] = mkFlag());

  const shop = shopHost(w, {
    name: 'web01',
    ips: ['10.10.10.20'],
    dns: ['shop.tayri.lab'],
    users: { deploy: { pass: 'dragon2025', groups: ['sudo'], gecos: 'Deploy' } },
    sudoers: ['deploy ALL=(ALL) NOPASSWD: /usr/bin/find'],
    site: {
      users: [
        { name: 'admin', pass: 'autumn2025', role: 'admin' },
        { name: 'nora', pass: 'sunshine1', role: 'customer' },
      ],
      secret: `web admin area: ${F('web-admin')}`,
      backup: `internal: the deploy ssh password is dragon2025\n${F('web-backup')}\n`,
      invoiceFlag: F('web-invoice'),
    },
    conf: {},
    files: {
      '/home/deploy/user.txt': { c: `${F('web-user')}\n`, owner: 'deploy' },
      '/home/deploy/todo.txt': {
        c: 'Ask mira to change the password on files.tayri.lab. The one in use now is in every wordlist.\n',
        owner: 'deploy',
      },
      '/root/root.txt': { c: `${F('web-root')}\n`, owner: 'root', mode: 0o600 },
    },
  });

  const files = w.addHost({
    name: 'files01',
    ips: ['10.10.10.30'],
    dns: ['files.tayri.lab'],
    role: 'File server',
    users: { mira: { pass: pick(['password1', 'dragon123', 'welcome2025']), groups: ['sudo'] } },
    services: [{ name: 'ssh' }],
    sudoers: ['mira ALL=(ALL) NOPASSWD: ALL'],
    files: {
      '/srv/share/passwords.old': {
        c: `old accounts\nadmin:autumn2025\nbackup-svc:${pick(['monkey123', 'letmein2024'])}\n`,
        mode: 0o644,
        owner: 'mira',
      },
      '/home/mira/notes.txt': {
        c: `${F('files-user')}\nTODO: stop leaving passwords.old world-readable in /srv/share\n`,
        owner: 'mira',
      },
      '/root/root.txt': { c: `${F('files-root')}\n`, owner: 'root', mode: 0o600 },
      '/root/restore.txt': {
        c: 'To restore the database, log in to it with:\n  ssh -i /root/.ssh/db_key dba@db01\n',
        owner: 'root',
        mode: 0o600,
      },
      '/root/.ssh/db_key': {
        c: '-----BEGIN OPENSSH PRIVATE KEY-----\nKEY-files01-restore\n-----END OPENSSH PRIVATE KEY-----\n',
        owner: 'root',
        mode: 0o600,
      },
    },
  });

  const db = w.addHost({
    name: 'db01',
    ips: ['10.10.10.40'],
    role: 'Database',
    services: [{ name: 'ssh' }, { name: 'mysql', port: 3306, product: 'MySQL', version: '8.0.35', bind: '0.0.0.0' }],
    users: { dba: { pass: strong(), keys: ['KEY-files01-restore root@files01'], groups: ['sudo'] } },
    sudoers: ['dba ALL=(ALL) NOPASSWD: ALL'],
    files: { '/root/flag.txt': { c: `${F('db-root')}\n`, owner: 'root', mode: 0o600 } },
  });

  /* zone + whois flavor so dig/whois do something */
  w.zone = {
    'tayri.lab': [
      ['NS', 'ns1.tayri.lab'],
      ['MX', 'mail.tayri.lab'],
      ['TXT', 'tayri-verify=do-not-scan-outside-lab'],
    ],
    'shop.tayri.lab': [['A', '10.10.10.20']],
    'files.tayri.lab': [['A', '10.10.10.30']],
    'secret.tayri.lab': [['A', '10.10.10.40']],
  };
  w.axfr = true;
  w.whois = {
    'tayri.lab':
      'Domain: tayri.lab\nRegistrant: Tayri Gear (simulated)\nName Server: ns1.tayri.lab\nNote: this is a self-contained training domain',
  };

  detectors(w);
  customers(w);
  const allFlags = Object.values(flags);
  w.scoreTargets = [
    { host: 'web01', name: 'Web: admin area (SQL injection)', flag: flags['web-admin'] },
    { host: 'web01', name: 'Web: hidden backup', flag: flags['web-backup'] },
    { host: 'web01', name: 'Web: invoice leak (IDOR)', flag: flags['web-invoice'] },
    { host: 'web01', name: 'Web: deploy user shell', flag: flags['web-user'] },
    { host: 'web01', name: 'Web: root on web01', flag: flags['web-root'] },
    { host: 'files01', name: 'Files: mira login', flag: flags['files-user'] },
    { host: 'files01', name: 'Files: root on files01', flag: flags['files-root'] },
    { host: 'db01', name: 'DB: root on db01', flag: flags['db-root'] },
  ];
  return { w, entry: { host: 'tayri', user: 'learner' }, flags: allFlags, targets: w.scoreTargets };
}
