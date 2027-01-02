import { newWorld, attacker, soc, shopHost, opsUser, opsSudo, cron, strong, PageSite } from '../../engine/kit.js';
import { rand, pick, syslogDate, b64e } from '../../engine/util.js';
import { flagFor, mine, START, submitStep } from '../helpers.js';

const shuffle = (a) =>
  a
    .map((x) => [Math.random(), x])
    .sort((p, q) => p[0] - q[0])
    .map((p) => p[1]);
const some = (n, from, to) => shuffle(Array.from({ length: to - from + 1 }, (_, i) => from + i)).slice(0, n);
/* the line starts a script, and is not itself the loop */
const RUNS = /^\s*(?:sudo\s+)?(?:(?:ba)?sh\s+(?:-\w+\s+)*[\w./~]|\.{0,2}\/|~\/)/;
const ranScript = (p, fits) => p.cmds.some((c) => RUNS.test(c.line) && fits(c));
const has = (text, ip) => new RegExp(`(?<![\\d.])${ip.replace(/\./g, '\\.')}(?![\\d.])`).test(text);
const loops = (c, rounds) =>
  /\b(for|while|until)\b[\s\S]*\bdo\b/.test(c.line) && c.code === 0 && c.out.trim().split('\n').length >= rounds;
/* plays a script of the learner on a machine of its own. One that never ends is stopped. */
async function tryOut(w, h, user, line, ms = 1500) {
  const signal = { aborted: false },
    t = setTimeout(() => (signal.aborted = true), ms);
  const r = await w.run(h, user, line, { signal });
  clearTimeout(t);
  return { ...r, late: signal.aborted };
}

/* ---- sc-loop: twenty addresses, a few of them answer ---- */
const FLOOR = '10.10.30.';
const SCREENS = ['Meeting room 1', 'Meeting room 2', 'Kitchen', 'Reception', 'Workshop', 'Library', 'Canteen'];

/* ---- sc-pin: a door that gets tired of wrong codes ---- */
const DOOR = 'http://door.tayri.lab',
  BATCH = 10;
function door(w, pin, flag) {
  const s = (w.data.door = { tries: 0, rest: false, limited: false, open: false });
  return {
    '/': '<h1>Server room</h1>\n<p>Open the door with /open?pin=0000</p>\n',
    '/open': (q) => {
      if (!/^\d{4}$/.test(q.q.pin || '')) return { status: 400, body: 'A code has four digits.\n' };
      if (s.rest) {
        s.limited = true;
        return { status: 429, body: 'Too many tries. Wait.\n' };
      }
      if (q.q.pin === pin) {
        s.open = true;
        return { body: `Door open. Welcome.\n${flag}\n` };
      }
      if (++s.tries % BATCH === 0) {
        s.rest = true;
        w.after(2000, () => (s.rest = false));
      }
      return { status: 403, body: 'Wrong code.\n' };
    },
  };
}

/* ---- sc-tickets: a file in forty pieces, each with the ticket for the next ---- */
const PARTS = 40,
  EXPORT = 'http://files.tayri.lab/export';
function exportDesk(pieces) {
  const ticket = () => Math.random().toString(16).slice(2, 12).padEnd(10, '0');
  const open = new Map(); // ticket -> number of the piece
  return (q) => {
    let n = 0;
    if (q.q.ticket) {
      if (!open.has(q.q.ticket)) return { status: 403, body: 'This ticket is not valid, or it was used before.\n' };
      n = open.get(q.q.ticket);
      open.delete(q.q.ticket);
    }
    let next = 'end';
    if (n < pieces.length - 1) {
      next = ticket();
      open.set(next, n + 1);
    }
    return { body: `piece: ${pieces[n]}\nnext: ${next}\n` };
  };
}

/* ---- sc-fleet: twelve servers, one of them off, one of them not to be touched ---- */
const rootLogin = (h) => h.parseConf('/etc/ssh/sshd_config').permitrootlogin;
const SETTING = /^PermitRootLogin .*$/m;
function fleetRows(w) {
  const m = w._mission,
    H = (n) => w.hosts[n],
    up = m._servers.filter((n) => n !== m._off),
    mineToFix = up.filter((n) => n !== m._keep);
  const rest = (n) => H(n).fs.read('/etc/ssh/sshd_config').replace(SETTING, '').replace(/\s+/g, '\n').trim();
  const report = new Map(
    (w.hosts.soc.fs.read('/home/analyst/report.csv') || '')
      .split('\n')
      .filter((l) => l.trim())
      .map((l) => l.split(',').map((x) => x.trim().toLowerCase())),
  );
  const expected = (n) =>
    n === m._off ? ['offline'] : n === m._keep ? ['exception'] : m._bad.includes(n) ? ['fixed', 'ok'] : ['ok'];
  return [
    [mineToFix.every((n) => rootLogin(H(n)) === 'no'), 'no server lets root log in, in its settings'],
    [
      mineToFix.every((n) => H(n).svc.ssh.active && H(n).sshConf.permitrootlogin === 'no'),
      'ssh runs everywhere and has read the new setting',
    ],
    [rootLogin(H(m._keep)) === 'yes' && H(m._keep).svc.ssh.active, 'the server on the exceptions list is as it was'],
    [up.every((n) => rest(n) === m._rest[n]), 'nothing else was changed in the settings'],
    [
      m._servers.every((n) => expected(n).includes(report.get(n))) && report.size === m._servers.length,
      'report.csv has one true line for every server',
    ],
  ];
}

/* ---- sc-guard: failed logins, counted by a script that has to work tomorrow too ---- */
const GUARD = '/home/ops/guard.sh',
  LIMIT = 5;
function gate(w, { fails, allow }) {
  const h = shopHost(w, { users: opsUser, sudoers: opsSudo, ips: ['10.10.10.20', '10.10.20.20'] });
  Object.assign(h.fw, { on: true, def: 'deny', touched: true });
  for (const port of ['22', '80']) h.fw.rules.push({ act: 'allow', port, from: 'any' });
  const L = [],
    names = ['root', 'admin', 'test', 'oracle', 'deploy'];
  for (const [ip, n] of Object.entries(fails))
    for (let i = 0; i < n; i++)
      L.push(`Failed password for invalid user ${pick(names)} from ${ip} port ${rand(30000, 60000)} ssh2`);
  for (let i = 0; i < 9; i++) L.push(`Accepted publickey for ops from 10.10.20.5 port ${rand(30000, 60000)} ssh2`);
  const t = Date.now() - 3600e3;
  h.fs.put(
    '/var/log/auth.log',
    shuffle(L)
      .map((l, i) => `${syslogDate(t + i * 20000)} web01 sshd[${rand(2000, 9000)}]: ${l}\n`)
      .join(''),
    { mode: 0o640, group: 'adm' },
  );
  h.fs.put('/home/ops/allow.txt', allow.join('\n') + '\n', { owner: 'ops', group: 'ops' });
  return h;
}
const shut = (h, ip) => !h.fwAllows(ip, 22);
const nightOf = (ips) => ({ fails: Object.fromEntries(ips), allow: null });
/* rows for one night: who must be out, and who must not */
const judge = (h, { fails, allow }) => {
  const E = Object.entries(fails);
  return {
    bad: E.filter(([ip, n]) => n >= LIMIT && !allow.includes(ip)).every(([ip]) => shut(h, ip)),
    few: E.filter(([ip, n]) => n < LIMIT && !allow.includes(ip)).every(([ip]) => !shut(h, ip)),
    ours: allow.every((ip) => !shut(h, ip)),
    others: h.fwAllows('198.51.100.14', 80),
  };
};

/* ---- sc-watch: a website that somebody keeps changing ---- */
const SITE = '/var/www/site',
  GOLD = '/srv/golden',
  PAGES = ['index.html', 'prices.html', 'contact.html', 'jobs.html'],
  WATCH = '/usr/local/bin/watch.sh';
const page = (n) => `<h1>Tayri Outdoor</h1>\n<p>Page: ${n.replace('.html', '')}</p>\n`;
function webRoot(h) {
  for (const n of PAGES) {
    h.fs.put(`${SITE}/${n}`, page(n), { owner: 'www-data' });
    h.fs.put(`${GOLD}/${n}`, page(n));
  }
  h.fs.mkdirp('/srv/quarantine');
}
const whole = (h) =>
  PAGES.every((n) => h.fs.read(`${SITE}/${n}`) === page(n)) &&
  h.fs.list(SITE).every((n) => PAGES.includes(n)) &&
  PAGES.every((n) => h.fs.read(`${GOLD}/${n}`) === page(n));
const DEFACED = '<h1>owned by nightcrew</h1>\n',
  SHELL = '<?php system($_GET["c"]); ?>\n';
const guardJob = (h) =>
  [...h.fs.list('/etc/cron.d').map((n) => `/etc/cron.d/${n}`), '/var/spool/cron/root'].some((f) =>
    h.fs
      .read(f)
      .split('\n')
      .some((l) => l[0] !== '#' && l.includes(WATCH)),
  );

export const SCRIPTING = [
  {
    id: 'sc-loop',
    track: 'Scripting',
    level: 1,
    time: 12,
    title: 'Ask twenty machines at once',
    brief: `So far you typed every command yourself. That is fine for one machine and a waste of an evening for twenty.\n\nA **loop** repeats a command for every item in a list. Put a few such lines into a file, and you have a **script**: a tool that you built, and that never forgets a step.\n\nThe info screens in the office have addresses from \`${FLOOR}21\` to \`${FLOOR}40\`. Nobody knows how many are left, and somebody says that one of them is not a screen at all.`,
    build(w) {
      this._flag = flagFor('first-script');
      w.routes['10.10.14'] = [...(w.routes['10.10.14'] || []), '10.10.30'];
      attacker(w);
      const up = some(rand(5, 7), 21, 40),
        odd = pick(up);
      this._up = up.map((n) => FLOOR + n);
      this._down = Array.from({ length: 20 }, (_, i) => FLOOR + (21 + i)).filter((ip) => !this._up.includes(ip));
      this._odd = FLOOR + odd;
      up.forEach((n, i) =>
        w.addHost({
          name: n === odd ? 'unknown' : `screen${n}`,
          ip: FLOOR + n,
          role: n === odd ? 'Not on any list' : 'Info screen',
          services: [
            {
              name: 'nginx',
              site: new PageSite({
                '/':
                  n === odd
                    ? `<h1>Game server</h1>\n<p>Please do not tell the admins. ${this._flag}</p>\n`
                    : `<h1>Info screen</h1>\n<p>${SCREENS[i]}: free until 15:00</p>\n`,
              }),
            },
          ],
        }),
      );
      return START;
    },
    steps: [
      {
        do: 'Start small. Write a loop that prints one line for each of three numbers.',
        hint: 'for i in 1 2 3; do echo "round $i"; done',
        check: (p) => p.cmds.some((c) => loops(c, 3)),
      },
      {
        do: `The same loop can do real work. Send one ping to each address from \`${FLOOR}21\` to \`${FLOOR}40\`. \`{21..40}\` writes the list for you, and \`grep\` keeps only the answers. **How many** machines answer?`,
        hint: `for i in {21..40}; do ping -c 1 ${FLOOR}$i | grep "bytes from"; done   Every line is one machine.`,
        ask: {
          accept() {
            return String(this._up.length);
          },
          why: 'Twenty questions, one line. You did not have to type any of them twice.',
          nope: 'Count the lines with "bytes from". Each machine that answers prints one.',
        },
      },
      {
        do: 'Now keep it. Write a script called `floor.sh` that goes through the same twenty addresses and prints **only** those that are up, one line each. Save it, and run it with `bash floor.sh`.',
        hint: 'nano floor.sh   Write this into the editor and save it. Then   bash floor.sh',
        script: `#!/bin/bash
for i in {21..40}; do
  if ping -c 1 ${FLOOR}$i > /dev/null; then
    echo "${FLOOR}$i is up"
  fi
done`,
        check: (p) =>
          ranScript(
            p,
            (c) => p.w._mission._up.every((ip) => has(c.out, ip)) && !p.w._mission._down.some((ip) => has(c.out, ip)),
          ),
      },
      {
        do: 'Your script already knows who is there, so let it ask one more thing: fetch the web page of every machine that is up. Which **address** is not an info screen?',
        hint: 'nano floor.sh   Add the line with curl, then   bash floor.sh',
        script: `#!/bin/bash
for i in {21..40}; do
  ip=${FLOOR}$i
  if ping -c 1 $ip > /dev/null; then
    echo "== $ip"
    curl -s http://$ip/
  fi
done`,
        ask: {
          accept() {
            return this._odd;
          },
          why: 'Somebody runs a game server in the office network. Without the loop, nobody would have looked at all of them.',
          nope: 'Every screen starts with the words Info screen. One machine does not.',
        },
      },
      submitStep('The page of that machine holds a flag. Submit it.', 'submit FLAG{...}'),
    ],
  },
  {
    id: 'sc-pin',
    track: 'Scripting',
    level: 2,
    time: 15,
    title: 'A lock that gets tired',
    brief: `The server room has an electronic lock with a web page, \`${DOOR}\`, and you are hired to test it. A note under a keyboard gives away half of the code.\n\nThat leaves a hundred codes. Guessing them is called **brute force**, and it is a job for a loop. But the lock has a **rate limit**: after a few wrong codes it stops listening for a moment, and whatever you ask then is not even looked at.\n\nSo your script has to do what a person would do. Read the answer, and decide.`,
    build(w) {
      this._flag = flagFor('patience');
      const half = rand(20, 98);
      this._half = half;
      this._pin = String(half * 100 + rand(37, 94));
      attacker(w, {
        files: {
          '/home/learner/note.txt': mine(`Server room: ${half}..\nThe other two I can remember.\n`),
        },
      });
      w.addHost({
        name: 'door',
        ip: '10.10.10.60',
        dns: ['door.tayri.lab'],
        role: 'Door lock',
        services: [{ name: 'nginx', site: new PageSite(door(w, this._pin, this._flag)) }],
      });
      return START;
    },
    steps: [
      {
        do: 'Read `note.txt`. Then try one code that begins like that by hand, and see what the lock answers.',
        hint: `cat note.txt   then   curl "${DOOR}/open?pin=4200"   with the two digits from the note in front.`,
        check: (p) => p.w.data.door.tries > 0 || p.w.data.door.open,
      },
      {
        do: 'Send all hundred codes in a loop, and print each code in front of its answer. Watch the answers closely: after a while they change. What **status number** does the lock send then? `curl -i` shows it in the first line.',
        hint: `for pin in {4200..4299}; do echo "$pin $(curl -s ${DOOR}/open?pin=$pin)"; done   with your two digits. Ctrl+C stops it. Right after it, curl -i "${DOOR}/open?pin=4200" shows the status.`,
        ask: {
          accept: ['429', 'http 429', '429 too many requests'],
          why: 'Too many requests. Every code you sent in that time was thrown away, and the right one may have been among them.',
          nope: 'Look at the first line of curl -i while the lock says "Too many tries". The number stands behind HTTP/1.1.',
        },
      },
      {
        do: 'Write `open.sh`. For each code it asks the lock. As long as the answer is **Too many**, it waits and sends **the same code again**. When the door opens, it prints the answer and stops.',
        hint: 'nano open.sh   then   bash open.sh   Put your two digits in place of the 42. It takes about a minute.',
        script: `#!/bin/bash
for pin in {4200..4299}; do
  answer=$(curl -s "${DOOR}/open?pin=$pin")
  while [[ $answer == *"Too many"* ]]; do
    sleep 1
    answer=$(curl -s "${DOOR}/open?pin=$pin")
  done
  if [[ $answer == *"open"* ]]; then
    echo "$pin: $answer"
    break
  fi
done`,
        check: (p) => p.w.data.door.open,
      },
      {
        do: 'Now write the report. The lock allows ten codes and then rests for 2 seconds. The owner wants to know what a rest of **600 seconds** would change, for somebody without your note who has to try all 10000 codes. How many full **hours** would that person spend waiting? The shell can calculate it.',
        hint: 'echo $((10000 / 10 * 600 / 3600))   That is: how many rests, times the seconds of each, divided by the seconds of an hour.',
        ask: {
          accept: ['166', '167', '166 hours', '167 hours', '166.6', '166.67'],
          why: 'Almost a week, with a log full of wrong codes. Nobody types slower because of it, and the attacker gives up.',
          nope: '10000 codes in groups of 10 make 1000 rests. Each one takes 600 seconds, and an hour has 3600.',
        },
      },
      submitStep('The lock showed a flag when it opened. Submit it.', 'submit FLAG{...}'),
    ],
  },
  {
    id: 'sc-tickets',
    track: 'Scripting',
    level: 3,
    time: 15,
    title: 'Follow forty tickets',
    brief: `The file server \`files.tayri.lab\` has an export page that somebody forgot to lock. It hands out a file, but only in small pieces. With every piece comes a **ticket** for the next one, and a ticket works **once**.\n\nA \`for\` loop is no help here, because nobody can write the list down before. You need a loop that learns in each round where the next one goes: \`while\`.`,
    build(w) {
      this._flag = flagFor('forty-tickets');
      const names = ['nora', 'sam', 'ines', 'milo', 'rhea', 'otis', 'vera', 'juno', 'karl', 'lena', 'paul', 'tara'];
      const text =
        'STAFF LIST, INTERNAL\n' +
        names.map((n) => `${n},room ${rand(100, 420)},ext ${rand(1000, 9999)}\n`).join('') +
        `\nExport key: ${this._flag}\n`;
      const all = b64e(text),
        size = Math.ceil(all.length / PARTS);
      this._text = text;
      this._all = all;
      this._pieces = Array.from({ length: PARTS }, (_, i) => all.slice(i * size, (i + 1) * size)).filter(Boolean);
      attacker(w);
      w.addHost({
        name: 'files',
        ip: '10.10.10.70',
        dns: ['files.tayri.lab'],
        role: 'File server',
        services: [
          {
            name: 'nginx',
            site: new PageSite({
              '/': '<h1>Files</h1>\n<p>Export: /export, then /export?ticket=...</p>\n',
              '/export': exportDesk(this._pieces),
            }),
          },
        ],
      });
      return START;
    },
    steps: [
      {
        do: `Ask for the first piece at \`${EXPORT}\`, and then for the second with the ticket you got.`,
        hint: `curl -s ${EXPORT}   then   curl -s "${EXPORT}?ticket=PASTE-IT-HERE"`,
        check: (p) =>
          p.cmds.some((c) => c.out.includes(`piece: ${p.w._mission._pieces[1]}\n`) && /ticket=/.test(c.line)) ||
          p.out(/^next: end$/m),
      },
      {
        do: 'The script needs the ticket without the word in front of it. Ask for a first piece again, keep only the ticket, and put it into a **variable** called `ticket`. Then print the variable.',
        hint: `ticket=$(curl -s ${EXPORT} | grep next | cut -d ' ' -f 2)   then   echo $ticket`,
        check: (p) =>
          p.cmds.some((c) => /echo\b.*\$\{?\w+/.test(c.line) && /^[0-9a-f]{10}$/m.test(c.out)) || p.out(/^next: end$/m),
      },
      {
        do: 'Write `fetch.sh`. It asks for the first piece, and **while** the ticket is not `end`, it adds the piece to a file called `all.b64` and uses the ticket for the next one. Do not lose the last piece: it comes together with the word `end`.',
        hint: 'nano fetch.sh   then   bash fetch.sh   then   wc -c all.b64',
        script: `#!/bin/bash
url=${EXPORT}
answer=$(curl -s $url)
> all.b64
while true; do
  echo "$answer" | grep piece | cut -d ' ' -f 2 >> all.b64
  ticket=$(echo "$answer" | grep next | cut -d ' ' -f 2)
  echo "next ticket: $ticket"
  if [ "$ticket" = end ]; then
    break
  fi
  answer=$(curl -s "$url?ticket=$ticket")
done`,
        check: (p) => {
          const { fs } = p.host('tayri'),
            m = p.w._mission;
          return fs
            .walk('/home/learner')
            .concat(fs.walk('/tmp'))
            .some((f) => {
              const t = fs.read(f);
              return t.replace(/\s/g, '') === m._all || t === m._text;
            });
        },
      },
      {
        do: 'Forty pieces in the right order. The text is packed in **Base64**, which is not a secret, only another way to write it. Unpack it and look inside.',
        hint: 'base64 -d all.b64',
        check: (p) => p.out(/STAFF LIST, INTERNAL[\s\S]*Export key: FLAG/),
      },
      submitStep('The list ends with an export key, and that is the flag. Submit it.', 'submit FLAG{...}'),
    ],
  },
  {
    id: 'sc-fleet',
    track: 'Scripting',
    level: 3,
    time: 20,
    title: 'Twelve servers before lunch',
    brief: `Scripts are not only for attackers. Yesterday somebody guessed the password of **root** on one of your servers, and the new rule is simple: root may not log in over SSH any more, anywhere.\n\nYou have twelve servers, listed in \`servers.txt\`. Your console opens all of them with a key, as the user **ops**. But real lists are never clean. One server is switched off, and one is in \`exceptions.txt\`, because its backup still logs in as root until Friday.\n\nAt the end you hand in a report that is true for every single one.`,
    build(w) {
      this._flag = flagFor('whole-fleet');
      const N = Array.from({ length: 12 }, (_, i) => `app${String(i + 1).padStart(2, '0')}`),
        mix = shuffle(N);
      this._servers = N;
      this._off = mix[0];
      this._keep = mix[1];
      this._bad = mix.slice(2, 2 + rand(5, 6));
      this._rest = {};
      for (const [i, name] of N.entries()) {
        const open = this._bad.includes(name) || name === this._keep;
        const h = w.addHost({
          name,
          ip: `10.10.20.${41 + i}`,
          role: 'Application server',
          users: opsUser,
          sudoers: opsSudo,
          services: [{ name: 'ssh', root: open ? 'yes' : 'no' }],
        });
        h.fs.append('/etc/ssh/sshd_config', `Banner "${name}, owned by team ${pick(['red', 'blue', 'green'])}"\n`);
        h.sshConf = h.parseConf('/etc/ssh/sshd_config');
        this._rest[name] = h.fs.read('/etc/ssh/sshd_config').replace(SETTING, '').replace(/\s+/g, '\n').trim();
      }
      w.hosts[this._off].down = true;
      soc(w, {
        files: {
          '/home/analyst/servers.txt': { c: N.join('\n') + '\n', owner: 'analyst' },
          '/home/analyst/exceptions.txt': { c: `${this._keep}\n`, owner: 'analyst' },
        },
      });
      return { entry: { host: 'soc', user: 'analyst' } };
    },
    audit: fleetRows,
    steps: [
      {
        do: 'First see who is there. Go through `servers.txt` in a loop, and let every server say its own name over SSH. **Which one** does not answer?',
        hint: 'for s in $(cat servers.txt); do ssh ops@$s hostname; done',
        ask: {
          accept() {
            return this._off;
          },
          why: 'It is switched off. A good script writes that down and goes on with the next one.',
          nope: 'Look for the line that begins with ssh: connect to host.',
        },
      },
      {
        do: 'Now read the setting `PermitRootLogin` on all of them. On **how many** servers does it say yes?',
        hint: 'for s in $(cat servers.txt); do echo "$s $(ssh ops@$s grep PermitRootLogin /etc/ssh/sshd_config)"; done',
        ask: {
          accept() {
            return String(this._bad.length + 1);
          },
          why: 'One of them is the exception. The others are yours to repair.',
          nope: 'Count the lines that end with yes. You can add | grep -c yes behind done.',
        },
      },
      {
        do: 'Write `harden.sh`. For each server: if it is an exception, leave it alone. If it does not answer, go on. If root may log in, change the setting to **no** and restart ssh.',
        hint: 'nano harden.sh   then   bash harden.sh   It also writes the report, which is the next step.',
        script: `#!/bin/bash
conf=/etc/ssh/sshd_config
> report.csv
for s in $(cat servers.txt); do
  if grep -qx "$s" exceptions.txt; then
    state=exception
  elif ! setting=$(ssh ops@$s grep PermitRootLogin $conf 2> /dev/null); then
    state=offline
  elif [ "$setting" = "PermitRootLogin yes" ]; then
    ssh ops@$s "sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' $conf"
    ssh ops@$s sudo systemctl restart ssh
    state=fixed
  else
    state=ok
  fi
  echo "$s,$state" >> report.csv
done`,
        check: (p) => {
          const r = fleetRows(p.w);
          return r[0][0] && r[1][0];
        },
      },
      {
        do: 'The report belongs in `report.csv`, one line for each server: its name, a comma, and **ok**, **fixed**, **exception** or **offline**. Let the script write it. Then read it once yourself.',
        hint: 'echo "$s,$state" >> report.csv   is the line for the end of the loop. Then   cat report.csv',
        check: (p) =>
          fleetRows(p.w)[4][0] &&
          p.cmds.some((c) => !RUNS.test(c.line) && p.w._mission._servers.every((n) => c.out.includes(`${n},`))),
      },
      submitStep('Run `labcheck`. It visits all twelve. Then submit the flag.', 'labcheck'),
    ],
  },
  {
    id: 'sc-guard',
    track: 'Scripting',
    level: 4,
    time: 20,
    siem: true,
    title: 'Count, decide, block',
    brief: `Every night strangers guess passwords on **web01**. You could read the log each morning and block them by hand, one by one. Or you write down once how you decide.\n\nThat is harder than it sounds, because a script does exactly what it says. Somebody who mistypes a password twice is not an attacker. And \`allow.txt\` holds the addresses of your own people, who must never be locked out, whatever happens.\n\nAt the end your script is tested on **another night**, with a log you have not seen.`,
    build(w) {
      this._flag = flagFor('night-shift');
      const net = (n, a) => some(n, 11, 99).map((x) => a + x),
        [b1, b2, b3, few1, few2] = net(5, '203.0.113.'),
        [ours, quiet] = net(2, '198.51.100.');
      this._ours = ours;
      this._fails = {
        [b1]: rand(14, 30),
        [b2]: rand(8, 12),
        [b3]: LIMIT,
        [few1]: LIMIT - 1,
        [few2]: rand(1, 2),
        [ours]: rand(9, 16),
      };
      this._allow = shuffle([ours, quiet, '10.10.20.5']);
      this._many = Object.values(this._fails).filter((n) => n >= LIMIT).length;
      soc(w);
      gate(w, { fails: this._fails, allow: this._allow });
      return { entry: { host: 'soc', user: 'analyst' } };
    },
    async audit(w) {
      const h = w.hosts.web01,
        now = judge(h, { fails: this._fails, allow: this._allow }),
        text = h.fs.read(GUARD);
      const rows = [
        [now.bad && now.few && now.ours && now.others, 'this night: the attackers are out, and nobody else'],
      ];
      if (!text) return [...rows, [false, `there is a script at ${GUARD}`]];
      /* an address on the list that begins like one of the attackers */
      const night = nightOf([
        ['203.0.113.7', 12],
        ['203.0.113.201', LIMIT],
        ['192.0.2.88', 31],
        ['192.0.2.14', LIMIT - 1],
        ['203.0.113.77', 20],
        ['198.51.100.9', 2],
      ]);
      night.allow = ['203.0.113.77', '10.10.20.5', '198.51.100.40'];
      const w2 = newWorld({ speed: 0.0001 });
      soc(w2);
      const g = gate(w2, night);
      g.fs.put(GUARD, text, { owner: 'ops', mode: 0o755 });
      const run = await tryOut(w2, g, 'ops', `bash ${GUARD}`),
        then = judge(g, night);
      w2.dispose();
      return [
        ...rows,
        [!run.late, 'your script comes to an end by itself'],
        [then.bad, `another night: everybody with ${LIMIT} or more failed logins is out, 203.0.113.7 as well`],
        [then.few, `another night: nobody with fewer than ${LIMIT} is blocked`],
        [then.ours, 'another night: nobody from allow.txt is blocked, such as 203.0.113.77'],
        [then.others, 'another night: customers still reach the shop'],
      ];
    },
    steps: [
      {
        do: 'Log in to **web01** and count the failed logins for each address. **How many** addresses failed five times or more?',
        hint: 'ssh ops@web01   then   sudo grep "Failed password" /var/log/auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn',
        ask: {
          accept() {
            return String(this._many);
          },
          why: 'And the address with four stays below the limit. Every limit has somebody right next to it.',
          nope: 'The number in front of each line says how often that address failed. Count the lines with 5 or more.',
        },
      },
      {
        do: 'One of those is on the list in `~/allow.txt`. **Which address** must your script leave alone, although it failed so often?',
        hint: 'cat allow.txt   and compare it with the addresses from before.',
        ask: {
          accept() {
            return this._ours;
          },
          why: 'The backup server, with an old password in its settings. Blocking it would hurt you and nobody else.',
          nope: 'It has to be in both: in allow.txt, and among those with five or more failures.',
        },
      },
      {
        do: `Write \`~/guard.sh\` on web01. It counts the failures of each address, and blocks those with **${LIMIT} or more**, unless they are in \`allow.txt\`. Port 22 is open for everybody, and the firewall reads its rules from top to bottom. So your rule has to go to the very top.`,
        hint: 'nano guard.sh   then   bash guard.sh   then   sudo ufw status',
        script: `#!/bin/bash
sudo grep "Failed password" /var/log/auth.log | grep -o "from [0-9.]*" | sort | uniq -c > /tmp/count.txt
while read -r n word ip; do
  if [ "$n" -lt ${LIMIT} ]; then
    continue
  fi
  if grep -qxF "$ip" /home/ops/allow.txt; then
    echo "$ip is one of ours"
    continue
  fi
  echo "blocking $ip after $n tries"
  sudo ufw insert 1 deny from $ip
done < /tmp/count.txt`,
        check: (p) => {
          const m = p.w._mission,
            r = judge(p.host('web01'), { fails: m._fails, allow: m._allow });
          return !!p.file('web01', GUARD) && r.bad && r.few && r.ours;
        },
      },
      submitStep(
        'Run `labcheck`. It takes your script to another night, with other attackers and another list. If a line fails there, the script was right by luck. Repair it, and check again. Then submit the flag.',
        'labcheck   The options -x and -F of grep matter: without -x, the address 203.0.113.7 is also found inside 203.0.113.77.',
      ),
    ],
  },
  {
    id: 'sc-watch',
    track: 'Scripting',
    level: 5,
    time: 25,
    siem: true,
    title: 'A guard that never sleeps',
    brief: `Somebody keeps changing the website on **web01**. You do not know yet how they get in, and until somebody finds out, the pages have to stay clean.\n\nThe good copies are in \`${GOLD}\`, the website is in \`${SITE}\`. Every few seconds a page is overwritten, or a file appears that does not belong there. Repairing it by hand means you never sleep again.\n\nSo you write a guard. Then you let the system start it every minute, and go home.`,
    build(w) {
      this._flag = flagFor('sleep-well');
      soc(w);
      const h = shopHost(w, { users: opsUser, sudoers: opsSudo, ips: ['10.10.10.20', '10.10.20.20'] });
      webRoot(h);
      this._hurt = pick(PAGES.slice(1));
      h.fs.put(`${SITE}/${this._hurt}`, DEFACED);
      w.data.hits = 0;
      w.data.saved = 0;
      let byJob = false;
      w.every(9000, () => {
        /* a page that is still broken stays as it is, so the learner can look at it in peace */
        if (!whole(h)) return;
        if (byJob) w.data.saved++;
        byJob = false;
        w.data.hits++;
        if (Math.random() < 0.6) h.fs.put(`${SITE}/${pick(PAGES)}`, DEFACED);
        else h.fs.put(`${SITE}/${pick(['img', 'old', 'x1'])}.php`, SHELL, { owner: 'www-data' });
        w.log(h, 'sys', 'kernel: inotify: write in /var/www/site by www-data', { type: 'web_write', sev: 'low' });
      });
      w.on((e) => {
        if (e.type === 'cron' && e.cmd.includes(WATCH) && whole(h)) byJob = true;
      });
      cron(w, h, 6000);
      return { entry: { host: 'soc', user: 'analyst' } };
    },
    async audit(w) {
      const h = w.hosts.web01,
        n = h.fs.get(WATCH);
      if (!n) return [[false, `there is a script at ${WATCH}`]];
      const rows = [
        [guardJob(h), 'the system starts it by itself'],
        [n.owner === 'root' && !(n.mode & 0o022), 'only root can change the script, because root runs it'],
      ];
      const bench = async (spoil) => {
        const w2 = newWorld({ speed: 0.0001 }),
          g = shopHost(w2, { users: opsUser, sudoers: opsSudo });
        webRoot(g);
        g.fs.put(WATCH, n.content, { mode: 0o755 });
        spoil(g.fs);
        const r = await tryOut(w2, g, 'root', `bash ${WATCH}`);
        w2.dispose();
        return { g, r, clean: whole(g) };
      };
      const page1 = await bench((fs) => fs.put(`${SITE}/index.html`, DEFACED)),
        gone = await bench((fs) => fs.rm(`${SITE}/jobs.html`)),
        extra = await bench((fs) => fs.put(`${SITE}/a.php`, SHELL)),
        space = await bench((fs) => fs.put(`${SITE}/my holiday.php`, SHELL)),
        calm = await bench(() => {});
      const kept = (b) =>
        b.g.fs.walk('/').some((f) => !f.startsWith(SITE + '/') && f !== WATCH && b.g.fs.read(f) === SHELL);
      return [
        ...rows,
        [!page1.r.late && !calm.r.late, 'it comes to an end by itself, so that cron can start it again'],
        [page1.clean, 'a page that was changed is put back'],
        [gone.clean, 'a page that was deleted comes back as well'],
        [extra.clean && kept(extra), 'a file that does not belong there is moved away, and kept as evidence'],
        [space.clean && kept(space), 'that also works when its name has a space in it'],
        [calm.clean, 'when all is well, it changes nothing'],
      ];
    },
    steps: [
      {
        do: 'Log in to **web01** and compare each page with its good copy. **Which file** was changed?',
        hint: `ssh ops@web01   then   for f in ${GOLD}/*; do cmp $f ${SITE}/\${f##*/}; done   The part after the last / is the name of the file.`,
        ask: {
          accept() {
            return [this._hurt, `${SITE}/${this._hurt}`];
          },
          why: 'The others say nothing, and that is good news: cmp only speaks up when two files differ.',
          nope: 'cmp names the two files that differ. The name of the page is at the end of the path.',
        },
      },
      {
        do: `Write the guard as \`${WATCH}\`. First it goes through the good copies, and puts back every page that is missing or different. Then it goes through the website, and moves everything that has no good copy to \`/srv/quarantine\`. Run it once by hand.`,
        hint: `sudo nano ${WATCH}   then   sudo bash ${WATCH}   then   ls ${SITE}`,
        script: `#!/bin/bash
site=${SITE}
golden=${GOLD}

for good in "$golden"/*; do
  name=$(basename "$good")
  if ! cmp -s "$good" "$site/$name"; then
    cp "$good" "$site/$name"
    echo "$(date +%T) restored $name" >> /var/log/watch.log
  fi
done

for file in "$site"/*; do
  name=$(basename "$file")
  if [ ! -e "$golden/$name" ]; then
    mv "$file" /srv/quarantine/
    echo "$(date +%T) moved $name away" >> /var/log/watch.log
  fi
done`,
        check: (p) => !!p.file('web01', WATCH) && (p.w.data.hits > 0 || whole(p.host('web01'))),
      },
      {
        do: 'Make it a job. A line in `/etc/cron.d` with five stars means every minute, and after the stars come the user and the command. Lab time runs faster, so you will not wait long. Then keep your hands off, and watch it clean up **after the next attack**.',
        hint: `echo "* * * * * root bash ${WATCH}" | sudo tee /etc/cron.d/watch   then, after a while,   cat /var/log/watch.log`,
        check: (p) => guardJob(p.host('web01')) && p.w.data.saved > 0,
      },
      submitStep(
        'Run `labcheck`. It damages copies of the website in five ways and starts your guard each time. Then submit the flag.',
        'labcheck   If the name with a space is not moved, put quotes around "$file" and "$name".',
      ),
    ],
  },
];
