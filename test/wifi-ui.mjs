/* The Airwaves window in Wi-Fi missions and in the boss fight.
   node test/wifi-ui.mjs [screenshot folder] [theme] */
import { openApp } from './page.mjs';
const { page, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: { 'bp-theme': process.argv[3] || 'crimson' },
});
const js = (f, a) => page.evaluate(f, a),
  ws = async (n) => {
    await js((k) => __ch.wm.goWs(k), n);
    await page.waitForTimeout(400);
  },
  start = async (id) => {
    await js((k) => void __ch.startMission(__ch.byId(k)), id);
    await page.waitForTimeout(400);
  },
  hills = (q = '') => page.locator(`.aw-ap${q}`).count();
await js(() =>
  [...document.querySelectorAll('.browser h3')].find((h) => h.textContent === 'Wireless').scrollIntoView(),
);
await shot('1-list');
await start('wifi-survey');
await ws(1);
must((await hills()) === 0 && (await page.locator('.aw-empty').isVisible()), 'nothing is shown before the first scan');
await ws(0);
await type('nmcli dev wifi list');
await page.waitForTimeout(1200);
await shot('2-lesson');
await ws(1);
const all = await js(() => __ch.session.w.air.aps.length);
must((await hills()) === all, 'a scan shows every access point');
must((await hills('.open')) === 2, 'two open networks stand out');
must(/hidden/.test(await page.locator('.aw-plot').textContent()), 'the hidden one has no name yet');
await shot('3-airwaves');
await ws(0);
await type('sudo airmon-ng start wlan0');
await page.waitForTimeout(1000);
await type('sudo airodump-ng wlan0mon');
await page.waitForTimeout(3200);
await shot('4-airodump');
await ws(1);
const name = await js(() => __ch.session.mission._hidden);
must((await page.locator('.aw-plot').textContent()).includes(name), 'listening reveals the hidden name');
must(/monitor mode/.test(await page.locator('.aw-top').innerText()), 'the window shows the mode of the card');
await ws(0);
await type('sudo airmon-ng stop wlan0mon');
await page.waitForTimeout(900);
await type('nmcli dev wifi connect Tayri-Setup');
await page.waitForTimeout(1300);
await type('curl http://192.168.88.1/');
await page.waitForTimeout(500);
must(/FLAG\{/.test(await text()), 'the open network leads to the flag');
await ws(2);
await shot('5-map');
await start('wifi-jam');
await ws(1);
must((await hills()) === 2, 'the sensors show both access points');
must(/of 7 company laptops/.test(await page.locator('.aw-top').innerText()), 'and how many laptops are connected');
await page.waitForSelector('.aw-ap.hit', { timeout: 9000 }).then(
  () => must(true, 'a flood can be seen'),
  () => must(false, 'a flood can be seen'),
);
await shot('6-flood');
await js(() => localStorage.setItem('bp-boss-met', '["mirage"]'));
await js(() => void __ch.fightBoss('mirage'));
await page.waitForSelector('.bintro.on');
await page.keyboard.press('Enter');
await page.waitForSelector('.bintro', { state: 'detached' });
await page.waitForTimeout(400);
await shot('7-boss');
await js(async () => {
  const w = __ch.session.w;
  await w.run(
    w.hosts.ap01,
    'root',
    "sed -i 's/ieee80211w=0/ieee80211w=2/' /etc/hostapd/office.conf && systemctl restart hostapd",
  );
});
await page.waitForTimeout(300);
must((await js(() => __ch.session.fight.at)) === 1, 'signed frames end the first phase');
await shot('8-phase-two');
await ws(1);
must((await hills('.open')) === 1 && (await hills()) === 2, 'the copy appears next to the real one');
await shot('9-twin');
await done();
