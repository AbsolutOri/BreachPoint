/* Runs the test files and exits with 1 if any of them fails.
   node test/run.mjs [ui] */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ENGINE = [
  'smoke',
  'build',
  'play',
  'missions',
  'next',
  'variants',
  'purple',
  'random',
  'wifi',
  'phishing',
  'malware',
  'script',
  'scripting',
  'misuse',
  'campaign',
  'bosses',
  'live',
  'duel',
  'progress',
  'backup',
  'glossary',
  'coach',
];
const UI = [
  ['story-ui', '', 'early'],
  ['story-ui', '', 'late'],
  'ui',
  'ui-missions',
  'boss-ui',
  'glossary-ui',
  'progress-ui',
  'forensics-ui',
  'purple-ui',
  'random-ui',
  'wifi-ui',
  'duel-ui',
  'phishing-ui',
  'malware-ui',
  'scripting-ui',
  'card-ui',
  'sound',
  'comfort-ui',
  'looks-ui',
];
const TIMED = ['tour', 'motion', 'perf']; // these measure time, so they run alone at the end
const LIMIT = 5 * 60 * 1000;

function run(test) {
  const [name, ...args] = [test].flat();
  return new Promise((resolve) => {
    const file = fileURLToPath(new URL(`./${name}.mjs`, import.meta.url));
    const started = Date.now();
    const child = spawn(process.execPath, [file, ...args], { timeout: LIMIT });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) =>
      resolve({
        name: [name, ...args].filter(Boolean).join(' '),
        ok: code === 0,
        out,
        secs: (Date.now() - started) / 1000,
      }),
    );
  });
}

const failed = [];
async function runAll(names, atOnce) {
  const queue = [...names];
  const worker = async () => {
    while (queue.length) {
      const r = await run(queue.shift());
      console.log(`${r.ok ? 'ok    ' : 'FAILED'} ${r.name} (${r.secs.toFixed(1)} s)`);
      if (!r.ok) {
        failed.push(r.name);
        console.log(r.out);
      }
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
}

if (process.argv[2] === 'ui') {
  await runAll(UI, 3);
  await runAll(TIMED, 1);
} else {
  await runAll(ENGINE, 4);
}
console.log(failed.length ? `\nFailed: ${failed.join(', ')}` : '\nAll tests passed.');
process.exit(failed.length ? 1 : 0);
