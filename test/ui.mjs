import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((req, res) => { let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end('nf'); } else { res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); } }); });
await new Promise((r) => srv.listen(0, r)); const port = srv.address().port;
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1.4 });
await page.addInitScript(() => localStorage.setItem('bp-tour', 'done')); // the tour has its own test
const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto(`http://localhost:${port}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(2600); // boot animation
const shot = async (n) => { await page.screenshot({ path: `/mnt/project-files/cyberhelper-shots/${n}.png` }); console.log('shot', n); };
fs.mkdirSync('/mnt/project-files/cyberhelper-shots', { recursive: true });
await page.evaluate(() => window.__ch.session.terms[0]?.focus());
await page.keyboard.type('neofetch'); await page.keyboard.press('Enter');
await page.waitForTimeout(700);
await shot('01-desktop');
// open a mission via the exposed API
await page.evaluate(() => window.__ch.startMission(window.__ch.byId('web-sqli')));
await page.waitForTimeout(900);
await shot('02-mission-sqli');
// type a command in the focused terminal
await page.evaluate(() => { const t = window.__ch.session.terms[0]; t.focus(); });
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
await page.keyboard.type('nmap -sn 10.10.10.0/24'); await page.keyboard.press('Enter');
await page.waitForTimeout(1500); await shot('05-sandbox-map');
console.log(errs.length ? '\nERRORS:\n' + errs.slice(0, 20).join('\n') : '\nNo console/page errors.');
await browser.close(); srv.close();
process.exit(errs.length ? 1 : 0);
