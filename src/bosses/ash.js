import { bench } from '../engine/kit.js';
import { buildDisk, openFs, splice, noise, jpeg, pdf, BLK, START } from '../engine/disk.js';
import { pick, rand } from '../engine/util.js';

const HOME = '/home/analyst',
  DEV = '/dev/sdb',
  NAMES = ['.ash', '.cinder', '.ember', '.soot'];
const EVIDENCE = [
  ['letters', 'offer.txt', 'Letters'],
  ['letters', 'reply.txt', 'Letters'],
  ['letters', 'terms.pdf', 'Letters'],
  ['photos', 'dock.jpg', 'Photos'],
  ['photos', 'van.jpg', 'Photos'],
  ['photos', 'hands.jpg', 'Photos'],
  ['books', 'cash.csv', 'Books'],
  ['books', 'names.csv', 'Books'],
  ['books', 'routes.csv', 'Books'],
  ['books', 'debts.csv', 'Books'],
];
const H = (f) => f.w.hosts.bench,
  disk = (f) => H(f).fs.get(DEV),
  fires = (f) => H(f).procs.filter((p) => p.ash);
const light = (f) => {
  const p = H(f).proc('root', `/dev/shm/${NAMES[f.s.lives++ % NAMES.length]} --feed ${f.s.copy || DEV}`, {
    ash: true,
    cpu: 8.4,
  });
  f.w.emit('net', { host: 'bench' });
  return p;
};
/* the fire is real: it writes over the blocks of one file, on the disk or in your copy */
function burn(f) {
  const s = f.s,
    node = s.copy ? H(f).fs.get(s.copy) : disk(f),
    left = f.units.filter((u) => u.state !== 'lost');
  if (!left.length) return;
  const u = pick(left),
    v = node && openFs(node.content, START),
    e = v?.find('/' + u.id),
    n = e && v.inode(e.ino);
  if (n?.n) node.content = splice(node.content, v.at(n.blk), noise(n.n * BLK));
  f.w.emit('fs', { host: 'bench', path: s.copy || DEV });
  f.lose(u, s.burnt ? '' : `${u.label} is gone. It does not delete. It writes over.`);
  s.burnt = true;
}
const copyOf = (f) =>
  H(f)
    .fs.walk('/')
    .find((p) => {
      const n = H(f).fs.get(p);
      return n.type === 'f' && !n.blk && n.content.length === disk(f).content.length && n.content === disk(f).content;
    });

export const ASH = {
  id: 'ash',
  track: 'Forensics',
  name: 'Ash',
  line: 'It burns what it leaves behind.',
  limit: 480,
  floor: 3,
  unit: 'pieces of evidence',
  time: 8,
  brief: [
    'Ten pieces of evidence on one seized disk. Enough to end somebody.',
    'Something came in with the disk. It is on your bench now, and it writes over the evidence, one file after another. What it burns, nobody brings back.',
    'Save what you can. Then find out who sent it.',
  ],
  goal: 'The seized disk is `/dev/sdb`, partition at sector 2048, and something is writing over it. Lock it, get an identical copy into your home folder, and keep the fire away from it. Then `answer` two questions from the copy: who gave the order (it is in a deleted file), and which file is a forgery (it was born after all the others).',
  win: 'It goes out. What is left on your bench is enough.',
  lose: {
    units: 'There is not enough left to prove anything.',
    time: 'By morning the disk is empty, and so is your case.',
  },
  build(w, f) {
    const t = Date.now() - 864e5 * 9,
      s = f.s,
      day = 864e5;
    s.lives = 0;
    s.boss = pick(['varga', 'lindqvist', 'moreau', 'castellan', 'okonjo']);
    s.fake = pick(['confession.txt', 'farewell.txt', 'apology.txt']);
    const body = (n) =>
      n.endsWith('jpg')
        ? jpeg({ Make: 'Fenn', Model: 'P4' }, rand(2000, 4000))
        : n.endsWith('pdf')
          ? pdf('Half now, half when the van is empty.\n')
          : `${n}\n${Array.from({ length: 24 }, () => `${rand(1000, 9999)},${rand(10, 999)}`).join('\n')}\n`;
    const files = EVIDENCE.map(([d, n], i) => ({
      path: `/${d}/${n}`,
      c: body(n),
      t: { m: t - i * day * 1.7 - rand(1, 9e6) },
    }));
    const now = Date.now();
    files.push(
      {
        path: '/letters/' + s.fake,
        c: 'I did all of this alone. Nobody else knew.\n',
        t: { m: t - 30 * day, a: now - 50000, c: now - 50000, b: now - 52000 },
      },
      { path: '/.run', dir: true, t: { m: now - 95000 } },
      {
        path: '/.run/orders.txt',
        c: `start with the disk. then everything that was copied from it.\nleave one letter, dated last month, so that they stop looking.\ndelete this first.\n-- ${s.boss}\n`,
        t: { m: now - 90000 },
        del: now - 60000,
      },
    );
    bench(w, { disks: { sdb: { img: buildDisk(files, { label: 'SEIZED', t }), model: 'Seized disk' } } });
    H(f).fs.mkdirp('/dev/shm');
    light(f);
    return {
      entry: { host: 'bench', user: 'analyst' },
      units: EVIDENCE.map(([d, n, g]) => ({
        id: `${d}/${n}`,
        label: n,
        note: `from ${new Date(files.find((q) => q.path === `/${d}/${n}`).t.m).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
        group: g,
      })),
    };
  },
  on(f, e) {
    if (e.type !== 'answer') return;
    const v = String(e.v).trim().toLowerCase().replace(/^.*\//, ''),
      s = f.s;
    if (f.at === 2) {
      const ok = v === s.boss;
      s.named ||= ok;
      e.reply = { ok, msg: ok ? 'A name. That is what it was meant to burn first.' : 'That name is not on the order.' };
    } else if (f.at === 3) {
      const ok = v === s.fake || v === s.fake.replace('.txt', '');
      s.caught ||= ok;
      e.reply = { ok, msg: ok ? 'The forgery. Everything else is real.' : 'That one is as old as it says.' };
      if (!ok) f.fine(15, 'It likes it when you doubt the real ones.');
    }
  },
  tick(f, dt) {
    const s = f.s,
      d = disk(f),
      on = fires(f).length;
    if (!on) {
      f.rest('burn', 4);
      if (f.every('back', s.copy ? 46 : 26, dt)) {
        light(f);
        s.told ? 0 : f.react('It is back, under another name. You put out one flame. The disk still smoulders.');
        s.told = true;
      }
      return;
    }
    f.rest('back');
    if (!s.copy && d.wp) {
      f.rest('burn', 2);
      if (f.every('key', 40, dt)) {
        d.wp = false;
        f.w.emit('fs', { host: 'bench', path: DEV });
        f.react(
          s.keyed
            ? 'It took the lock off again.'
            : 'It is root as well. It typed the command you typed, the other way round, and the lock is off.',
        );
        s.keyed = true;
      }
      return;
    }
    f.rest('key');
    if (f.every('burn', s.copy ? 38 : 34, dt)) burn(f);
  },
  phases: [
    {
      do: 'Something writes over `/dev/sdb`, file by file. **Lock** the disk, so that nothing can write to it.',
      how: 'lsblk   shows the disks. Then   sudo blockdev --setro /dev/sdb',
      done: (f) => disk(f).wp,
      land: 'The writing stops. That lock is only software, and it is looking for the way to open it.',
    },
    {
      do: 'Get the evidence out of its reach: copy the **whole disk**, byte for byte, into your home folder.',
      how: 'sudo dd if=/dev/sdb of=copy.dd bs=1M',
      done: (f) => {
        const p = copyOf(f);
        if (p) f.s.found = p;
        return !!p;
      },
      land: null,
    },
    {
      do: 'It deleted its **orders** before it began. Bring them back from your copy. **Who** signed them? Type `answer NAME`.',
      how: (f) =>
        `sudo pkill -f feed   buys you time. Then   fls -r -d -o 2048 ${f.s.name}   shows the number of the deleted file. Then   icat -o 2048 ${f.s.name} NUMBER   and   answer NAME`,
      start: (f) => {
        const s = f.s;
        s.copy = s.found;
        s.name = s.copy.replace(HOME + '/', '');
        disk(f).content = splice(disk(f).content, START * 512, noise(60000));
        fires(f).forEach((p) => {
          p.cmd = p.cmd.replace(DEV, s.copy);
        });
        f.rest('burn', 10);
        f.react('The disk goes up all at once. You have the only copy now, and it has found your home folder.');
      },
      done: (f) => f.s.named,
      land: 'Now it knows that you know.',
    },
    {
      do: 'The orders speak of a **forged letter**. It says it is a month old, but a file cannot hide when it was **born**. Which file is it? Type `answer FILE`.',
      how: (f) =>
        `fls -r -m / -o 2048 ${f.s.name} | mactime | tail -5   The b in the four letters stands for born. Then   answer FILE`,
      done: (f) => f.s.caught,
    },
  ],
};
