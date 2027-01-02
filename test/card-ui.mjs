/* The rank card and the certificates: drawn, saved as a file, and fair about what they claim.
   node test/card-ui.mjs [folder] [theme] */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openApp } from './page.mjs';
const { MISSIONS, TRACKS } = await import('../src/missions/missions.js');
const dir = process.argv[2] || path.join(os.tmpdir(), 'breachpoint-cards'),
  theme = process.argv[3] || 'crimson';
const ids = MISSIONS.filter((m) => ['Forensics', 'Attack', 'Foundations'].includes(m.track))
  .map((m) => m.id)
  .concat(['net-address', 'net-ports', 'def-harden']);
const { page, must, shot, done } = await openApp({
  dir,
  store: {
    'bp-theme': theme,
    'ch-done': ids,
    'bp-bosses': { ash: { wins: 1, level: 'standard', secs: 200, kept: 9, of: 10, grade: 'Clean' } },
    'bp-progress': {
      v: 1,
      awards: { 'boss:ash': 250, 'boss:moth': 250 },
      days: { '2026-12-26': { secs: 80, tries: 1 } },
      stats: {},
      got: { 'track-forensics': Date.UTC(2026, 11, 28) },
    },
  },
});
const js = (f, a) => page.evaluate(f, a),
  save = async (n) => {
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('.page.on .cd-save')]);
    await d.saveAs(`${dir}/${n}.png`);
    const b = fs.readFileSync(`${dir}/${n}.png`);
    return {
      name: d.suggestedFilename(),
      w: b.readUInt32BE(16),
      h: b.readUInt32BE(20),
      png: b.toString('latin1', 1, 4) === 'PNG',
    };
  };
await js(() => {
  __ch.wm.goWs(3);
  __ch.openCard();
});
await page.waitForSelector('.cd-pic');
await page.waitForTimeout(700);
must(
  (await page.locator('.cd-list button:disabled').count()) === TRACKS.length - 3,
  'unfinished categories have no certificate',
);
await page.fill('.cd-name input', '');
let f = await save('rank-noname');
must(f.name === 'breachpoint-rank.png' && f.png, 'a card without a name works');
await page.fill('.cd-name input', 'Sam K.');
f = await save('rank');
must(
  f.png && f.w === 1600 && f.h === 900 && f.name === 'breachpoint-rank-sam-k.png',
  `the rank card is saved as ${f.name}, ${f.w} x ${f.h}`,
);
await shot('window');
await page.fill('.cd-name input', 'נועם \u202e Maximilian Featherstone');
f = await save('rank-long');
must(f.png && (await js(() => !/\u202e/.test(localStorage.getItem('bp-name')))), 'a long name in two alphabets fits');
await page.fill('.cd-name input', 'Sam K.');
await page.click('.cd-list button:has-text("Forensics")');
await page.waitForTimeout(400);
f = await save('cert');
must(f.name === 'breachpoint-forensics-sam-k.png' && f.h === 1130, 'the certificate is saved');
await shot('window-cert');
await page.click('.cd-list button:has-text("Attack")');
await page.waitForTimeout(300);
await save('cert-attack');
/* finishing the last mission of a category offers the certificate */
await js(() => {
  for (const id of ['nd-firewall', 'nd-segment', 'nd-arp']) {
    const m = __ch.byId(id);
    __ch.progression.done.add(id);
    __ch.progression.mission(m, 'standard');
  }
});
await page.waitForSelector('.cert-t', { timeout: 9000 });
await page.click('.cert-t');
await page.waitForTimeout(500);
must(
  (await js(() => document.querySelector('.cd-list .on b').textContent)) === 'Network Defense',
  'the pop-up opens the right certificate',
);
await js(() => __ch.openProfile());
await page.waitForTimeout(400);
must((await page.locator('.page.on .pf-card').count()) === 1, 'the rank window leads to the card');
await shot('profile');
await done();
