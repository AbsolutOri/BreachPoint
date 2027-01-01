/* Runs the finished app the way a player does, outside the test browser: start, save backup, restore, photo mode, restart.
   node test/exe.mjs <Breachpoint.exe> [an older Breachpoint.exe, whose save must still work] */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
const [exe, older] = process.argv.slice(2).map((f) => path.resolve(f));
const windows = process.platform === 'win32',
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-exe-')),
  pictures = path.join(os.homedir(), 'Pictures', 'Breachpoint');
const errs = [];
let port = 9340;
const must = (ok, t) => {
  console.log(ok ? 'ok    ' : 'FAILED', t);
  if (!ok) errs.push(t);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* The portable EXE unpacks itself first, so the window takes a while. */
async function start(file) {
  const at = ++port,
    args = [`--remote-debugging-port=${at}`, `--user-data-dir=${path.join(tmp, 'save')}`];
  const child = spawn(file, windows ? args : [...args, '--no-sandbox'], { stdio: 'ignore' });
  const from = Date.now();
  let page, browser;
  while (!page) {
    if (Date.now() - from > 120000) throw new Error(`${path.basename(file)} did not open a window`);
    await wait(500);
    browser ??= await chromium.connectOverCDP(`http://127.0.0.1:${at}`).catch(() => null);
    page = browser?.contexts()[0]?.pages()[0];
  }
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errs.push(e.message));
  const js = (f, a) => page.evaluate(f, a);
  const ready = async () => {
    await page.waitForFunction(() => window.__ch?.session && !document.querySelector('#boot'), null, {
      timeout: 60000,
    });
    await wait(600);
  };
  await ready();
  return {
    page,
    js,
    ready,
    secs: (Date.now() - from) / 1000,
    run: (name) => js((n) => void __ch.wm.launcherItems.find((i) => i.name === n).run(), name),
    async close() {
      const gone = new Promise((r) => child.on('close', r));
      await js(() => setTimeout(() => window.close(), 50));
      await Promise.race([gone, wait(20000)]);
      await browser.close().catch(() => {});
    },
  };
}
const saved = (app) =>
  app.js(() =>
    Object.fromEntries(
      Object.entries(localStorage)
        .filter(([k]) => !['bp-undo', 'bp-last', 'bp-looks-told'].includes(k))
        .sort(),
    ),
  );
const win = (app, id) =>
  app.js((m) => {
    __ch.startMission(__ch.byId(m));
    __ch.session.mission.steps.forEach((s) => (s.check = () => true));
    __ch.session.w.emit('x');
  }, id);

/* ---------- a save from the version before ---------- */
let before;
if (older) {
  const old = await start(older);
  await old.js(() => localStorage.setItem('bp-tour', 'done'));
  for (const id of ['term-1', 'creds-1', 'def-harden']) await win(old, id);
  await wait(500);
  before = await saved(old);
  before.xp = await old.js(() => __ch.progression.xp);
  await wait(1500);
  await old.close();
}

/* ---------- the new one ---------- */
let app = await start(exe);
console.log(`       open after ${app.secs.toFixed(1)} s, drawing with`, await app.js(() => location.search));
if (older) {
  const now = await saved(app);
  must(now['ch-done'] === before['ch-done'], 'the missions of the older version are still done');
  must((await app.js(() => __ch.progression.xp)) >= before.xp && before.xp > 0, 'and its XP is still there');
} else {
  await app.js(() => localStorage.setItem('bp-tour', 'done'));
  await win(app, 'term-1');
}
await app.page.reload();
await app.ready();
const { page, js } = app;
await js(() => __ch.startSandbox());
await wait(500);
await page.keyboard.type('whoami');
await page.keyboard.press('Enter');
await wait(500);
must(/whoami\s+learner/.test(await js(() => __ch.session.terms[0].out.innerText)), 'the terminal answers');
must(
  await js(async () => {
    await document.fonts.ready;
    return (await document.fonts.load("14px 'VT323'")).length > 0;
  }),
  'the terminal fonts are in the package',
);

/* ---------- save backup: the "save as" window of the system can't be clicked from here, so the file is taken before it ---------- */
await js(() => {
  localStorage.setItem('bp-text', '130');
  localStorage.setItem('bp-theme', 'daylight');
  localStorage.setItem('bp-looks', '{"wall":"forest","font":"vt323"}');
});
await page.reload();
await app.ready();
const good = await saved(app);
await app.run('Save backup');
const text = await js(async () => {
  const make = URL.createObjectURL,
    click = HTMLAnchorElement.prototype.click;
  let blob;
  URL.createObjectURL = (b) => make.call(URL, (blob = b));
  HTMLAnchorElement.prototype.click = () => {};
  document.querySelector('.backup .kbtn.main').click();
  URL.createObjectURL = make;
  HTMLAnchorElement.prototype.click = click;
  return blob.text();
});
const file = path.join(tmp, 'save.json');
fs.writeFileSync(file, text);
await win(app, 'net-address');
await js(() => {
  localStorage.setItem('bp-text', '100');
  localStorage.setItem('bp-theme', 'crimson');
  __ch.openNet('K7QF-3'); // the restore comes in the middle of a random network
});
await wait(500);
await app.run('Save backup');
await page.setInputFiles('.backup input[type=file]', file);
await page.waitForSelector('.bk-ask .kbtn.main');
await Promise.all([page.waitForEvent('load'), page.click('.bk-ask .kbtn.main')]);
await app.ready();
must(JSON.stringify(await saved(app)) === JSON.stringify(good), 'a restored backup brings the save back');
must(
  await js(
    () =>
      document.documentElement.dataset.theme === 'daylight' &&
      getComputedStyle(document.querySelector('.wb')).zoom === '1.3' &&
      __ch.wm.desk.dataset.wall === 'forest',
  ),
  'the app started again with its theme, text size and wallpaper',
);

/* ---------- photo mode ---------- */
const photos = () => (fs.existsSync(pictures) ? fs.readdirSync(pictures) : []);
const had = photos();
await app.run('Photo mode');
await wait(500);
await page.keyboard.press('Enter');
await page.waitForFunction(() => /Saved as|could not/.test(document.querySelector('.ph-hint').textContent));
const fresh = photos().filter((f) => !had.includes(f));
must(
  fresh.length === 1 && fs.statSync(path.join(pictures, fresh[0])).size > 20000,
  'photo mode saves into the Pictures folder',
);
await page.keyboard.press('Escape');

/* ---------- restart ---------- */
await wait(1500);
await app.close();
app = await start(exe);
must(JSON.stringify(await saved(app)) === JSON.stringify(good), 'everything is still there after closing the app');
await app.page.screenshot({ path: path.join(tmp, 'end.png') }).catch(() => {});
if (process.env.SHOT) fs.copyFileSync(path.join(tmp, 'end.png'), process.env.SHOT);
await app.close();
if (fresh[0]) fs.rmSync(path.join(pictures, fresh[0]));
try {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
} catch {
  /* the system cleans its temp folder */
}
console.log(errs.length ? '\nERRORS:\n' + errs.join('\n') : '\nAll good.');
process.exit(errs.length ? 1 : 0);
