/* Continue on start and the text size, used like a player.
   node test/comfort-ui.mjs [folder for screenshots] [theme] */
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
await done();
