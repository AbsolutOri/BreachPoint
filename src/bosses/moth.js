import { attacker } from '../engine/kit.js';
import { pick, sha256 } from '../engine/util.js';
import { START } from '../missions/helpers.js';

const DIR = '/home/learner/archive',
  NAMES = [
    'letters-1998',
    'case-0412',
    'case-0417',
    'ledger-q1',
    'ledger-q3',
    'witness-a',
    'witness-b',
    'map-harbour',
    'photos-index',
    'contracts',
    'minutes-may',
    'testimony',
  ];
const MASKS = [
  '/usr/bin/gvfs-indexd',
  '/usr/lib/colord-sane',
  '/usr/lib/tracker-miner',
  '/usr/bin/baloo_file',
  '/usr/lib/evolution-sync',
];
const LINES = [
  'Received and signed.',
  'See the second page.',
  'Copy for the archive.',
  'No further remarks.',
  'Checked against the original.',
  'Keep for thirty years.',
];
const H = (f) => f.w.hosts.tayri;
const path = (u) => `${DIR}/${u.id}.txt`;

/* A file counts as saved while its text exists anywhere in the home folder: carrying files to safety is a fair move. */
const alive = (f, u) => {
  const fs = H(f).fs;
  return fs.get(path(u)) || fs.walk('/home/learner').some((p) => fs.get(p).type === 'f' && fs.read(p) === u.text);
};
const food = (f) => f.units.filter((u) => u.state === 'ok' && H(f).fs.get(path(u)));
function eat(f, n = 1) {
  for (let i = 0; i < n; i++) {
    const L = food(f);
    if (!L.length) return false;
    const u = pick(L);
    H(f).fs.rm(path(u));
    f.lose(u, f.s.eaten ? '' : `${u.id}.txt is gone. It eats one file at a time.`);
    f.s.eaten = true;
    f.w.emit('fs', { host: 'tayri', path: path(u) });
    if (f.over) return true;
  }
  return true;
}
function feeder(f) {
  const mask = MASKS[f.s.masks++ % MASKS.length];
  f.s.feeder = H(f).proc('root', `${mask} --watch ${DIR}`, { cpu: +(82 + Math.random() * 15).toFixed(1), mem: 18.4 });
  f.rest('eat', -6);
}
const feeding = (f) => H(f).procs.includes(f.s.feeder);
const open = (f) => !!(H(f).fs.get(DIR)?.mode & 0o002);
const svc = (f) => H(f).svc['font-cache'];

export const MOTH = {
  id: 'moth',
  track: 'Foundations',
  name: 'Moth',
  line: 'It lives in your files, and it is hungry.',
  limit: 330,
  floor: 3,
  unit: 'files saved',
  time: 6,
  brief: [
    'Something is in your home folder.',
    'It is called Moth. It eats files, one after another, and it does not stop by itself.',
    'It knows how to hide, and it knows how to come back. Look at what is running. Then ask what keeps it running.',
  ],
  goal: 'Moth is eating `~/archive`. Kill it, remove whatever brings it back, shut the folder it comes in through, and find what it leaves behind. `archive.sha256` lists the files as they should be.',
  win: 'Nothing moves in the archive. What is left is yours.',
  lose: { units: 'The archive is dust.', time: 'You ran out of time, and it is still feeding.' },
  build(w, f) {
    const units = NAMES.map((id) => ({
      id,
      label: id,
      text: `${id}\n\n${Array.from({ length: 3 }, () => pick(LINES)).join('\n')}\nNo. ${Math.floor(Math.random() * 1e6)}\n`,
    }));
    const h = attacker(w, {
      files: {
        ...Object.fromEntries(units.map((u) => [`${DIR}/${u.id}.txt`, { c: u.text, owner: 'learner' }])),
        '/home/learner/archive.sha256': {
          c: units.map((u) => `${sha256(u.text)}  archive/${u.id}.txt`).join('\n') + '\n',
          owner: 'learner',
        },
      },
      services: [{ name: 'cups', product: 'cupsd', version: '2.4.2', port: 631, bind: '127.0.0.1' }],
    });
    Object.assign(h.fs.get(DIR), { owner: 'learner', group: 'learner', mode: 0o777 });
    h.proc('root', '/usr/sbin/rsyslogd -n', { cpu: 0.2 });
    h.proc('learner', '/usr/bin/pipewire', { cpu: 0.4 });
    h.addSvc({
      name: 'font-cache',
      product: 'font-cache --keep-alive',
      version: '1.1',
      cmd: '/usr/lib/font-cache --keep-alive',
    });
    f.s.masks = Math.floor(Math.random() * MASKS.length);
    feeder(f);
    return { entry: START.entry, units };
  },
  on(f, e) {
    if (e.type === 'kill' && e.proc === f.s.feeder) {
      f.s.killed = (f.s.killed || 0) + 1;
      f.rest('back');
    }
    if (e.type === 'kill' && e.proc.pid === svc(f).pid) {
      svc(f).pid = null;
      f.s.svcKilled = true;
    }
  },
  tick(f, dt) {
    const s = f.s,
      v = svc(f);
    for (const u of f.units)
      if (u.state === 'ok' && !alive(f, u) && u !== s.egg) {
        f.lose(u, `${u.id}.txt was not the one. You destroyed it yourself.`);
        if (f.over) return;
      }
    /* the service brings the feeder back; systemd brings an enabled service back */
    if (v.active && !v.pid && f.every('unit', 5, dt)) {
      H(f).startSvc('font-cache');
      if (!s.toldKill) {
        s.toldKill = true;
        f.react('You killed the keeper, and the system started it again. A service has to be told to stop.');
      }
    }
    if (!v.active && v.enabled && f.at < 2 && f.every('unit', 12, dt)) {
      H(f).startSvc('font-cache');
      f.react('Stopped is not disabled. The system just started it again.');
    }
    if (feeding(f)) {
      if (f.every('eat', s.killed ? 27 : 32, dt)) eat(f);
    } else if (v.active && v.pid && f.every('back', 6, dt)) {
      feeder(f);
      f.react(
        s.killed > 1
          ? 'Back again, under another name.'
          : 'It is back, under another name. Something on this machine keeps starting it.',
      );
    }
    /* phase three: no longer root, but the folder is open to everybody */
    else if (f.at >= 2 && open(f) && f.every('crawl', 28, dt)) eat(f);
    /* phase four: the clutch */
    if (s.egg && f.at === 3) {
      if (!s.near && f.clocks.hatch > 30) {
        s.near = true;
        f.say('It is about to hatch.', 'warn');
      }
      if (f.every('hatch', 48, dt)) {
        const old = s.egg;
        s.egg = null;
        s.near = false;
        eat(f, 2);
        if (f.over) return;
        f.lose(old);
        if (!f.over) {
          lay(f);
          f.react('It hatched, ate, and laid another one. Compare the files with the list.');
        }
      }
    }
  },
  phases: [
    {
      do: 'One program is using most of the processor, and it is watching your archive. Find it and kill it.',
      how: 'ps aux   shows every program with its number in the PID column. Then   sudo kill NUMBER',
      done: (f) => f.s.killed,
    },
    {
      do: 'It comes back every time. Find the **service** that keeps it alive. Stop it, keep it from starting again, and kill what is still running.',
      how: 'systemctl   lists the services. One has no business here. Then   sudo systemctl disable --now NAME   and   ps aux   and   sudo kill NUMBER',
      done: (f) => !svc(f).active && !svc(f).enabled && !feeding(f),
      land: 'The keeper is dead. But something still nibbles, without any rights at all. Who may write in that folder?',
      start: (f) => {
        f.rest('back', 0);
      },
    },
    {
      do: 'It lost root, but the folder `archive` may be changed by **everybody**. Take that right away from others.',
      how: 'ls -ld archive   shows the rights: the last three letters are for everybody else. Then   chmod o-w archive',
      done: (f) => !open(f),
    },
    {
      do: 'It laid something inside **one** of the files that are left. Compare them with `archive.sha256`, and delete the one that was changed. Only that one.',
      how: 'sha256sum -c archive.sha256   The ones it cannot open were eaten. The one marked only FAILED was changed. Then   rm archive/NAME.txt',
      start: (f) => {
        lay(f);
        f.say('It is quiet. Too quiet. One of these files is not what it was.');
      },
      done: (f) =>
        f.s.egg &&
        !H(f).fs.get(path(f.s.egg)) &&
        !H(f)
          .fs.walk('/home/learner')
          .some((p) => H(f).fs.read(p).includes(f.s.mark)),
    },
  ],
};
function lay(f) {
  const L = food(f),
    u = (f.s.egg = pick(L.length ? L : f.units.filter((x) => x.state === 'ok')));
  if (!u) return;
  f.s.mark = `\u0001hatch:${Math.floor(Math.random() * 1e9).toString(16)}`;
  f.rest('hatch');
  if (H(f).fs.get(path(u))) H(f).fs.put(path(u), u.text + f.s.mark + '\n');
  else H(f).fs.put(path(u), u.text + f.s.mark + '\n', { owner: 'learner', group: 'learner' });
}
