/* The Mail window in a phishing mission and in the boss fight.
   node test/phishing-ui.mjs [screenshot folder] [theme] */
import { openApp } from './page.mjs';
const { page, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: { 'bp-theme': process.argv[3] || 'crimson' },
});
const js = (f, a) => page.evaluate(f, a),
  ws = async (n) => {
    await js((k) => __ch.wm.goWs(k), n);
    await page.waitForTimeout(400);
  };
await js(() =>
  [...document.querySelectorAll('.browser h3')].find((h) => h.textContent === 'Phishing').scrollIntoView(),
);
await shot('1-list');
await js(() => __ch.startMission(__ch.byId('ph-inbox')));
await page.waitForTimeout(500);
await type('inbox');
await page.waitForTimeout(300);
await shot('2-lesson');
await ws(1);
must((await page.locator('.ml-row').count()) === 9, 'the Mail window lists nine messages');
const fakes = await js(() => __ch.session.w.inbox.list.filter((m) => m.fake).map((m) => m.n));
const full = await js(() => __ch.session.mission._full);
await page
  .locator('.ml-row')
  .nth(full - 1)
  .click();
must(!/tayri-lab\.example/.test(await page.locator('.ml-head').innerText()), 'the address is not shown at first');
await page.locator('.ml-link').hover();
must(
  /^Leads to https:\/\/intranet\.tayri\.lab\.\w/.test(await page.locator('.ml-target').innerText()),
  'a link shows its target',
);
await shot('3-mail');
await page.getByRole('button', { name: 'Show source' }).click();
must(/Received: from/.test(await page.locator('.ml-src').innerText()), 'the source shows the headers');
await shot('4-source');
for (let i = 1; i <= 9; i++) {
  await page
    .locator('.ml-row')
    .nth(i - 1)
    .click();
  await page.locator(`.ml-foot .${fakes.includes(i) ? 'report' : 'keep'}`).click();
}
must((await page.locator('.ml-row[data-verdict="report"]').count()) === 5, 'five messages are reported');
must(await js(() => __ch.session.stepDone(2)), 'the buttons finish the step');
await page.locator('.ml-row').nth(8).focus();
await page.keyboard.press('ArrowUp');
must(
  (await js(() => document.activeElement.querySelector('i')?.textContent)) === '8',
  'the arrow keys move through the list',
);
await shot('5-sorted');
await ws(0);
await type('labcheck');
await page.waitForTimeout(900);
must(/Your flag: FLAG/.test(await text()), 'labcheck gives the flag');
await js(() => __ch.startMission(__ch.byId('ph-wave')));
await page.waitForTimeout(400);
await ws(1);
must((await page.locator('.ml-foot .report').count()) === 0, 'there is nothing to sort in the other missions');
await shot('6-wave');
await ws(2);
await shot('7-map');
/* the boss: sorting with the buttons, then the message that arrives on its own */
await js(() => localStorage.setItem('bp-boss-met', '["siren"]'));
await js(() => void __ch.fightBoss('siren'));
await page.waitForSelector('.bintro.on');
await page.keyboard.press('Enter');
await page.waitForSelector('.bintro', { state: 'detached' });
await page.waitForTimeout(400);
await shot('8-boss');
await ws(1);
const held = await js(() => __ch.session.w.inbox.list.map((m) => m.fake));
for (const [i, fake] of held.entries()) {
  await page.locator('.ml-row').nth(i).click();
  await page.locator(`.ml-foot .${fake ? 'report' : 'keep'}`).click();
}
await page.waitForTimeout(300);
must((await page.locator('.ml-row').count()) === held.length + 1, 'message 8 arrives in the open window');
must((await js(() => __ch.session.fight.at)) === 1, 'and the fight moves on');
await ws(0);
await shot('9-phase-two');
await done();
