import { attacker, soc, shopHost, detectors, customers, opsUser, opsSudo, SOC_KEY } from '../engine/kit.js';
import { INTRUDER, OLD, nightAt, dayOf, archivePass, unpackHome } from './case.js';

/* One company network, rebuilt for every chapter from the case file.
   What the player already did decides what is still open. */
export const YOUR_KEY = 'KEY-learner';
export const MIRA_KEY = 'KEY-mira-sync';
export const IMPLANT = '/etc/cron.d/logrotate-2';
export const SCRIPT = '/root/.cache/.sync';
export const STAGE = '/srv/share/.stage';
const keyFile = (id) => `-----BEGIN OPENSSH PRIVATE KEY-----\n${id}\n-----END OPENSSH PRIVATE KEY-----\n`;
const f = (c, owner = 'root', mode = 0o644) => ({ c, owner, group: owner, mode });

export function buildNetwork(w, c, { seat = 'learner', ops = false, scars = false } = {}) {
  const X = c.facts,
    night = c.night;
  const me = seat === 'learner' ? attacker(w) : soc(w);
  const opsAccess = ops ? { ops: { ...opsUser.ops, keys: [SOC_KEY, YOUR_KEY] } } : { ...opsUser };

  /* web01: the shop. The first way in, and where the intruder hides. */
  const implant = c.choices.implant !== 'pull' && !(scars && night?.closed?.implant);
  const web = shopHost(w, {
    name: 'web01',
    ips: ['10.10.10.20', '10.10.20.20'],
    users: { ...opsAccess, deploy: { pass: X.deployPw, groups: ['adm'], gecos: 'Jonas, releases' } },
    sudoers: [...opsSudo, 'deploy ALL=(ALL) NOPASSWD: /usr/bin/find'],
    site: {
      users: [
        { name: 'admin', pass: X.miraPw + 'a', role: 'admin' },
        { name: 'nora', pass: X.miraPw + 'n', role: 'customer' },
        { name: 'jonas', pass: X.miraPw + 'j', role: 'customer' },
        { name: 'support', pass: X.supportPw, role: 'admin' },
      ],
      secret:
        'Saved note on this account: "web01 does the pulling now. Same hour every night, 02:17. Leave the shop alone while it runs."',
      backup: `Release notes, web01\n\nThe deploy password is back to the simple one, a word and the year, until the\nrelease is out. I will change it after. Please do not tell Mira.\n\nJonas\n`,
    },
    files: {
      '/home/deploy/todo.txt': f(
        '- release 4.2\n- change the deploy password (again)\n- ask who added the second logrotate job, it was not me\n',
        'deploy',
      ),
      '/srv/orders/today.csv': f('order,customer,card,total\n', 'root', 0o640),
      ...(implant
        ? {
            [IMPLANT]: f(`17 2 * * * root ${SCRIPT}\n`),
            [SCRIPT]: f(
              `#!/bin/bash\n# collect the day, hand it on, leave nothing here\ntar czf /tmp/.o.tgz /srv/orders\nscp -i /root/.cache/id_sync /tmp/.o.tgz mira@files01:${STAGE}/\nrm /tmp/.o.tgz\n`,
              'root',
              0o700,
            ),
            '/root/.cache/id_sync': f(keyFile(MIRA_KEY), 'root', 0o600),
          }
        : {}),
    },
  });

  /* files01: where the stolen orders pile up */
  const keyOpen = c.choices.mira !== 'lock' && !(scars && night?.closed?.key);
  const files = w.addHost({
    name: 'files01',
    ips: ['10.10.10.30', '10.10.20.30'],
    dns: ['files.tayri.lab'],
    role: 'File server',
    services: [{ name: 'ssh' }],
    users: {
      ...opsAccess,
      mira: {
        pass: X.miraPw,
        groups: ['adm'],
        gecos: 'Mira, file server',
        keys: ['KEY-mira-laptop', ...(keyOpen ? [MIRA_KEY] : [])],
      },
    },
    sudoers: opsSudo,
    files: {
      '/home/mira/rota.txt': f(
        `On call, file server\n\n${dayOf(c, 6)} to ${dayOf(c, 4)}   MIRA AWAY. No laptop, no phone. Nora covers.\nOther nights             Mira, from home, daytime only.\n`,
        'mira',
      ),
      '/home/mira/inbox.txt': f(
        'From: Jonas\nDid you set up a sync from web01 to your box? I see jobs in the log.\n\nFrom: Mira\nNo. I thought that was yours.\n',
        'mira',
      ),
      '/srv/share/README.txt': f('Shared files. Ask Mira for a folder.\n', 'mira'),
      [STAGE + '/note.txt']: f(
        `seven, eight, all here. one to go.\nlast pull tonight, same hour. then wipe this box and web01.\nbuyer wants them locked. pass is the shop one, a dash, then the hour as 4 digits.\n-- hush\n`,
        'mira',
      ),
      [STAGE + '/orders-n7.enc']: f(X.archives[7], 'mira'),
      [STAGE + '/orders-n8.enc']: f(X.archives[8], 'mira'),
    },
  });
  files.fs.get('/home/mira').mode = 0o750;

  const db = w.addHost({
    name: 'db01',
    ips: ['10.10.10.40'],
    role: 'Database',
    services: [
      { name: 'ssh', passwords: 'no' },
      { name: 'mysql', port: 3306, product: 'MySQL', version: '8.0.35', bind: '127.0.0.1' },
    ],
    users: { ...opsUser },
  });

  /* old01: on nobody's list, and it only talks to files01 */
  const old = w.addHost({
    name: 'old01',
    ips: [OLD],
    role: 'Not on the list',
    os: 'Debian GNU/Linux 9',
    services: [{ name: 'ssh', version: '7.4p1' }],
    users: { ecrane: { pass: X.supportPw, gecos: 'Elias Crane, systems' } },
    sudoers: ['ecrane ALL=(ALL) NOPASSWD: ALL'],
    files: {
      '/home/ecrane/.hush/log.txt': f(
        `support on the shop is me. deploy was open, thank you jonas.\nmira's sync key works on files01, so it will look like mira.\nn1 ok  n2 ok  n3 ok  n4 ok  n5 ok  n6 ok  n7 ok  n8 ok\nn9 tonight, then done.\n`,
        'ecrane',
        0o600,
      ),
      '/home/ecrane/.hush/draft.txt': f(
        `To: the buyer\n\nNine nights of orders, names and cards, one price.\n\nI told them three times to switch this machine off. They closed the ticket\nand let me go instead. It is still on. That is how you are getting this.\n\nE.C.\n`,
        'ecrane',
        0o600,
      ),
      '/home/ecrane/handover.txt': f(
        `old01 handover\n1. Move the backups to files01. Done.\n2. Remove my accounts. Asked twice.\n3. SWITCH THIS MACHINE OFF. Asked three times.\n`,
        'ecrane',
      ),
    },
  });
  Object.assign(old.fw, {
    on: true,
    def: 'deny',
    touched: true,
    rules: [{ act: 'allow', port: '22', from: '10.10.10.30' }],
  });
  old.fs.get('/home/ecrane/.hush').owner = 'ecrane';
  old.fs.get('/home/ecrane/.hush').mode = 0o700;
  delete w.dns.old01; /* nobody remembers its name */

  history(w, c, { web, files, old });

  /* the state the ninth night left behind */
  if (scars && night) {
    if (night.closed.deploy === 'password-off') {
      web.fs.put(
        '/etc/ssh/sshd_config',
        web.fs.read('/etc/ssh/sshd_config').replace('PasswordAuthentication yes', 'PasswordAuthentication no'),
      );
      web.startSvc('ssh');
    }
    if (night.closed.deploy === 'locked') {
      web.users.deploy.locked = true;
      web.syncUsers();
    }
    if (night.closed.deploy === 'changed') {
      web.users.deploy.pass = X.miraPw + 'd';
      web.syncUsers();
    }
    if (night.closed.deploy === 'sudo')
      web.fs.put('/etc/sudoers', web.fs.read('/etc/sudoers').replace(/^deploy .*\n/m, ''));
    if (night.lost.includes('web')) {
      web.addUser('support', { uid: 0 });
      w.log(web, 'auth', 'useradd[4410]: new user: name=support, uid=0', {
        ip: INTRUDER,
        user: 'support',
        type: 'useradd',
        sev: 'high',
      });
    }
  }
  unpackHome(c, me, seat === 'learner' ? 'learner' : 'analyst');
  return {
    me,
    web,
    files,
    db,
    old,
    live() {
      detectors(w);
      customers(w);
    },
  };
}

/* eight nights of real log lines, so the same story can be read from any machine */
function history(w, c, { web, files, old }) {
  const ssh = (h, user, ip, t, how) =>
    w.log(
      h,
      'auth',
      `sshd[${2000 + (t % 7000)}]: Accepted ${how} for ${user} from ${ip} port ${30000 + (t % 20000)} ssh2`,
      { ip, user, type: 'ssh_ok', sev: 'info', t },
    );
  const rows = [];
  const at = (t, fn) => rows.push([t, fn]);
  const first = nightAt(c, 1) - 26 * 3600000;
  at(first, (t) =>
    w.log(files, 'sys', `vpn: session opened for ecrane from ${INTRUDER}, routed to ${OLD}`, {
      ip: INTRUDER,
      user: 'ecrane',
      type: 'vpn',
      sev: 'info',
      t,
    }),
  );
  for (let k = 0; k < 9; k++)
    at(first + 900000 + k * 4000, (t) =>
      w.log(web, 'auth', `sshd[1811]: Failed password for deploy from ${INTRUDER} port 40112 ssh2`, {
        ip: INTRUDER,
        user: 'deploy',
        type: 'ssh_fail',
        sev: 'low',
        t,
      }),
    );
  for (let n = 1; n <= 8; n++) {
    at(nightAt(c, n), (t) => ssh(web, 'deploy', INTRUDER, t, 'password'));
    at(nightAt(c, n, 140), (t) => ssh(files, 'mira', OLD, t, 'publickey'));
    const day = nightAt(c, n) + 7.4 * 3600000;
    at(day, (t) => ssh(web, 'deploy', '10.10.20.42', t, 'password'));
    if (n < 3 || n > 5) at(day + 1500000, (t) => ssh(files, 'mira', '10.10.20.41', t, 'publickey'));
    if (c.choices.implant === 'watch')
      at(nightAt(c, n, 65), (t) =>
        w.log(web, 'proc', `audit: EXECVE uid=0 a0="${SCRIPT}" reports to ${OLD}:22`, {
          user: 'root',
          type: 'beacon',
          sev: 'med',
          t,
          ip: OLD,
        }),
      );
  }
  rows
    .filter(([t]) => t < c.start)
    .sort((a, b) => a[0] - b[0])
    .forEach(([t, fn]) => fn(t));
  void old;
}
void archivePass;
