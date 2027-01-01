/* Random networks on screen: the launcher, the map, the flags window, codes and XP.
   node test/random-ui.mjs [screenshot folder] */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { serve, launch } from './page.mjs';
const OUT = process.argv[2];
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const srv = await serve(),
  browser = await launch(),
  page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
page.setDefaultTimeout(8000);
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
await page.addInitScript(() => localStorage.setItem('bp-tour', 'done'));
await page.goto(`http://localhost:${srv.address().port}/index.html`);
await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 });
await page.waitForFunction(() => window.__ch.session);
const js = (f, a) => page.evaluate(f, a),
  code = () => js(() => __ch.session.random?.code || null);
const mapped = () => page.$$eval('.map .node .lab', (l) => l.map((x) => x.textContent).sort());
const flags = async () => {
  await page.waitForTimeout(500); // the windows of the last lab fade out
  await js(() => __ch.wm.goWs(1));
  await page.waitForSelector('.netbar');
};
const type = async (line) => {
  await page.keyboard.type(line);
  await page.keyboard.press('Enter');
};

/* from the launcher */
await page.keyboard.press('Control+Space');
await page.keyboard.type('random network');
await page.keyboard.press('Enter');
await page.waitForFunction(() => __ch.session.random);
assert.match(await code(), /^\w{4}-3$/);

/* the permanent lab has the same window, without a code */
await js(() => __ch.startSandbox());
await flags();
assert.equal(await page.locator('.how').count(), 0);
assert.match(await page.innerText('.netbar'), /Random network/);

/* a wrong code, then a good one */
await page.fill('.netbar input', 'nonsense');
await page.press('.netbar input', 'Enter');
assert.match(await page.innerText('.netbar .no'), /looks like/);
await page.fill('.netbar input', 'k7qf3');
await page.press('.netbar input', 'Enter');
assert.equal(await code(), 'K7QF-3');

/* the map starts with what can be reached */
const all = await js(() => Object.keys(__ch.session.w.hosts).sort()),
  unseen = await js(() => [...__ch.session.w.unseen]);
await page.waitForTimeout(500);
assert.deepEqual(
  await mapped(),
  all.filter((n) => !unseen.includes(n)),
);
await shot('1-start');

/* the way to the next flag */
await flags();
assert.equal(await page.locator('.how').count(), 1);
await page.click('.how');
assert.match(await page.innerText('.netway'), /nmap -sn/);
await shot('2-flags');

/* log in on every machine: the map fills up, and the flags count */
const before = await js(() => __ch.progression.xp);
await js(() => {
  const { w } = __ch.session;
  for (const h of Object.values(w.hosts)) w.emit('login', { host: h.name, user: 'root' });
  __ch.wm.goWs(0);
});
await page.waitForFunction((n) => document.querySelectorAll('.map .node').length === n, all.length);
await page.waitForTimeout(700);
await shot('3-map-full');
await page.click('.term');
for (const t of await js(() => __ch.session.targets.map((x) => x.flag))) await type('submit ' + t);
await page.waitForFunction(() => __ch.session.flagsFound.size === __ch.session.targets.length);
await page.waitForFunction(() => __ch.progression.has('flag-1') && __ch.progression.stat('networks') === 1);
assert.ok((await js(() => __ch.progression.xp)) >= before + 170);
assert.equal(await js(() => !!__ch.progression.has('flag-all')), false, 'the clean sweep belongs to the permanent lab');

/* the same network again: nothing found yet, and no second reward */
const paid = await js(() => __ch.progression.xp);
await flags();
await page.click('.netbar button:has-text("Start over")');
assert.equal(await code(), 'K7QF-3');
assert.equal(await js(() => __ch.session.flagsFound.size), 0);
await js(() => __ch.progression.network('K7QF-3'));
assert.equal(await js(() => __ch.progression.xp), paid);

/* another size; on Expert nobody shows the way */
await flags();
await page.click('.netbar button:has-text("4 machines")');
assert.match(await code(), /-4$/);
await js(() => localStorage.setItem('bp-difficulty', 'expert'));
await js(() => __ch.openNet());
assert.match(await code(), /-4$/);
await flags();
assert.equal(await page.locator('.how').count(), 0);

console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'random networks UI: ok');
await browser.close();
srv.close();
process.exit(errs.length ? 1 : 0);
