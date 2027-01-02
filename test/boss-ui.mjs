/* Boss fights in the browser: cards, a win, a loss, pause and saved records.
   node test/boss-ui.mjs [screenshot folder] [theme] */
import { openApp } from './page.mjs';
import { TRACKS } from '../src/missions/missions.js';
const theme = process.argv[3] || 'crimson';
/* an old save from before boss fights existed */
const { page, errs, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: {
    'bp-theme': theme,
    'ch-done': ['term-1', 'term-2'],
    'bp-progress': { v: 1, awards: { 'mission:term-1': 100, 'mission:term-2': 100 }, days: {}, stats: {}, got: {} },
  },
});
const js = (f, a) => page.evaluate(f, a),
  step = (n) =>
    js((n) => {
      const f = __ch.session.fight;
      for (let i = 0; i < n && !f.over; i++) f.step(1);
    }, n);
const xp0 = await js(() => __ch.progression.xp);
must((await page.locator('.browser .bcard').count()) === TRACKS.length, 'every category ends in a boss card');
must(xp0 >= 200, 'an old save keeps its XP');
await js(() => document.querySelectorAll('.bcard')[1].scrollIntoView({ block: 'end' }));
await shot('1-list');
/* the first time: the knight speaks, then the name, then the fight */
await page.click('.bcard[data-boss="moth"]');
await page.waitForSelector('.kbrief.on', { timeout: 6000 });
must(await js(() => __ch.session.w.paused), 'nothing happens while the knight speaks');
await page.waitForTimeout(700);
await shot('2-briefing');
for (let i = 0; i < 9 && (await page.locator('.kbrief:not(.out)').count()); i++) {
  await page.keyboard.press('Enter');
  await page.waitForTimeout(90);
}
await page.waitForSelector('.bintro.on');
await page.waitForTimeout(500);
await shot('3-name');
await page.keyboard.press('Enter');
await page.waitForSelector('.bintro', { state: 'detached' });
must(
  await js(() => !__ch.session.w.paused && document.activeElement?.closest('.term') != null),
  'the clock runs and the terminal has the focus',
);
/* pause covers the screens and stops the clock */
await page.click('button.tray:has-text("Pause")');
const left = await js(() => __ch.session.fight.left);
await page.keyboard.type('ls');
await page.waitForTimeout(1500);
await shot('4-pause');
await page.keyboard.press('Alt+w');
must(
  await js(
    (l) => __ch.wm.wss[0].length === 2 && __ch.session.fight.left === l && !__ch.session.terms[0].input.value,
    left,
  ),
  'pause stops the clock and the keyboard',
);
await page.click('.bpause .main');
await page.waitForTimeout(1300);
must(await js((l) => __ch.session.fight.left < l, left), 'and the fight goes on');
/* a full win, typed */
const line = async (l) => {
  await js(() => (__ch.session.terms[0].out.innerHTML = ''));
  await type(l);
  await page.waitForFunction(() => !__ch.session?.terms[0] || !__ch.session.terms[0].busy);
  return text();
};
const kill = async () => {
  const o = await line('ps aux');
  await line(`sudo kill ${o.match(/^\S+\s+(\d+).*--watch/m)?.[1]}`);
};
await step(35);
await shot('5-hurt');
await kill();
await page.click('.bf-task .hintbtn');
must((await page.innerText('.bf-task .hint')).includes('systemctl'), 'the second task shows how');
await step(9);
await page.waitForTimeout(500);
await shot('6-react');
await line('sudo systemctl disable --now font-cache');
await kill();
await line('chmod o-w archive');
await page.waitForTimeout(300);
await shot('7-last');
const sums = await line('sha256sum -c archive.sha256'),
  bad = sums.match(/(\S+): FAILED\s*\n/)?.[1];
await line(`rm ${bad}`);
await page.waitForSelector('.bend.won', { timeout: 6000 });
await page.waitForTimeout(1000);
await shot('8-won');
must(/Clean|Untouched|Scarred/.test(await page.innerText('.bend')), 'the result is shown');
const got = await js(() => ({
  xp: __ch.progression.xp,
  has: __ch.progression.has('boss-1'),
  rec: JSON.parse(localStorage.getItem('bp-bosses')).moth,
}));
must(got.xp >= xp0 + 300 && got.has && got.rec.wins === 1, 'XP, the achievement and the record are saved');
must(
  /Up next/.test(await page.innerText('.be-next')) && (await page.innerText('.bend .main')) === 'Next mission',
  'a win offers the next mission',
);
for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
must(await js(() => document.activeElement.matches('.bend .main')), 'Tab goes round all four buttons');
await page.click('.bend .kbtn:has-text("Back to the missions")');
await page.waitForSelector('.bend', { state: 'detached' });
must((await page.innerText('.bcard[data-boss="moth"]')).includes('Beaten in'), 'the card shows the best run');
await page.waitForTimeout(400);
await shot('9-beaten');
/* a second win pays nothing twice */
must(
  await js(() => {
    const p = __ch.progression,
      a = p.xp;
    p.boss({ id: 'moth', name: 'Moth' }, 'standard', { grade: 'Clean' });
    return p.xp === a;
  }),
  'winning again pays nothing twice',
);
/* a loss, and another try without the briefing */
await js(() => {
  localStorage.setItem('bp-boss-met', '["warden"]');
  __ch.fightBoss('warden');
});
await page.waitForSelector('.bintro');
await page.waitForTimeout(300);
await page.click('.bintro');
await page.waitForTimeout(700);
await js(() => {
  __ch.session.fight.s.trace = 97;
  __ch.session.fight.s.noise = 0;
});
await step(1);
await page.waitForTimeout(700);
await shot('10-trace');
await js(() => {
  const f = __ch.session.fight;
  f.s.trace = 100;
  f.s.noise = 14;
  f.step(1);
});
await page.waitForSelector('.bend.lost', { timeout: 6000 });
await page.waitForTimeout(900);
await shot('11-lost');
await page.click('.bend .main');
await page.waitForSelector('.bintro');
must(!(await page.locator('.kbrief').count()), 'the next try goes straight to the fight');
/* leaving in the middle of everything */
await js(() => __ch.startSandbox());
await page.waitForTimeout(5200);
must(
  !(await page.locator('.bfight, .bscar, .bend, .bpause, .radio').count()) &&
    (await js(() => !document.querySelector('.tray.live'))),
  'leaving a fight leaves nothing behind',
);
/* expert shows the goal only; beginner shows how */
for (const [lv, id] of [
  ['expert', 'rot'],
  ['beginner', 'tenant'],
]) {
  await js(
    ([lv, id]) => {
      localStorage.setItem('bp-difficulty', lv);
      localStorage.setItem('bp-boss-met', JSON.stringify([id]));
      __ch.fightBoss(id);
      __ch.session.fight;
    },
    [lv, id],
  );
  await page.waitForSelector('.bintro');
  await page.waitForTimeout(300);
  await page.click('.bintro');
  await page.waitForTimeout(700);
  await step(70);
  await page.waitForTimeout(500);
  await shot(`12-${lv}`);
  must(
    (await page.locator('.bf-task .hint.show').count()) === (lv === 'beginner' ? 1 : 0),
    `${lv} shows the right amount of help (level ${await js(() => __ch.session.level)})`,
  );
}
/* damaged records do not stop the app */
await js(() => {
  localStorage.setItem('bp-bosses', '[1,2');
  localStorage.setItem('bp-boss-met', '7');
});
await page.reload();
await page.waitForFunction(() => document.querySelector('.browser .bcard') && !document.querySelector('#boot'), null, {
  timeout: 15000,
});
must((await page.locator('.bcard').count()) === TRACKS.length, 'a damaged record is ignored');
await done();
