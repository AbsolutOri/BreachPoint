/* Drives XP, ranks and the daily challenge in a real browser window. Usage: node test/progress-ui.mjs [screenshot folder] */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const OUT = process.argv[2]; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(e ? 'nf' : d); }); });
await new Promise((r) => srv.listen(0, r));
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const shot = (n) => OUT && page.screenshot({ path: `${OUT}/${n}.png` });
const load = async () => { await page.goto(`http://localhost:${srv.address().port}/index.html`); await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 }); await page.waitForFunction(() => window.__ch.session); };
/* an Alpha save: four finished missions and nothing else */
await page.addInitScript(() => { if (!localStorage.getItem('ch-done')) localStorage.setItem('ch-done', JSON.stringify(['term-1', 'term-2', 'recon-1', 'web-sqli'])); });
await page.addInitScript(() => localStorage.setItem('bp-tour', 'done')); // the tour has its own test
await load(); await shot('1-old-save');
const xp = () => page.evaluate(() => window.__ch.progression.xp);
const first = await xp(); assert.ok(first >= 550, 'old missions count');
/* finish a mission: XP, achievement and a new rank */
await page.evaluate(() => { const c = window.__ch; c.startMission(c.byId('privesc-1')); c.session.win(); });
await page.waitForFunction(() => document.querySelector('.term').innerText.includes('deploy@web01 ~')); // the mission logs in for you
assert.ok(!(await page.innerText('.term')).includes('<span'));
await page.waitForSelector('#promote'); await page.waitForTimeout(900); await shot('2-new-rank'); assert.ok((await xp()) > first);
await page.waitForSelector('#promote', { state: 'detached', timeout: 8000 });
await page.evaluate(() => window.__ch.startSandbox()); await page.click('.pchip:not(.day)'); await page.waitForTimeout(300); await shot('3-profile'); assert.ok(await page.isVisible('.pf-ranks .now'));
/* daily: wrong answer, right answer through the terminal, reload */
await page.click('.pchip.day'); await page.waitForTimeout(300); await shot('4-daily');
await page.fill('.dy-a input', 'wrong'); await page.press('.dy-a input', 'Enter'); assert.match(await page.textContent('.dy-msg'), /not it/); assert.ok(await page.isVisible('.dy-msg.no'));
const before = await xp(); const ans = await page.evaluate(() => [...window.__ch.session.validFlags][0]);
await page.evaluate(() => window.__ch.session.terms[0].focus()); await page.keyboard.type('submit ' + ans); await page.keyboard.press('Enter'); await page.waitForSelector('.dy-msg.ok'); await page.waitForTimeout(500); await shot('5-daily-solved');
assert.ok((await xp()) >= before + 75); const kept = await xp(); assert.equal(await page.isVisible('.pchip .todo'), false);
await load(); assert.equal(await xp(), kept); await page.click('.pchip.day'); assert.match(await page.textContent('.dy-msg'), /already solved/);
/* events from the campaign and difficulty levels */
const m0 = await xp(); await page.evaluate(() => { for (let i = 0; i < 2; i++) { window.dispatchEvent(new CustomEvent('bp-complete', { detail: { kind: 'mission', id: 'term-1', level: 'expert' } })); window.dispatchEvent(new CustomEvent('bp-complete', { detail: { kind: 'chapter', id: 'c1', level: 'standard' } })); window.dispatchEvent(new CustomEvent('bp-campaign-end', { detail: {} })); } window.dispatchEvent(new CustomEvent('bp-complete', { detail: { kind: 'mission', id: 'nope' } })); });
assert.equal((await xp()) - m0, 50 + 200 + 500);
await page.setViewportSize({ width: 1024, height: 680 }); await page.waitForTimeout(300); await shot('6-small');
assert.equal(await page.evaluate(() => document.querySelector('#bar').scrollWidth <= document.querySelector('#bar').clientWidth), true, 'bar fits');
/* the guided tour stays in charge: no windows and no promotion screen over it */
await page.evaluate(() => { window.__ch.runTour(); window.__ch.progression.award('test', 9000, 'Test'); for (const c of document.querySelectorAll('.pchip')) c.click(); }); await page.waitForTimeout(1800);
assert.deepEqual(await page.evaluate(() => [!!document.querySelector('#promote'), !!document.querySelector('.profile')]), [false, false]);
await page.click('.kbrief .kbtn:not(.main)'); await page.waitForSelector('#promote', { timeout: 6000 });
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'progress UI: ok'); await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
