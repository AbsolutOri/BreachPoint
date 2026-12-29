import { attacker, shopHost, cron, strong, weak } from '../engine/kit.js';
import { START } from '../missions/helpers.js';

const web = (f) => f.w.hosts.web01,
  mine = (f, ip) => f.s.ips.has(ip);
const DOORS = {
  sqli: { label: 'Product page', key: 'unsafe_sql', shut: 'no' },
  lfi: { label: 'Manual download', key: 'safe_downloads', shut: 'yes' },
  cmdi: { label: 'Ping tool', key: 'ping_tool', shut: 'off' },
};
const inside = (f) => web(f).procs.filter((p) => (p.src && mine(f, p.src)) || /^bash -i >&/.test(p.cmd));
const open = (f) => f.units.filter((u) => u.state !== 'lost');
function shut(f, id, line) {
  const u = f.units.find((x) => x.id === id);
  if (!u || u.state === 'lost' || open(f).length < 2) return false;
  u.state = 'lost';
  const h = web(f),
    p = '/etc/shop/shop.conf',
    d = DOORS[id];
  h.fs.put(p, h.fs.read(p).replace(new RegExp(`^${d.key} = .*$`, 'm'), `${d.key} = ${d.shut}`));
  h.startSvc('nginx');
  f.react(line);
  return true;
}
function drop(f) {
  const L = inside(f);
  L.forEach((p) => web(f).kill(p.pid));
  return L.length;
}
const SPARE = '/root/.ssh/authorized_keys',
  spare = (f) => web(f).fs.read(SPARE).includes('KEY-warden');
const locked = (f) => {
  const u = web(f).users.warden;
  return !u || u.locked || u.nologin;
};
const there = (f) => web(f).procs.includes(f.s.guard);
function guard(f, as = 'warden') {
  const h = web(f);
  f.s.guard = h.proc(as, `sshd: ${as}@pts/7`, { src: '10.10.10.9' });
  h.conns.push({ pid: f.s.guard.pid, local: '10.10.10.20:22', peer: '10.10.10.9:50122', prog: 'sshd' });
}

/* The Warden watches the logs of its own server. Loud things raise the trace; at 60 it acts, at 100 you are out. */
const cutSudo = (f) => {
  f.s.sudoCut = true;
  const p = '/etc/sudoers',
    h = web(f);
  h.fs.put(p, h.fs.read(p).replace(/^deploy.*\n/m, ''));
  f.react(
    'It noticed deploy, and took its sudo rights away. Look for another way up. Something on this machine runs as root by itself.',
  );
  return true;
};
export const WARDEN = {
  id: 'warden',
  track: 'Attack',
  name: 'The Warden',
  line: 'It reads every line you leave behind.',
  limit: 600,
  floor: null,
  unit: 'doors open',
  time: 10,
  brief: [
    'This server has a guard, and it is awake.',
    'The Warden reads its logs while you work. Every scan, every wrong password, every strange request brings it closer to you.',
    'It shuts the doors you use. So choose well, move quietly, and take the server away from it before it takes you.',
  ],
  goal: 'Take `shop.tayri.lab` from its guard: get a shell on it, become root, then throw the account **warden** out for good. Being loud raises the trace, and at 100 it is over. `newip` gives you a new address when it blocks yours.',
  win: 'The Warden is locked out of its own server.',
  lose: { trace: 'It found you. The line is dead.', time: 'It closed the last gap while you were still thinking.' },
  grade: (f) => (f.s.peak < 40 ? 'Untouched' : f.s.peak < 75 ? 'Clean' : 'Scarred'),
  build(w, f) {
    const pw = (f.s.pw = weak());
    attacker(w);
    f.s.ips = new Set(['10.10.14.5']);
    f.s.trace = 0;
    f.s.peak = 0;
    f.s.noise = 0;
    f.meter = { label: 'Trace', v: 0 };
    const h = shopHost(w, {
      ips: ['10.10.10.20'],
      users: {
        deploy: { pass: pw, gecos: 'Deploy' },
        warden: { pass: strong(), groups: ['sudo', 'adm'], gecos: 'Guard' },
      },
      sudoers: ['deploy ALL=(ALL) NOPASSWD: /usr/bin/find'],
      site: {
        users: [
          { name: 'admin', pass: strong(), role: 'admin' },
          { name: 'deploy', pass: pw, role: 'staff' },
        ],
        openPing: true,
        secret: '-',
        comment: 'staff tools: /admin/ping',
      },
      conf: { dbPass: pw },
      files: {
        '/etc/cron.d/backup': { c: '* * * * * root /opt/backup.sh\n' },
        [SPARE]: { c: 'ssh-ed25519 KEY-warden warden@guardroom\n', mode: 0o600 },
        '/opt/backup.sh': {
          c: '#!/bin/bash\ntar czf /var/backups/shop.tgz /var/www/shop\n',
          owner: 'root',
          mode: 0o777,
        },
      },
    });
    cron(w, h, 12000);
    guard(f);
    return { entry: START.entry, units: Object.entries(DOORS).map(([id, d]) => ({ id, label: d.label })) };
  },
  on(f, e) {
    const s = f.s;
    if (e.type === 'hosts') f.w.hosts.tayri.ips.forEach((i) => s.ips.add(i));
    if (e.type === 'priv' && e.host === 'web01' && e.user === 'root') s.root = true;
    if (e.type === 'login' && e.host === 'web01' && e.user === 'root' && mine(f, e.src)) s.root = true;
    if (e.type !== 'log' || e.ev.host !== 'web01') return;
    const v = e.ev,
      p = decodeURIComponent((v.path || '').replace(/%(?![0-9a-f]{2})/gi, '%25').replace(/\+/g, ' '));
    let n = 0;
    if (v.type === 'http' && mine(f, v.ip)) {
      if (/union\s+select|'/i.test(p)) {
        n = 9;
        s.used = 'sqli';
      } else if (/\.\.\//.test(p)) {
        n = 9;
        s.used = 'lfi';
      } else if (v.status === 404) n = 2;
    } else if (v.type === 'webcmd') {
      n = 11;
      s.used = 'cmdi';
    } else if (v.type === 'scan' && mine(f, v.ip)) n = Math.min(20, 3 + 2 * (v.noise || 1));
    else if (v.type === 'ssh_ok' && mine(f, v.ip)) n = 6;
    else if (['sudo_fail', 'su_fail'].includes(v.type)) n = 5;
    else if (v.type === 'privesc') n = 9;
    else if (v.type === 'ssh_fail' && mine(f, v.ip)) {
      n = 4;
      const c = (s.fails ??= {});
      c[v.ip] = (c[v.ip] || 0) + 1;
      if (c[v.ip] === 6) {
        web(f).fw.bans.add(v.ip);
        f.react('Six wrong passwords. It blocked your address. `newip` gets you another one.'.replace(/`/g, ''));
      }
    }
    s.noise += n;
  },
  tick(f, dt) {
    const s = f.s,
      add = Math.min(s.noise, 14) * (0.55 + 0.45 * f.speed);
    s.noise = 0;
    s.trace = Math.max(0, Math.min(100, s.trace + add - 0.45 * dt));
    s.peak = Math.max(s.peak, s.trace);
    f.meter.v = s.trace;
    for (const u of f.units) if (u.state !== 'lost') u.state = u.id === s.used && s.trace > 30 ? 'hurt' : 'ok';
    if (s.trace >= 100) return f.end(false, 'trace');
    if (s.trace >= 60) {
      const hit =
        f.at === 0
          ? s.used &&
            shut(
              f,
              s.used,
              `It saw what you did and shut that door. ${open(f).length === 1 ? 'One is left.' : `${open(f).length} are left.`}`,
            )
          : f.at === 1 && !s.sudoCut
            ? cutSudo(f)
            : drop(f) && (f.react('It cut your session. Get back in.'), true);
      s.trace -= hit ? 28 : 12;
      if (hit) f.onHit('hurt', {});
      else if (!s.close) {
        s.close = true;
        f.say('It is very close now. Be quiet for a moment.', 'warn');
      }
    }
    if (f.at === 0 && f.every('round', 85, dt)) {
      const L = open(f);
      const u = L.find((x) => x.id !== s.used) || L[0];
      shut(
        f,
        u.id,
        `The Warden makes its rounds. ${u.label}: shut. ${L.length - 1 === 1 ? 'One door is left.' : `${L.length - 1} doors are left.`}`,
      );
    }
    /* a login at this hour looks wrong to it; whoever is quick is root by then */
    if (f.at === 1 && !s.sudoCut && inside(f).length && f.every('look', 26, dt)) cutSudo(f);
    if (f.at >= 2) {
      if (f.at === 2 && !there(f) && !locked(f) && f.every('return', 8, dt)) {
        guard(f);
        f.react('It logged in again. As long as the account works, it comes back.');
      }
      if (f.at === 3 && !there(f) && spare(f) && f.every('return', 9, dt)) {
        guard(f, 'root');
        f.react('The key still fits. It is back.');
      }
      if (there(f)) {
        if (f.clocks.purge > 52 && !s.near) {
          s.near = true;
          f.say('It is about to cut you off. Kill its session.', 'warn');
        }
        if (f.every('purge', 74, dt)) {
          s.near = false;
          f.rest('purge', 20);
          if (drop(f)) {
            s.trace += 15;
            f.onHit('hurt', {});
            f.react('It threw you out. The way in still works. Come back.', 'bad');
          }
        }
      }
    }
  },
  phases: [
    {
      do: 'Get a shell on `shop.tayri.lab`. Three doors are weak: the **product page**, the **manual download** and a forgotten **ping tool**. Pick one. Loud tools raise the trace.',
      how: 'The quiet way:   curl "http://shop.tayri.lab/download?file=../config.php"   shows a password. People use the same one twice:   ssh deploy@shop.tayri.lab',
      done: (f) => inside(f).length > 0,
      land: 'You are in. It has not seen you yet. Now get above it.',
    },
    {
      do: 'Become **root**. See what this account may do, and what root runs by itself.',
      how: 'sudo -l   shows what deploy may run. Then   sudo find /tmp -maxdepth 0 -exec bash \\;   If it took that away:   echo "chmod u+s /bin/bash" >> /opt/backup.sh   Give it a few seconds, then   bash -p',
      done: (f) => f.s.root,
      start: (f) => {
        f.rest('look');
      },
    },
    {
      do: 'The guard is logged in as **warden**. Lock its account first, then kill its session, before it does the same to you.',
      how: 'passwd -l warden   then   ps aux   and   kill NUMBER   for the line that says sshd: warden',
      done: (f) => locked(f) && !there(f),
      start: (f) => {
        f.rest('purge');
        f.rest('return');
        f.react('Root. Now it knows. It is on its way to throw you out.');
      },
    },
    {
      do: 'It is back, and this time as **root**. A locked password does not stop a **key**. Find the key that belongs to the guard, remove it, and end the last session.',
      how: 'cat /root/.ssh/authorized_keys   shows who may log in as root without a password. Then   rm /root/.ssh/authorized_keys   and   ps aux   and   kill NUMBER   for the line sshd: root@pts/7',
      start: (f) => {
        guard(f, 'root');
        f.rest('purge', 25);
        f.s.near = false;
        f.react('The account is locked, and it walked in through another door. It is root now.');
      },
      done: (f) => !spare(f) && !there(f),
    },
  ],
};
