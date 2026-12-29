/* Walks through the desktop, a mission, live defense and free play, and fails on any page error.
   node test/ui.mjs [folder for screenshots] */
import fs from 'node:fs';
import { serve, launch } from './page.mjs';
const srv = await serve();
const port = srv.address().port;
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.4 });
await page.addInitScript(() => localStorage.setItem('bp-tour', 'done')); // the tour has its own test
const errs = [];
page.on('console', (m) => {
  if (m.type() === 'error') errs.push('console.error: ' + m.text());
});
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(2600); // boot animation
const dir = process.argv[2];
if (dir) fs.mkdirSync(dir, { recursive: true });
const shot = async (n) => {
  if (dir) await page.screenshot({ path: `${dir}/${n}.png` });
};
await page.evaluate(() => window.__ch.session.terms[0]?.focus());
await page.keyboard.type('neofetch');
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
await shot('01-desktop');
// open a mission via the exposed API
await page.evaluate(() => window.__ch.startMission(window.__ch.byId('web-sqli')));
await page.waitForTimeout(900);
await shot('02-mission-sqli');
// type a command in the focused terminal
await page.evaluate(() => {
  const t = window.__ch.session.terms[0];
  t.focus();
});
await page.keyboard.type('nmap -sV shop.tayri.lab');
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
await shot('03-terminal-nmap');
// live mode
await page.evaluate(() => window.__ch.startLive());
await page.waitForTimeout(6000);
await shot('04-live-defense');
// sandbox + map
await page.evaluate(() => window.__ch.startSandbox());
await page.waitForTimeout(1200);
await page.evaluate(() => window.__ch.session.terms[0].focus());
await page.keyboard.type('nmap -sn 10.10.10.0/24');
await page.keyboard.press('Enter');
await page.waitForTimeout(1500);
await shot('05-sandbox-map');
console.log(errs.length ? '\nERRORS:\n' + errs.slice(0, 20).join('\n') : '\nNo console/page errors.');
await browser.close();
srv.close();
process.exit(errs.length ? 1 : 0);
