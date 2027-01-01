/* A purple team mission in the browser: both halves, the side switch and a restart.
   node test/purple-ui.mjs [screenshot folder] [theme] */
import { openApp } from './page.mjs';
const { page, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: { 'bp-theme': process.argv[3] || 'crimson' },
});
const js = (f, a) => page.evaluate(f, a),
  step = (i) => js((k) => __ch.session.stepDone(k), i),
  lit = () => js(() => document.querySelector('.sides .on')?.textContent);
const wait = async (re) => {
  for (let i = 0; i < 120; i++) {
    if (re.test(await text())) return true;
    await page.waitForTimeout(100);
  }
  return false;
};
await js(() =>
  [...document.querySelectorAll('.browser h3')].find((h) => h.textContent === 'Purple Team').scrollIntoView(),
);
await shot('1-list');
await js(() => __ch.startMission(__ch.byId('pt-key')));
await page.waitForTimeout(500);
must((await lit()) === 'Attack', 'the mission starts on the attacking side');
await type('curl -s -o deploy.key http://shop.tayri.lab/old/deploy.key');
await type('chmod 600 deploy.key');
await type('ssh -i deploy.key deploy@shop.tayri.lab');
await wait(/Linux web01/);
await type('cat customers.csv');
must(await wait(/nora@mail\.lab/), 'the attack works');
await shot('2-attack');
await type('defend');
must(await wait(/They have the customer list/), 'the attack is repeated');
must((await lit()) === 'Defend' && (await step(3)), 'the lesson shows the defending side');
await shot('3-defend');
await type('ssh ops@web01');
await type('sudo rm -r /var/www/shop/old');
await type('replay');
must(await wait(/It still ends with/), 'closing the leak is not enough');
await type("sudo sed -i '/laptop/d' /home/deploy/.ssh/authorized_keys");
await type('replay');
must(await wait(/It is stopped before/), 'the repaired server holds');
await shot('4-held');
await js(() => __ch.wm.goWs(2));
await page.waitForTimeout(400);
await shot('5-map');
await js(() => __ch.wm.goWs(1));
await page.waitForTimeout(400);
await shot('6-logs');
await js(() => __ch.wm.goWs(0));
await type('answer deploy.key');
await type('labcheck');
await wait(/Your flag/);
await type('submit ' + (await text()).match(/Your flag: (\S+)/)[1]);
await page.waitForTimeout(500);
must(await js(() => document.querySelector('.win-badge.show') !== null || __ch.session._won), 'the mission can be won');
/* a new terminal belongs to the side you are on, and a restart goes back to the attack */
await page.keyboard.press('Alt+Enter');
await page.waitForTimeout(300);
must((await js(() => __ch.session.terms.at(-1).sh.f.h.name)) === 'soc', 'new terminals open on the defense console');
await js(() => __ch.startMission(__ch.byId('pt-key')));
await page.waitForTimeout(400);
must((await lit()) === 'Attack', 'started again, it is the attack once more');
await done();
