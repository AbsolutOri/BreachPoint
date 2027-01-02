/* Scripts on screen: several lines at the prompt, the editor and its first mistake, the sample in a hint, the boss.
   node test/scripting-ui.mjs [screenshot folder] [theme] */
import { openApp } from './page.mjs';
const { page, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: { 'bp-theme': process.argv[3] || 'crimson', 'bp-boss-met': ['legion'] },
});
const js = (f, a) => page.evaluate(f, a),
  wait = async (re) => {
    for (let i = 0; i < 80; i++) {
      if (re.test(await text())) return true;
      await page.waitForTimeout(100);
    }
    return false;
  };
await js(() =>
  [...document.querySelectorAll('.browser h3')].find((h) => h.textContent === 'Scripting').scrollIntoView(),
);
await page.waitForTimeout(400);
await shot('1-cards');

/* a loop typed over several lines */
await js(() => __ch.startMission(__ch.byId('sc-loop')));
await page.waitForTimeout(700);
await type('for i in 1 2 3');
await type('do');
await type('echo "round $((i * 10))"');
await shot('2-open');
must(!/round 10/.test(await text()), 'nothing runs before the block is closed');
await type('done');
must(await wait(/round 30/), 'the block runs when it is closed');
await type('if true; then');
await page.keyboard.press('Control+c');
await type('echo back at the prompt');
must(await wait(/\nback at the prompt/), 'Ctrl+C drops an open block');
await shot('3-loop');

/* the editor */
await type('nano try.sh');
await page.waitForSelector('.editor textarea');
await page.locator('.editor textarea').click();
await page.keyboard.type('#!/bin/bash\nfor i in 1 2; do\necho $i\n');
await page.waitForTimeout(1300);
must(await page.locator('.editor .wrong').isVisible(), 'the editor points at the block that is still open');
await shot('4-editor-open');
await page.keyboard.type('done');
await page.waitForTimeout(1300);
must(!(await page.locator('.editor .wrong').isVisible()), 'and is quiet again when it is closed');
await page.keyboard.press('Control+s');
await page.waitForTimeout(300);
await shot('5-editor');
await type('bash try.sh');
must(await wait(/\n1\n2\n/), 'the script runs');

/* the sample under a hint */
await js(() => __ch.startMission(__ch.byId('sc-watch')));
await page.waitForTimeout(700);
const id = await js(() => __ch.session.mission._hurt);
await type('answer ' + id);
await page.waitForTimeout(700);
await page.locator('.step').nth(1).locator('.hintbtn').click();
await page.waitForTimeout(400);
must(await page.locator('.step .sample').first().isVisible(), 'the hint shows a whole script');
await shot('6-hint');

/* the boss */
await js(() => void __ch.fightBoss('legion'));
await page.waitForSelector('.bintro.on');
await page.keyboard.press('Enter');
await page.waitForSelector('.bintro', { state: 'detached' });
await page.waitForTimeout(600);
await shot('7-boss');
for (let i = 0; i < 4 && (await js(() => __ch.session.fight.at)) === 0; i++) {
  await type('for m in $(cat machines.txt); do ssh ops@$m sudo pkill -f legion; done');
  await page.waitForTimeout(1500);
}
must((await js(() => __ch.session.fight.at)) === 1, 'one loop ends the first phase');
await page.getByText('Show how').click();
await page.waitForTimeout(400);
must(await page.locator('.sample').last().isVisible(), 'the boss shows a whole script too');
await shot('8-phase-2');
await done();
