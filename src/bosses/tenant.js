import { soc, shopHost, detectors, customers, opsUser, opsSudo } from '../engine/kit.js';
import { rand } from '../engine/util.js';

const web = (f) => f.w.hosts.web01,
  KEY = 'KEY-tenant-0217',
  BIN = '/tmp/.X11-unix/agent',
  JOB = '/etc/cron.d/logrotate-daily',
  KEYS = '/home/backup/.ssh/authorized_keys';
const netOpen = (f) => web(f).fwAllows(f.s.ip, 22) && web(f).svc.ssh.active;
/* its four footholds: is it there, put it back, and what a defender sees */
const FEET = {
  agent: {
    label: 'A program',
    on: (f) => web(f).procs.some((p) => p.agent),
    plant: (f) => {
      const h = web(f),
        p = h.proc('www-data', `${BIN} --dial ${f.s.ip}:443`, { agent: true, cpu: 1.3 });
      h.conns.push({ pid: p.pid, local: `10.10.10.20:${rand(40000, 60000)}`, peer: `${f.s.ip}:443`, prog: 'agent' });
    },
  },
  job: {
    label: 'A cron job',
    on: (f) =>
      web(f)
        .fs.list('/etc/cron.d')
        .some((n) => /^[^#]*\.X11-unix\/agent/m.test(web(f).fs.read('/etc/cron.d/' + n))),
    plant: (f) => {
      web(f).fs.put(JOB, `# rotate logs\n* * * * * root ${BIN} --dial ${f.s.ip}:443\n`);
    },
  },
  key: {
    label: 'A login key',
    on: (f) => web(f).fs.read(KEYS).includes(KEY) && !!web(f).users.backup && !web(f).users.backup.nologin,
    plant: (f) => {
      const h = web(f);
      if (!h.users.backup) h.addUser('backup', { gecos: 'Backup' });
      h.users.backup.nologin = false;
      const old = h.fs.read(KEYS);
      if (!old.includes(KEY)) h.fs.put(KEYS, `${old}ssh-ed25519 ${KEY} root@far\n`, { owner: 'backup', mode: 0o600 });
    },
  },
  account: {
    label: 'An account',
    on: (f) => Object.values(web(f).users).some((u) => u.uid === 0 && u.name !== 'root' && !u.locked && !u.nologin),
    plant: (f) => {
      const h = web(f),
        n = ['sysop', 'daemon2', 'sys-update'][f.s.names++ % 3];
      if (h.users[n]) delete h.users[n];
      h.addUser(n, { uid: 0, home: '/var/lib/.' + n, pass: 'x' + rand(1e6, 1e9) });
      f.w.log(h, 'auth', `useradd[4419]: new user: name=${n}, uid=0`, {
        ip: f.s.ip,
        user: n,
        type: 'useradd',
        sev: 'high',
      });
    },
  },
};
const has = (f) => Object.keys(FEET).filter((k) => FEET[k].on(f));
const up = (f) => {
  const h = web(f);
  return h.svc.nginx.active && !h.isolated && h.fwAllows('198.51.100.14', 80);
};
const cmdi = (f) => !!web(f).site.vuln.cmdi && web(f).svc.nginx.active;
const WORD = { agent: 'its program', job: 'its cron job', key: 'its key', account: 'its account' };
/* who can bring back whom: cron starts the program; everything else needs a hand from outside */
function regrow(f) {
  const L = has(f),
    gone = Object.keys(FEET).filter((k) => !L.includes(k));
  if (!gone.length) return null;
  if (gone.includes('agent') && L.includes('job')) return 'agent';
  if ((L.includes('key') || L.includes('account')) && netOpen(f)) return gone.find((k) => k !== 'agent') || gone[0];
  return null;
}

export const TENANT = {
  id: 'tenant',
  track: 'Defense',
  name: 'The Tenant',
  line: 'It moved in months ago. It will not leave because you ask.',
  limit: 600,
  floor: 3,
  unit: 'customer files safe',
  time: 10,
  brief: [
    'Someone lives in your web server.',
    'The Tenant has four footholds in there. Take one away, and it uses the others to put it back, while it carries out customer files.',
    'Do not chase what you see first. Cut its road, find what feeds what, and take everything away at once.',
  ],
  goal: 'An intruder lives in **web01** (`ssh ops@web01`). Block its address, remove all four footholds so that none is left to restore the others, and close the hole in the shop it came in through. The shop must stay open for customers.',
  win: 'The rooms are empty. The locks are changed.',
  lose: {
    units: 'It took the customer files and left the lights on.',
    time: 'You ran out of night. It is still in there.',
  },
  board: (f) => {
    const L = has(f);
    return {
      title: 'Its footholds',
      cells: Object.entries(FEET).map(([k, v]) => ({
        id: k,
        label: f.level === 'beginner' || f.s.seen.has(k) ? v.label : 'Unknown',
        state: L.includes(k) ? 'foe' : 'gone',
      })),
    };
  },
  build(w, f) {
    f.s.names = rand(0, 2);
    f.s.seen = new Set();
    f.s.ip = `203.0.113.${rand(20, 90)}`;
    f.s.moves = 0;
    soc(w);
    const h = shopHost(w, {
      ips: ['10.10.10.20', '10.10.20.20'],
      users: { ...opsUser, backup: { keys: ['KEY-backup-server'], gecos: 'Backup' } },
      sudoers: opsSudo,
      conf: {
        unsafe_sql: 'no',
        escape_html: 'yes',
        check_invoice_owner: 'yes',
        safe_downloads: 'yes',
        ping_tool: 'on',
      },
      files: {
        '/etc/cron.d/logrotate': { c: '25 6 * * * root /usr/sbin/logrotate /etc/logrotate.conf\n' },
        [BIN]: { c: '\x7fELF agent', mode: 0o755 },
      },
    });
    detectors(w);
    customers(w);
    for (const k in FEET) FEET[k].plant(f);
    w.log(h, 'auth', `sshd[4410]: Accepted publickey for backup from ${f.s.ip} port 50122 ssh2`, {
      ip: f.s.ip,
      user: 'backup',
      type: 'ssh_ok',
      sev: 'info',
    });
    return {
      entry: { host: 'soc', user: 'analyst' },
      units: Array.from({ length: 12 }, (_, i) => ({
        id: 'file-' + (i + 1),
        label: `Customers ${String.fromCharCode(65 + i)}`,
      })),
    };
  },
  on(f) {
    const L = has(f);
    for (const k of f.s.last || []) if (!L.includes(k)) f.s.seen.add(k);
    f.s.last = L;
  },
  tick(f, dt) {
    const s = f.s,
      h = web(f),
      L = has(f);
    if (!up(f)) {
      if (f.every('shop', 14, dt))
        (f.fine(
          12,
          s.dark ? 'The shop is still closed.' : 'The shop is closed. Customers are leaving, and you are losing time.',
        ),
          (s.dark = true));
    } else f.rest('shop');
    if (f.over) return;
    if (L.includes('agent') && !h.isolated && f.every('take', 54, dt)) {
      f.lose(f.standing()[0], s.took ? '' : 'It is carrying out customer files through its program.');
      s.took = true;
      w0(f);
      if (f.over) return;
    }
    /* it notices that its address is blocked and finds another one, twice */
    if (!netOpen(f) && !h.isolated && f.at >= 1 && s.moves < 2 && f.every('hop', 95, dt)) {
      s.moves++;
      s.ip = `203.0.113.${rand(100, 250)}`;
      if (L.includes('key') || L.includes('account')) w0(f);
      f.react(
        `It has a new address: ${s.ip}. ${s.moves === 2 ? 'It paid for the last one.' : 'Blocking only buys time.'}`,
      );
    }
    if (f.at < 2 && f.every('regrow', 26, dt)) {
      const k = regrow(f);
      if (k) {
        FEET[k].plant(f);
        f.w.emit('fs', { host: 'web01' });
        if (k !== 'agent') w0(f);
        const by = k === 'agent' ? 'cron' : L.includes('key') ? 'its key' : 'its account';
        f.react(`It used ${by} to put ${WORD[k]} back.`);
      }
    }
    if (f.at === 2) {
      if (f.clocks.door > 36 && !s.knock) {
        s.knock = true;
        f.say('Someone is trying the ping tool in the shop.', 'warn');
      }
      if (f.every('door', 62, dt)) {
        s.knock = false;
        if (cmdi(f)) {
          FEET.agent.plant(f);
          FEET.job.plant(f);
          f.w.log(h, 'proc', `audit: EXECVE ppid=nginx uid=33 a0="sh" a1="-c" a2="ping -c 1 x; ${BIN}"`, {
            type: 'webcmd',
            sev: 'crit',
            user: 'www-data',
            ip: s.ip,
          });
          f.onHit('hurt', {});
          f.react('It came back in through the shop. Its program and its cron job are there again.', 'bad');
        }
      }
      if (has(f).includes('job') && !has(f).includes('agent') && f.every('regrow', 13, dt)) FEET.agent.plant(f);
    }
  },
  phases: [
    {
      do: 'Find the address it works from, and block it on **web01**. Customers come from `198.51.100.x`. It does not.',
      how: 'ssh ops@web01   then   ss -tnp   shows who the machine is talking to. Then   sudo ufw insert 1 deny from ADDRESS   and   sudo ufw status   If the firewall is off, open the doors you need before you switch it on:   sudo ufw allow 22   then   sudo ufw allow 80   then   sudo ufw enable',
      done: (f) => !web(f).fwAllows(f.s.ip, 22) || web(f).isolated,
    },
    {
      do: 'Remove all four footholds while its road is cut: the **cron job** that starts its program, the **program**, a strange **login key** and a second **administrator account**. Whatever you leave restores the rest.',
      how: "ls /etc/cron.d   and   sudo rm /etc/cron.d/NAME   then   sudo pkill -f agent   then   sudo sed -i '/tenant/d' /home/backup/.ssh/authorized_keys   then   awk -F: '$3 == 0' /etc/passwd   and   sudo userdel NAME",
      start: (f) => {
        f.rest('hop');
        f.rest('regrow');
        f.react('Its road is cut, and it knows. It is already looking for another one. Use the time.');
      },
      done: (f) => !has(f).length,
      land: 'Nothing of it is left inside. But the hole it came through is still open.',
    },
    {
      do: 'It came in through the **ping tool** of the shop. Switch the tool off in `/etc/shop/shop.conf` and restart nginx, with nothing of the intruder left on the machine.',
      how: "sudo sed -i 's/ping_tool = on/ping_tool = off/' /etc/shop/shop.conf   then   sudo systemctl restart nginx",
      start: (f) => {
        f.rest('door');
      },
      done: (f) => !cmdi(f) && !has(f).length && up(f),
    },
  ],
};
/* a visible trace in the logs every time it uses its road */
function w0(f) {
  const h = web(f);
  if (netOpen(f) && FEET.key.on(f))
    f.w.log(
      h,
      'auth',
      `sshd[${rand(3000, 9000)}]: Accepted publickey for backup from ${f.s.ip} port ${rand(40000, 60000)} ssh2`,
      { ip: f.s.ip, user: 'backup', type: 'ssh_ok', sev: 'info' },
    );
}
