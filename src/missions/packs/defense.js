import { soc, detectors, customers, opsUser, opsSudo, strong, shopHost, SOC_KEY } from '../../engine/kit.js';
import { sha256, pick, rand } from '../../engine/util.js';
import { flagFor, submitStep } from '../helpers.js';

const SOC = { entry: { host: 'soc', user: 'analyst' } };
const check =
  'Run labcheck. It lists anything that is still open, and gives you the flag when all is well. Then submit it.';

export const DEFENSE = [
  {
    id: 'def-brute',
    track: 'Defense',
    level: 2,
    time: 15,
    title: 'Ban password guessers automatically',
    brief: `Right now, someone is guessing SSH passwords on **web01**, one try after another. You could block that address by hand, but tomorrow there will be another one.\n\n**fail2ban** does it for you. It reads the login log, counts the failures from each address, and bans an address that fails too often. It is installed on web01 but switched off, and its limit is set far too high.\n\nThe balance matters: too strict, and you lock out a colleague who mistypes twice. You work from the SOC console and log in to web01 with \`ssh ops@web01\`.`,
    build(w) {
      const flag = (this._flag = flagFor('fail2ban'));
      const bad = (this._bad = `203.0.113.${rand(40, 220)}`);
      soc(w);
      const h = shopHost(w, {
        ips: ['10.10.10.20', '10.10.20.20'],
        users: { ...opsUser, deploy: { pass: strong() }, nora: { pass: strong() } },
        sudoers: opsSudo,
        services: [{ name: 'fail2ban', product: 'fail2ban', version: '1.0.2', active: false, enabled: false }],
        files: {
          '/etc/fail2ban/jail.local': {
            c: '[sshd]\nenabled = true\n# ban an address after this many failed logins\nmaxretry = 500\nbantime = 1h\n',
          },
        },
      });
      detectors(w);
      customers(w);
      const guess = (ip, u) => {
        if (w.reach(ip, '10.10.10.20', 22).state === 'open') h.sshAuth(u, { pass: 'guess' + rand(1, 9999) }, ip);
      };
      const t = Date.now() - 400000;
      for (let i = 0; i < 24; i++)
        w.log(
          h,
          'auth',
          `sshd[${3000 + i}]: Failed password for ${pick(['deploy', 'root'])} from ${bad} port ${41000 + i} ssh2`,
          { ip: bad, user: 'deploy', type: 'ssh_fail', sev: 'low', t: t + i * 9000 },
        );
      for (let i = 0; i < 2; i++)
        w.log(h, 'auth', `sshd[${3100 + i}]: Failed password for nora from 198.51.100.27 port ${42000 + i} ssh2`, {
          ip: '198.51.100.27',
          user: 'nora',
          type: 'ssh_fail',
          sev: 'low',
          t: t + 230000 + i * 4000,
        });
      w.log(h, 'auth', 'sshd[3103]: Accepted password for nora from 198.51.100.27 port 42007 ssh2', {
        ip: '198.51.100.27',
        user: 'nora',
        type: 'ssh_ok',
        t: t + 240000,
      });
      w.every(2500, () => {
        if (!h.fw.bans.has(bad)) guess(bad, 'deploy');
        else if ((w.data.slow = !w.data.slow)) guess(`203.0.113.${rand(221, 250)}`, 'deploy');
      });
      this._flagText = flag;
      return { ...SOC, siem: true };
    },
    audit(w) {
      const h = w.hosts.web01,
        n = +h.parseConf('/etc/fail2ban/jail.local').maxretry;
      return [
        [!!h.svc.fail2ban.active, 'fail2ban is running'],
        [n >= 3 && n <= 10, `an address is banned after 3 to 10 failures (now: ${n || '?'})`],
        [h.fw.bans.has(this._bad), 'the guessing address is banned'],
        [!h.fw.bans.has('198.51.100.27'), 'nora, who only mistyped, is not banned'],
        [h.sshConf.passwordauthentication === 'no', 'SSH accepts keys only, and was restarted'],
      ];
    },
    steps: [
      {
        do: 'Log in to web01 and count the failed logins per address in `/var/log/auth.log`. Which **address** is guessing passwords?',
        hint: `ssh ops@web01   then   sudo grep "Failed password" /var/log/auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn`,
        ask: {
          accept() {
            return this._bad;
          },
          why: 'The other address failed twice and then got in. That is a colleague with a typo, not an attack.',
          nope: 'It is the address with the highest count.',
        },
      },
      {
        do: 'Set the limit in `/etc/fail2ban/jail.local` to **5** failures.',
        hint: `sudo sed -i 's/maxretry = 500/maxretry = 5/' /etc/fail2ban/jail.local`,
        check: (p) => {
          const n = +p.host('web01').parseConf('/etc/fail2ban/jail.local').maxretry;
          return n >= 3 && n <= 10;
        },
      },
      {
        do: 'Start fail2ban, and set it to start by itself after a reboot.',
        hint: 'sudo systemctl enable --now fail2ban',
        check: (p) => p.host('web01').svc.fail2ban.active && p.host('web01').svc.fail2ban.enabled,
      },
      {
        do: 'Give it a few seconds, then ask fail2ban who it has banned.',
        hint: 'sudo fail2ban-client status sshd   Repeat it until the address appears in the banned list.',
        check: (p) => p.out(new RegExp(`Banned IP list:.*${p._mission._bad.replace(/\./g, '\\.')}`), /fail2ban-client/),
      },
      {
        do: 'New addresses are already taking over, each trying only once or twice to stay under your limit. Bans slow them down but do not end it. Turn off **password logins** completely, so there is nothing left to guess.',
        hint: `sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config   then   sudo systemctl restart ssh`,
        check: (p) => p.host('web01').sshConf.passwordauthentication === 'no',
      },
      submitStep('Check your work and submit the flag.', check),
    ],
  },
  {
    id: 'def-persist',
    track: 'Defense',
    level: 4,
    time: 20,
    title: 'Throw an intruder out for good',
    brief: `An attacker got into **web01** last night. The hole they came through is already closed, but they are still inside.\n\nIntruders expect to be found, so they leave themselves ways back in. That is called **persistence**. If you remove only what you see first, it comes back within seconds.\n\nThere are **four** things to find: a running program, whatever restarts it, a hidden administrator account, and a login key. Log in with \`ssh ops@web01\`.`,
    build(w) {
      const flag = (this._flag = flagFor('evicted'));
      const ip = (this._c2 = `203.0.113.${rand(20, 200)}`);
      soc(w);
      const h = shopHost(w, {
        ips: ['10.10.10.20', '10.10.20.20'],
        users: { ...opsUser, support: { uid: 0, home: '/var/lib/.support', pass: strong() } },
        sudoers: opsSudo,
        files: {
          '/etc/cron.d/man-db-sync': { c: '# do not remove\n* * * * * root /usr/local/lib/.sync.sh\n' },
          '/usr/local/lib/.sync.sh': {
            c: `#!/bin/bash\n# start the agent again if it is gone\n/usr/local/lib/.agent --connect ${ip}:443\n`,
            mode: 0o755,
          },
          '/etc/cron.d/logrotate': { c: '25 6 * * * root /usr/sbin/logrotate /etc/logrotate.conf\n' },
        },
      });
      h.fs.append('/home/ops/.ssh/authorized_keys', 'ssh-ed25519 KEY-visitor-7731 root@kali\n');
      detectors(w);
      customers(w);
      const alive = () => h.procs.some((p) => p.agent);
      const start = () => {
        const p = h.proc('root', `/usr/local/lib/.agent --connect ${ip}:443`, { agent: true, cpu: 1.1 });
        h.conns.push({ pid: p.pid, local: `10.10.10.20:${rand(40000, 60000)}`, peer: `${ip}:443`, prog: '.agent' });
        w.emit('net', { host: h.name });
      };
      start();
      w.on((e) => {
        if (e.type === 'kill' && e.proc.agent) w.data.killed = true;
      });
      this._alive = alive;
      w.every(5000, () => {
        if (alive()) return;
        const job = h.fs.list('/etc/cron.d').some((f) => /^[^#]*\.sync\.sh/m.test(h.fs.read('/etc/cron.d/' + f)));
        if (job && h.fs.get('/usr/local/lib/.sync.sh')) {
          start();
          w.data.back = true;
          w.log(h, 'sys', 'CRON[4471]: (root) CMD (/usr/local/lib/.sync.sh)', { user: 'root', type: 'cron' });
        }
      });
      return SOC;
    },
    audit(w) {
      const h = w.hosts.web01,
        keys = h.fs.read('/home/ops/.ssh/authorized_keys');
      return [
        [!this._alive(), `no program is connected to ${this._c2}`],
        [
          !h.fs.list('/etc/cron.d').some((f) => /^[^#]*\.sync\.sh/m.test(h.fs.read('/etc/cron.d/' + f))),
          'nothing starts it again',
        ],
        [Object.values(h.users).filter((u) => u.uid === 0).length === 1, 'root is the only administrator account'],
        [!/7731/.test(keys), 'the foreign SSH key is gone'],
        [keys.includes(SOC_KEY), 'your own SSH key still works'],
      ];
    },
    steps: [
      {
        do: 'Look at the open connections on web01. One program keeps a line open to an outside machine that is not a customer or your console. What is the outside **IP address**?',
        hint: 'ssh ops@web01   then   sudo ss -tnp   Look for a program that is not sshd.',
        ask: {
          accept() {
            return [this._c2, `${this._c2}:443`];
          },
          why: 'It uses port 443 so that it looks like ordinary web traffic.',
          nope: 'Read the "Peer Address" of the line whose process is not sshd.',
        },
      },
      {
        do: 'Stop that program. Then wait a few seconds and look again.',
        hint: 'The pid is on the same line: sudo kill PID   then   sudo ss -tnp   It comes back with a new number.',
        check: (p) => p.w.data.killed,
      },
      {
        do: 'It came back, so something restarts it. Scheduled jobs are the usual suspect. Remove the job, and then stop the program for the last time.',
        hint: 'cat /etc/cron.d/*   shows the jobs. sudo rm /etc/cron.d/man-db-sync   then   sudo pkill -f .agent',
        check: (p) => {
          const m = p._mission,
            h = p.host('web01');
          return (
            p.w.data.killed &&
            !m._alive() &&
            !h.fs.list('/etc/cron.d').some((f) => /^[^#]*\.sync\.sh/m.test(h.fs.read('/etc/cron.d/' + f)))
          );
        },
      },
      {
        do: 'Every account with user number **0** is an administrator, whatever it is called. There should be only one, root. Find the other and delete it.',
        hint: `awk -F: '$3 == 0 {print $1}' /etc/passwd   then   sudo userdel -r NAME`,
        check: (p) => Object.values(p.host('web01').users).filter((u) => u.uid === 0).length === 1,
      },
      {
        do: 'Last one: the attacker added their own key to the `ops` account, so they can log in without a password. Remove that line, and keep yours.',
        hint: `cat ~/.ssh/authorized_keys   Yours is KEY-soc. Then: sed -i '/kali/d' ~/.ssh/authorized_keys`,
        check: (p) => {
          const k = p.file('web01', '/home/ops/.ssh/authorized_keys');
          return !/7731/.test(k) && k.includes(SOC_KEY);
        },
      },
      submitStep('Check that nothing is left, and submit the flag.', check),
    ],
  },
  {
    id: 'def-ransom',
    track: 'Defense',
    level: 3,
    time: 18,
    title: 'Stop ransomware and get the files back',
    brief: `**Ransomware** encrypts files and demands money for the key. It is happening now: files on the server **files01** are being locked one by one.\n\nThe order in which you act matters. First cut the source off from the network, because every second costs files. Then see what is lost. Then restore, but only from a backup you have **checked**, because the newest backup may already contain locked files.\n\nYou work from the SOC console. \`isolate HOST\` cuts a machine off, and \`ssh ops@files01\` gets you onto the file server.`,
    build(w) {
      const flag = (this._flag = flagFor('recovered'));
      const src = (this._src = pick(['ws04', 'ws07', 'ws11'])),
        who = pick(['dana', 'oleg', 'priya']);
      soc(w);
      const names = [
        'budget.xlsx',
        'contracts.docx',
        'customers.csv',
        'designs.svg',
        'invoices.xlsx',
        'minutes.docx',
        'payroll.xlsx',
        'plan.docx',
        'prices.csv',
        'roadmap.docx',
      ];
      const body = Object.fromEntries(names.map((n) => [n, `${n}\nrecord ${rand(10000, 99999)}\n`]));
      this._body = body;
      const lock = (n) => `LOCKED ${sha256(n + this._flag)}\n`;
      const files = {};
      const day = (d, bad) => {
        const L = names.map((n) => [n, bad.includes(n)]);
        L.forEach(([n, b]) => (files[`/backup/${d}/${n}`] = b ? lock(n) : body[n]));
        files[`/backup/${d}/SHA256SUMS`] = names.map((n) => `${sha256(body[n])}  ${n}`).join('\n') + '\n';
      };
      const DAYS = (this._days = pick([
        ['monday', 'tuesday', 'wednesday'],
        ['tuesday', 'wednesday', 'thursday'],
      ]));
      day(DAYS[0], []);
      day(DAYS[1], []);
      day(DAYS[2], names.slice(2, 6));
      names.forEach((n) => (files[`/srv/share/${n}`] = body[n]));
      const h = w.addHost({
        name: 'files01',
        ips: ['10.10.10.30', '10.10.20.30'],
        dns: ['files.tayri.lab'],
        role: 'File server',
        users: { ...opsUser },
        sudoers: opsSudo,
        services: [{ name: 'ssh' }, { name: 'smb', port: 445, product: 'Samba', version: '4.17.12' }],
        files,
      });
      ['ws04', 'ws07', 'ws11'].forEach((n) =>
        w.addHost({ name: n, ip: `10.10.20.${70 + +n.slice(2)}`, role: 'Office computer', services: [] }),
      );
      detectors(w);
      const ip = w.hosts[src].ips[0];
      const others = ['ws04', 'ws07', 'ws11'].filter((n) => n !== src);
      let k = 0;
      for (const n of others)
        w.log(h, 'sys', `smbd: open plan.docx by ${n} (${w.hosts[n].ips[0]})`, {
          type: 'share',
          ip: w.hosts[n].ips[0],
        });
      const hit = () => {
        if (w.hosts[src].isolated || h.isolated || w.data.stopped) {
          w.data.stopped = true;
          return;
        }
        const n = names[k];
        if (!n || !h.fs.get('/srv/share/' + n)) {
          if (n) k++;
          return;
        }
        h.fs.rm('/srv/share/' + n);
        h.fs.put(`/srv/share/${n}.locked`, lock(n));
        if (!k) h.fs.put('/srv/share/README-PAY-US.txt', 'Your files are locked. Send 3 coins to get them back.\n');
        k++;
        w.log(h, 'sys', `smbd: rename ${n} -> ${n}.locked by ${who} on ${src} (${ip})`, {
          type: 'encrypt',
          ip,
          user: who,
          sev: 'high',
        });
      };
      hit();
      hit();
      hit();
      w.every(8000, hit);
      return { ...SOC, siem: true };
    },
    audit(w) {
      const h = w.hosts.files01,
        B = Object.entries(this._body);
      return [
        [!!w.hosts[this._src].isolated, `${this._src} is cut off from the network`],
        [!h.fs.list('/srv/share').some((f) => /\.locked$/.test(f)), 'no locked files are left in /srv/share'],
        [B.every(([n, c]) => h.fs.read('/srv/share/' + n) === c), 'all 10 files are back with their right content'],
      ];
    },
    steps: [
      {
        do: 'Find the machine that is locking the files. Open the **Log Search** window on workspace 2 (**Alt+2**) and search for `type:encrypt`. Which **computer name** does it come from?',
        hint: 'Each line ends with "by USER on COMPUTER". From the terminal: ssh ops@files01 "sudo grep locked /var/log/syslog"',
        ask: {
          accept() {
            const w = this._w;
            return [this._src, w?.hosts[this._src].ips[0]].filter(Boolean);
          },
          why: 'Now be quick: it is still going.',
          nope: 'It looks like ws and two digits, near the end of each line.',
        },
      },
      {
        do: 'Cut that computer off from the network. Do not switch it off: its memory is evidence.',
        hint: 'On the soc console: sudo isolate COMPUTER',
        check: (p) => !!p.host(p._mission._src).isolated,
      },
      {
        do: 'Log in to files01 and look at the damage in `/srv/share`.',
        hint: 'ssh ops@files01   then   ls /srv/share',
        check: (p) => p.out(/\.locked/, /ls.*srv\/share|^ls/),
      },
      {
        do: 'The backups are in `/backup`, one folder per day, each with a list of correct fingerprints. Check them. Which **day** is the newest backup that is completely intact?',
        hint: 'cd /backup/monday   then   sha256sum -c SHA256SUMS   and the same for the other days (ls /backup). Any FAILED line means that backup is spoiled.',
        ask: {
          accept() {
            return this._days[1];
          },
          why: 'The last backup ran while files were already being locked, so it saved locked files.',
          nope: 'You need the latest day on which every single file says OK.',
        },
      },
      {
        do: 'Remove the locked files and copy the good backup into the share.',
        hint: 'sudo rm /srv/share/*.locked   then   sudo cp /backup/DAY/* /srv/share/',
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(1)
            .every((r) => r[0]),
      },
      submitStep('Check the result and submit the flag.', check),
    ],
  },
];
{
  const m = DEFENSE.find((q) => q.id === 'def-ransom'),
    b = m.build;
  m.build = function (w) {
    this._w = w;
    return b.call(this, w);
  };
}
