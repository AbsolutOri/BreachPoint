/* Drives the mission screens in a headless browser with real key presses.
   node test/ui-missions.mjs [folder for screenshots] [theme] */
import fs from 'node:fs';
import { serve, launch } from './page.mjs';
import { MISSIONS } from '../src/missions/missions.js';
const [dir, theme = 'crimson'] = process.argv.slice(2);
const srv = await serve();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
page.setDefaultTimeout(8000);
const errs = [];
page.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text());
});
page.on('pageerror', (e) => errs.push(e.message));
if (dir) fs.mkdirSync(dir, { recursive: true });
const shot = async (n) => {
  if (dir) await page.screenshot({ path: `${dir}/${n}.png` });
};
const must = (ok, t) => {
  console.log(ok ? 'ok    ' : 'FAILED', t);
  if (!ok) errs.push(t);
};
await page.addInitScript((t) => {
  localStorage.setItem('bp-tour', 'done');
  localStorage.setItem('bp-theme', t);
}, theme);
await page.goto(`http://localhost:${srv.address().port}/index.html`);
await page.waitForFunction(() => window.document.querySelector('.browser .card'), null, { timeout: 15000 });
await page.waitForTimeout(700);
const start = async (id) => {
  await page.evaluate((i) => __ch.startMission(__ch.byId(i)), id);
  await page.waitForTimeout(500);
  await focus(0);
};
const focus = (i) => page.evaluate((k) => __ch.session.terms[k].focus(), i);
const type = async (l) => {
  await page.keyboard.type(l);
  await page.keyboard.press('Enter');
};
const text = (i = 0) => page.evaluate((k) => __ch.session.terms[k].out.innerText, i);
const step = (i) => page.evaluate((k) => __ch.session.stepDone(k), i);
const wait = async (re, i = 0) => {
  for (let t = 0; t < 60; t++) {
    if (re.test(await text(i))) return true;
    await page.waitForTimeout(100);
  }
  return false;
};

const cards = await page.evaluate(() => {
  const b = document.querySelector('.browser');
  return (
    b && { cards: b.querySelectorAll('.card').length, heads: [...b.querySelectorAll('h3')].map((h) => h.textContent) }
  );
});
must(cards?.cards === MISSIONS.length, `the picker shows ${MISSIONS.length} missions in: ${cards?.heads.join(', ')}`);
await shot('picker');

await start('creds-1');
await type('ssh deploy@shop.tayri.lab');
await wait(/ssh deploy/);
await page.waitForFunction(() => __ch.session.terms[0].pendingPrompt);
await type('dragon2025');
must(await wait(/Linux web01/), 'an SSH password can be typed');
must(!/dragon2025/.test(await text()), 'the password is not shown');
await type('ping web01');
await wait(/icmp_seq=1/);
await page.keyboard.press('Control+c');
must(await wait(/ping statistics[\s\S]*\^C/), 'Ctrl+C stops a running command');
await type('whoami');
must(await wait(/\ndeploy\n/), 'the prompt works again afterwards');

await start('net-address');
await type('ip addr');
await wait(/scope global/);
await page.fill('.step.active .ask input', '1.2.3.4');
await page.click('.step.active .ask button');
must(await page.$eval('.step.active .say', (e) => /Not quite/.test(e.textContent)), 'a wrong answer gets a pointer');
await shot('question');
const ip = (await text()).match(/inet (10\.20\S+)\//)[1];
await page.fill('.step.active .ask input', ip);
await page.keyboard.press('Enter');
await page.waitForTimeout(200);
must(await step(0), 'the right answer in the lesson panel closes the step');
await focus(0);
await type('ip route');
await wait(/default via/);
await type('answer 10.20.5.1');
must(await wait(/Correct\./), 'answers work in the terminal too');
must(await step(1), 'and close the step');

await start('pkt-handshake');
await page.keyboard.press('Meta+Enter');
await page.waitForTimeout(400);
must((await page.evaluate(() => __ch.session.terms.length)) === 2, 'Alt+Enter opens a second terminal');
await focus(0);
await type('sudo tcpdump -n -c 3 host 10.10.10.20');
await wait(/listening/);
await focus(1);
await type('nc -zv 10.10.10.20 80');
must(await wait(/3 packets captured/), 'one terminal sees the traffic of the other');
must(await step(0), 'the handshake step closes');
await shot('handshake');

await page.waitForTimeout(3500);
await start('nd-segment');
await page.evaluate(() => __ch.wm.goWs(2));
await page.waitForTimeout(400);
await shot('map');
await start('net-trouble');
await page.evaluate(() => __ch.wm.goWs(2));
await page.waitForTimeout(300);
await shot('map-down');
await start('def-ransom');
await page.evaluate(() => __ch.wm.goWs(1));
await page.waitForTimeout(500);
await shot('soc');
/* restart: a broken lab comes back whole, and only the second click does it */
await start('term-1');
await type('rm welcome.txt');
await page.waitForTimeout(300);
await page.evaluate(() => (__ch.old = __ch.session));
await page.click('.again');
must(
  (await page.innerText('.again')) === 'Click again to restart' &&
    (await page.evaluate(() => __ch.session === __ch.old)),
  'the first click on Restart only asks',
);
await shot('restart');
await page.waitForTimeout(3200);
must((await page.innerText('.again')) === 'Restart', 'and it forgets after three seconds');
await page.click('.again');
await page.click('.again');
await page.waitForTimeout(500);
must(await page.evaluate(() => __ch.session !== __ch.old && __ch.old.w.dead), 'the second click starts a new lab');
await page.keyboard.type('ls');
await page.keyboard.press('Enter');
must(await wait(/welcome\.txt/), 'the deleted file is back, and the terminal has the keys');

/* the way on: next mission, boss, next category, nothing left */
const win = async (id, also = []) => {
  await page.evaluate(
    ([i, more]) => {
      __ch.startMission(__ch.byId(i));
      for (const m of more) __ch.finished.add(m);
    },
    [id, also],
  );
  await page.waitForTimeout(300);
  must(await page.$eval('.next-up', (e) => e.hidden), `${id}: no way on before the end`);
  await page.evaluate(() => {
    __ch.session.mission.steps.forEach((s) => (s.check = () => true));
    __ch.session.w.emit('x');
  });
  await page.waitForTimeout(900);
  return page.innerText('.next-up');
};
const ids = await page.evaluate(() => __ch.missions.map((m) => [m.id, m.track]));
const inTrack = (t) => ids.filter((x) => x[1] === t).map((x) => x[0]);
const base = inTrack('Foundations');
await page.evaluate(() => (__ch.sound.played.length = 0));
must(/Up next[\s\S]*Next mission/.test(await win(base[0])), 'a finished mission offers the next one');
const heard = await page.evaluate(() => [...__ch.sound.played]);
must(heard.includes('recon') && !heard.includes('complete'), 'the radar ping comes with "Mission complete"');
await shot('next-mission');
await page.waitForTimeout(3000);
must((await page.evaluate(() => __ch.session.mission.id)) === base[0], 'it never goes on by itself');
await shot('next-mission-later');
await page.click('.next-up button');
await page.waitForTimeout(400);
must((await page.evaluate(() => __ch.session.mission.id)) === base[1], 'the button starts it');
must(/final fight[\s\S]*Moth[\s\S]*Boss fight/.test(await win(base.at(-1), base)), 'then comes the boss');
await page.click('.next-up button');
await page.waitForSelector('.kbrief');
await page.click('.kbrief .kbtn:has-text("Skip")');
await page.waitForSelector('.kbrief', { state: 'detached' });
await page.evaluate(() => {
  const all = Object.fromEntries(
    __ch.bosses.map((b) => [b.id, { wins: 1, level: 'standard', secs: 9, grade: 'Clean' }]),
  );
  localStorage.setItem('bp-bosses', JSON.stringify(all));
});
must(/Next category: Networking Basics/.test(await win(base[2], base)), 'then the next category');
must(
  /Nothing left[\s\S]*All missions/.test(
    await win(
      base[3],
      ids.map((x) => x[0]),
    ),
  ),
  'and at the end the list',
);
await page.waitForTimeout(3000);
await shot('nothing-left');
await page.click('.next-up button');
await page.waitForSelector('.browser .card');
console.log(errs.length ? '\nERRORS:\n' + errs.join('\n') : '\nAll good, no page errors.');
await browser.close();
srv.close();
process.exit(errs.length ? 1 : 0);
