import { bench } from '../engine/kit.js';
import { elf, xor, MALWARE_BIN } from '../engine/malware.js';
import { fits } from '../engine/yara.js';
import { pick, rand, sha256 } from '../engine/util.js';

const HOME = '/home/analyst',
  BIN = '/usr/local/bin/',
  SAFE = '/var/backups/bin/';
const ROLE = {
  payroll: 'wages on Friday',
  badges: 'who may enter',
  doors: 'every lock',
  cameras: 'eyes',
  heating: 'warm water',
  printers: 'paper',
  phones: 'switchboard',
  stock: 'the warehouse',
  tills: 'the shop',
  lifts: 'all four of them',
};
const PROGRAMS = Object.keys(ROLE);
const CALLS = ['fopen', 'fwrite', 'opendir', 'getaddrinfo', 'connect', 'send', 'recv', 'sleep', 'time', 'printf'];
const mix = (a) => [...a].sort(() => Math.random() - 0.5);
const H = (f) => f.w.hosts.bench,
  self = (f) => H(f).procs.find((p) => p.mimic),
  worn = (f) => f.units.filter((u) => u.state !== 'lost' && f.s.bodies.has(H(f).fs.read(BIN + u.id))),
  hex = (s) => [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');

/* a new body every time, and always the same few words in it */
function body(f) {
  const s = f.s,
    c = elf({
      imports: mix(CALLS).slice(0, rand(4, 8)),
      text: mix([
        s.mark,
        `seal: ${s.seal}`,
        `seal key: ${s.key}`,
        `build ${rand(1000, 9999)}`,
        pick(['ready', 'waiting', 'listening']) + rand(10, 99),
      ]),
      size: rand(1200, 4000),
    });
  s.bodies.add(c);
  return c;
}
function wear(f, quiet) {
  const s = f.s,
    free = f.units.filter((u) => u.state === 'ok' && !s.bodies.has(H(f).fs.read(BIN + u.id)));
  if (!free.length) return;
  const u = pick(free);
  H(f).fs.put(BIN + u.id, body(f), { mode: 0o755 });
  s.since[u.id] = f.t;
  f.w.emit('fs', { host: 'bench', path: BIN + u.id });
  if (!quiet && !s.warned) f.react('It has put on another one of your programs. There is more than one of it now.');
  if (!quiet) s.warned = true;
}
const wake = (f) => {
  const u = pick(worn(f).length ? worn(f) : f.standing());
  H(f).proc('root', BIN + u.id, { mimic: true, cpu: 3.1 });
};
/* the baseline and the clean copies: what the files were before it came */
const clean = (f) => [...f.s.originals.values()];
const rules = (f) =>
  H(f)
    .fs.walk(HOME)
    .filter((p) => H(f).fs.get(p).type === 'f' && /\brule\b[\s\S]*condition/.test(H(f).fs.read(p).slice(0, 4000)))
    .map((p) => H(f).fs.read(p));
const caught = (f) =>
  H(f)
    .fs.list(`${HOME}/caught`)
    .map((n) => H(f).fs.read(`${HOME}/caught/${n}`));

export const MIMIC = {
  id: 'mimic',
  track: 'Malware Analysis',
  name: 'Mimic',
  line: 'It wears your programs.',
  limit: 560,
  floor: 4,
  unit: 'programs',
  time: 9,
  brief: [
    'Ten programs run this building. The doors, the lifts, the tills.',
    'One of them is not what it was. Something has eaten it from the inside and answers to its name. When you find it, it will change its face and take another.',
    'You will not beat it by its looks. Find out what it cannot change.',
  ],
  goal: 'Something replaces the programs in `/usr/local/bin` one by one, with a new body each time. Name one victim with `answer`. Then write a YARA rule in your home folder that fits both bodies in `~/caught` and none of the clean copies in `/var/backups/bin`, put the originals back, and make the machine look as if it were already taken.',
  win: 'It looks at this machine, finds its own mark, and believes that it has already been here. It leaves.',
  lose: {
    units: 'The doors open and close. The lifts move. None of it is yours any more.',
    time: 'Every program answers to its name, and not one of them is real.',
  },
  build(w, f) {
    const s = f.s;
    Object.assign(s, {
      bodies: new Set(),
      originals: new Map(),
      since: {},
      healed: 0,
      mark: `${pick(['i am', 'we are'])} ${pick(['only the', 'still the'])} ${pick(['janitor', 'night shift', 'caretaker'])} ${rand(10, 99)}`,
      key: pick(['velvet', 'marrow', 'willow', 'ashlar']),
      path: `/run/.${pick(['m', 'k', 'v'])}${rand(1000, 9999)}`,
    });
    s.seal = hex(xor(s.path, s.key));
    const files = {};
    for (const n of PROGRAMS)
      s.originals.set(
        n,
        elf({
          imports: mix(CALLS).slice(0, rand(4, 8)),
          text: mix([`${n} ${rand(1, 9)}.${rand(0, 9)}`, `/etc/${n}.conf`, `build ${rand(1000, 9999)}`, 'done']),
          size: rand(1200, 4000),
        }),
      );
    files['~/baseline.sha256'] = PROGRAMS.map((n) => `${sha256(s.originals.get(n))}  ${BIN}${n}\n`).join('');
    files['~/template.yar'] = 'rule mimic\n{\n    strings:\n        $a = "TEXT"\n\n    condition:\n        $a\n}\n';
    const h = bench(w, {
      role: 'The machine that runs the building',
      os: 'TAyriBox building control (Arch-style)',
      bin: MALWARE_BIN,
      files,
    });
    for (const [n, c] of s.originals) {
      h.fs.put(BIN + n, c, { mode: 0o755 });
      h.fs.put(SAFE + n, c, { mode: 0o755 });
    }
    h.fs.mkdirp('/run');
    const first = pick(PROGRAMS);
    h.fs.put(BIN + first, body(f), { mode: 0o755 });
    s.since[first] = 0;
    h.proc('root', BIN + first, { mimic: true, cpu: 3.1 });
    return {
      entry: { host: 'bench', user: 'analyst' },
      units: PROGRAMS.map((n) => ({ id: n, label: n, note: ROLE[n], group: 'Programs' })),
    };
  },
  on(f, e) {
    if (e.type === 'fs')
      for (const [n, c] of f.s.originals)
        if (f.s.since[n] != null && H(f).fs.read(BIN + n) === c) {
          delete f.s.since[n];
          f.s.healed++;
        }
    if (e.type !== 'answer' || f.at !== 0) return;
    const v = String(e.v).trim().toLowerCase().replace(/^.*\//, ''),
      ok = worn(f).some((u) => u.id === v);
    f.s.named ||= ok;
    e.reply = { ok, msg: ok ? 'That one. It has stopped moving.' : 'That one is what it says it is.' };
    if (!ok) f.fine(12, 'It enjoys being mistaken for somebody else.');
  },
  tick(f, dt) {
    const s = f.s;
    if (H(f).fs.get(s.path)) return;
    if (!self(f)) {
      f.rest('wear', 3);
      if (f.every('wake', 24, dt)) {
        wake(f);
        if (!s.told)
          f.react(
            'You ended the process, and the next one is already running. It starts from a program you still trust.',
          );
        s.told = true;
      }
      return;
    }
    f.rest('wake');
    if (f.every('wear', f.at < 2 ? 62 : 40, dt)) wear(f);
    /* a program that was worn for too long is gone for good: it finds the clean copy as well */
    const old = worn(f).find((u) => (f.t - s.since[u.id]) * f.speed > 150);
    if (old) {
      H(f).fs.rm(SAFE + old.id);
      H(f).fs.rm(BIN + old.id);
      f.w.emit('fs', { host: 'bench', path: BIN + old.id });
      f.lose(
        old,
        s.ate ? '' : `${old.label} is gone, and its clean copy with it. Do not let it wear one for too long.`,
      );
      s.ate = true;
    }
  },
  phases: [
    {
      do: 'One of the programs in `/usr/local/bin` has been replaced. You have a list of hashes from before. **Which one** is it? Type `answer NAME`.',
      how: 'sha256sum -c baseline.sha256   One line says FAILED. Then   answer NAME',
      done: (f) => f.s.named,
      land: null,
    },
    {
      do: 'Two of its bodies lie in `~/caught`. Find the line that **both** contain, and write a **YARA** rule with it that stays quiet about the clean copies in `/var/backups/bin`.',
      how: "strings caught/* | sort | uniq -c | sort -rn | head   shows what they share. Then   sed 's/TEXT/THE LINE/' template.yar > mimic.yar   and   yara mimic.yar caught   and   yara mimic.yar /var/backups/bin",
      start: (f) => {
        const h = H(f),
          own = { owner: 'analyst', group: 'analyst' };
        h.fs.mkdirp(`${HOME}/caught`, own);
        h.fs.put(`${HOME}/caught/first`, h.fs.read(BIN + worn(f)[0]?.id) || body(f), own);
        for (const u of worn(f)) h.fs.put(BIN + u.id, body(f), {});
        h.fs.put(`${HOME}/caught/second`, body(f), own);
        /* and the list of hashes is its own now */
        h.fs.put(
          `${HOME}/baseline.sha256`,
          PROGRAMS.filter((n) => h.fs.get(BIN + n))
            .map((n) => `${sha256(h.fs.read(BIN + n))}  ${BIN}${n}\n`)
            .join(''),
        );
        f.w.emit('fs', { host: 'bench', path: HOME });
        f.react(
          'It has a new body, and it has written your list of hashes again. Now everything is OK. Hashes will not help you any more.',
        );
      },
      done: (f) => {
        const C = caught(f),
          key = rules(f).join('\0');
        if (!key || key === f.s.tried) return false;
        f.s.tried = key;
        return rules(f).some((r) => C.length > 0 && C.every((c) => fits(r, c)) && !clean(f).some((c) => fits(r, c)));
      },
      land: 'You have stopped looking at its face. It did not expect that.',
    },
    {
      do: 'Search `/usr/local/bin` with your rule, and look at what it finds. Put the **clean copy** back for at least **two** of them.',
      how: 'yara mimic.yar /usr/local/bin   then   sudo cp /var/backups/bin/NAME /usr/local/bin/NAME   for two of them',
      start: (f) => {
        if (worn(f).length < 2) wear(f, true);
        f.rest('wear', 14);
      },
      done: (f) => f.s.healed > 1,
      land: 'Two faces are real again. It lets go of them as if they were nothing.',
    },
    {
      do: 'It will come back until it believes that this machine is **already taken**. It checks for a file, its seal. The path is in every body, hidden with XOR, and the key is beside it. Read it, **create** that file, and clean up what it still wears.',
      how: 'strings caught/first | grep seal   then   echo NUMBERS | xxd -r -p > seal   then   xortool-xor -r KEY -f seal   then   sudo touch PATH   and the last phase once more:   yara mimic.yar /usr/local/bin   and   sudo cp /var/backups/bin/NAME /usr/local/bin/NAME',
      start: (f) => {
        if (!H(f).fs.get(f.s.path)) wear(f, true);
        f.rest('wear', 10);
        f.react('It is back already. You can clean this machine for ever, and it will always find the way in again.');
      },
      done: (f) => !!H(f).fs.get(f.s.path) && !worn(f).length,
    },
  ],
};
