/* The forensics missions and their boss on screen.   node test/forensics-ui.mjs [folder] [theme] */
import { openApp } from './page.mjs';
import { MISSIONS } from '../src/missions/missions.js';
const { page, must, shot, type, text, done } = await openApp({
  dir: process.argv[2],
  store: { 'bp-theme': process.argv[3] || 'crimson', 'bp-boss-met': ['ash'] },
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
  [...document.querySelectorAll('.browser h3')].find((h) => /Forensics/.test(h.textContent)).scrollIntoView(),
);
await page.waitForTimeout(400);
await shot('1-cards');
must(
  (await js(() => __ch.MISSIONS?.length ?? document.querySelectorAll('.browser .card').length)) === MISSIONS.length,
  'all missions are listed',
);
await js(() => __ch.startMission(__ch.byId('for-image')));
await page.waitForTimeout(700);
await type('lsblk');
must(await wait(/Kestrel/), 'the stick shows up');
await type('cat /dev/sdb');
await type('sudo cat /dev/sdb');
must(await wait(/binary data, not shown/), 'a disk is not poured over the screen');
await type('sudo dd if=/dev/sdb of=stick.dd bs=1M');
must(await wait(/2\+0 records out/), 'a disk can be copied');
await type('xxd -s 446 -l 66 stick.dd');
await shot('2-image');
await js(() => __ch.startMission(__ch.byId('for-timeline')));
await page.waitForTimeout(700);
await type('fls -r -m / -o 2048 case/web01.dd | mactime > timeline.txt');
await type('grep " 02:" timeline.txt');
must(await wait(/uploads/), 'the timeline is on screen');
await page.waitForTimeout(300);
await shot('3-timeline');
await type('nano case/report.txt');
await page.waitForTimeout(600);
await shot('4-report');
await js(() => __ch.startMission(__ch.byId('for-memory')));
await page.waitForTimeout(700);
await type('vol -f case/ws12.mem windows.pstree');
must(await wait(/WINWORD/), 'the process tree is on screen');
await page.waitForTimeout(300);
await shot('5-memory');
await done();
