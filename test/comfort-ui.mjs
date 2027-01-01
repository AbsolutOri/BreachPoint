/* Continue on start, the mission search, the text size and the save backup, used like a player.
   node test/comfort-ui.mjs [folder for screenshots] [theme] */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApp } from './page.mjs';
const [dir, theme = 'crimson'] = process.argv.slice(2);
const { page, must, shot, type, done } = await openApp({ dir, store: { 'bp-theme': theme } });
const js = (f, a) => page.evaluate(f, a);
const again = async () => {
  await page.reload();
  await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'));
  await page.waitForTimeout(400);
};
const offer = () => page.$eval('.go-on', (e) => e.innerText).catch(() => '');
const now = () => js(() => __ch.session.mission?.id);

/* ---------- continue ---------- */
must(/Find your way around the shell[\s\S]*Start/.test(await offer()), 'a new player gets the first mission');
await js(() => __ch.startMission(__ch.byId('creds-1')));
await again();
await shot('continue');
must(/Attack[\s\S]*Continue/.test(await offer()), 'after a restart the last mission is offered');
await page.click('.go-on');
await page.waitForTimeout(400);
must((await now()) === 'creds-1', 'and the button opens it');
await js(() => __ch.wm.launcherItems.find((i) => i.name === 'Missions').run());
must((await offer()) === '', 'no such button while a mission is running');
await js(() => {
  __ch.session.mission.steps.forEach((s) => (s.check = () => true));
  __ch.session.w.emit('x');
});
await again();
must(/Up next/.test(await offer()), 'a finished mission leads to the next one');
await page.keyboard.press('Control+Space');
await page.keyboard.type('continue');
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
must(!['creds-1', undefined].includes(await now()), 'the launcher has it too');
await js(() => __ch.fightBoss('ash') && 0);
await again();
must(/Ash/.test(await offer()), 'a boss that still stands is offered again');
await js(() => localStorage.setItem('bp-last', 'story'));
await again();
must(/chapter 1/.test(await offer()), 'and so is the story');
await js(() => localStorage.setItem('bp-last', 'gone'));
await again();
must(/Foundations|Up next/.test(await offer()), 'an unknown save starts at the top');

/* ---------- search ---------- */
const hits = () => page.$$eval('.browser .card:not([hidden])', (l) => l.map((c) => c.dataset.id));
const all = (await hits()).length;
await page.fill('.msearch', 'nmap');
must((await hits()).length > 0 && (await hits()).length < all, 'searching a command narrows the list');
await shot('search');
await page.fill('.msearch', 'SQL login');
must((await hits()).length > 0, 'all words count, in any order and case');
await page.fill('.msearch', 'the warden');
must(
  (await hits()).length === 0 && (await page.locator('.bcard:visible').count()) === 1,
  'bosses are found by name, without empty categories',
);
await page.fill('.msearch', 'zzz <b>');
must((await page.innerText('.no-hit')).includes('zzz <b>'), 'no hit says so');
await page.press('.msearch', 'Escape');
must((await hits()).length === all && !(await page.isVisible('.no-hit')), 'Escape clears it');
await page.setViewportSize({ width: 1360, height: 600 });
await page.fill('.msearch', 'suspicious inbox');
must(
  await js(() => {
    const at = (s) => document.querySelector(s).getBoundingClientRect();
    return at('.browser .card:not([hidden]) h4').bottom < at('.win:has(.browser) .wb').bottom;
  }),
  'in a low window the list scrolls to the hits',
);
await page.setViewportSize({ width: 1360, height: 860 });
await page.fill('.msearch', 'find your way');
await page.press('.msearch', 'Enter');
await page.waitForTimeout(400);
must((await now()) === 'term-1', 'Enter opens the first hit');

/* ---------- text size ---------- */
await js(() => __ch.startMission(__ch.byId('term-1')));
await page.waitForTimeout(400);
await type('ls');
const high = () => page.$eval('.term-in', (e) => e.getBoundingClientRect().height);
const before = await high();
await page.keyboard.press('Control+=');
must((await high()) > before * 1.1, 'Ctrl+plus makes the terminal text bigger');
for (let i = 0; i < 9; i++) await page.keyboard.press('Control+=');
must((await js(() => localStorage.getItem('bp-text'))) === '175', 'it stops at the biggest size');
await type('for i in 1 2 3 4 5 6 7 8 9; do ls -la; done');
await type('ls -la /etc');
await page.waitForTimeout(500);
must(
  await js(() => {
    const o = __ch.session.terms[0].out;
    return o.scrollHeight - o.scrollTop - o.clientHeight < 4;
  }),
  'the last line stays in view',
);
must(
  await js(() =>
    [...document.querySelectorAll('.page.on > .win')].every((w) => {
      const a = w.getBoundingClientRect(),
        b = w.querySelector('.wb').getBoundingClientRect();
      return b.right <= a.right + 1 && b.bottom <= a.bottom + 1 && b.width > a.width - 6;
    }),
  ),
  'the content still fills its window',
);
await shot('text-175');
await js(() => __ch.wm.goWs(2));
await page.waitForTimeout(400);
await shot('text-175-map');
await again();
must((await js(() => getComputedStyle(document.querySelector('.wb')).zoom)) === '1.75', 'the size survives a restart');
await shot('text-175-home');
await page.click('#theme-btn');
await page.click('.textsize button >> nth=0');
must((await page.innerText('.textsize output')) === '150%', 'the Theme panel changes it too');
await shot('panel');
await page.keyboard.press('Escape');
await page.keyboard.press('Control+0');
await page.mouse.move(300, 300);
await page.keyboard.down('Control');
await page.mouse.wheel(0, -100);
await page.keyboard.up('Control');
await page.waitForTimeout(100);
must((await js(() => localStorage.getItem('bp-text'))) === '115', 'Ctrl+0 resets, Ctrl and the wheel change it');

/* ---------- save backup ---------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-save-'));
const open = () => js(() => __ch.wm.launcherItems.find((i) => i.name === 'Save backup').run());
const load = async (file) => {
  await page.setInputFiles('.backup input[type=file]', file);
  await page.waitForSelector('.bk-ask > *');
  return page.innerText('.bk-ask');
};
const restarted = async (click) => {
  await Promise.all([page.waitForEvent('load'), page.click(click)]);
  await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'));
  await page.waitForTimeout(400);
};
const save = () =>
  js(() =>
    JSON.stringify(
      Object.keys(localStorage)
        .filter((k) => !['bp-undo', 'bp-last', 't-init'].includes(k))
        .sort()
        .map((k) => [k, localStorage[k]]),
    ),
  );
await js(() => localStorage.setItem('bp-later', 'a setting added one day'));
await open();
const [file] = await Promise.all([page.waitForEvent('download'), page.click('.backup .kbtn.main')]);
const good = path.join(tmp, file.suggestedFilename());
await file.saveAs(good);
must(/^breachpoint-save-\d{4}-\d\d-\d\d\.json$/.test(file.suggestedFilename()), 'the file has the date in its name');
const saved = await save(),
  xp = await js(() => __ch.progression.xp);
await js(() => {
  __ch.progression.award('mission:net-address', 500);
  localStorage.setItem('ch-done', '["term-1","creds-1","net-address"]');
  localStorage.setItem('bp-text', '150');
  localStorage.removeItem('bp-later');
});
await again(); // the app tidies the save when it starts
const played = await save();
await open();
for (const [name, text] of [
  ['cut.json', fs.readFileSync(good, 'utf8').slice(0, 300)],
  ['changed.json', fs.readFileSync(good, 'utf8').replace('creds-1', 'creds-9')],
  ['other.json', '{"hello":1}'],
]) {
  fs.writeFileSync(path.join(tmp, name), text);
  must(/damaged|not a Breachpoint/.test(await load(path.join(tmp, name))), `${name} is refused`);
}
must((await save()) === played, 'and nothing changed');
must(/The backup[\s\S]*Your save now[\s\S]*3 missions/.test(await load(good)), 'both saves are compared first');
await shot('backup');
await page.click('.bk-ask .kbtn:not(.main)');
must((await save()) === played, 'saying no keeps the save');
await load(good);
await restarted('.bk-ask .kbtn.main');
must((await save()) === saved, 'a restore brings everything back, new settings too');
must((await js(() => __ch.progression.xp)) === xp, 'and the app shows it after the restart');
await open();
await shot('backup-undo');
await restarted('.bk-old .kbtn');
must((await save()) === played, 'the save from before can be brought back');
fs.rmSync(tmp, { recursive: true });
await done();
