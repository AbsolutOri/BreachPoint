/* Glossary in the running app, in headless Chromium. Usage: node test/glossary-ui.mjs [screenshot folder] */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const ROOT = new URL('../static/', import.meta.url).pathname, OUT = process.argv[2];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } });
let bad = 0; const check = (ok, msg) => { console.log(ok ? 'ok  ' : 'FAIL', msg); if (!ok) bad++; };
page.on('pageerror', (e) => check(false, 'page error: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') check(false, 'console: ' + m.text()); });
const shot = async (n) => { if (OUT) { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${n}.png` }); } };
const card = page.locator('.gl-card'), typed = () => page.evaluate(() => window.__ch.session.terms[0].input.value);
await page.addInitScript(() => localStorage.setItem('bp-tour', 'done')); // the tour has its own test
await page.goto(`http://localhost:${srv.address().port}/index.html`); await page.waitForSelector('#boot', { state: 'detached' });

await page.evaluate(() => window.__ch.startMission(window.__ch.byId('recon-1')));
await page.evaluate(() => window.__ch.session.terms[0].focus());
await page.waitForTimeout(400);
await page.keyboard.type('nmap -s');
await page.locator('.lesson .gl[data-gl="reconnaissance"]').first().click();
check(await card.isVisible() && /Gathering information/.test(await card.innerText()), 'clicking a mission term explains it');
await shot('glossary-card');
await page.keyboard.type('n 10');
check(await typed() === 'nmap -sn 10', 'typing in the terminal carries on while the card is open');
await card.locator('.gl-see button').first().click();
check(/Enumeration/.test(await card.innerText()), 'related terms open inside the card');
await page.keyboard.press('Escape');
check(await card.count() === 0, 'Escape closes the card');
check(await typed() === 'nmap -sn 10', 'terminal input is untouched');
await page.evaluate(() => window.__ch.session.terms[0].focus());
await page.keyboard.type('.10.10.0/24'); await page.keyboard.press('Enter');
await page.waitForFunction(() => /scanned in|hosts up/.test(document.querySelector('.term-out').textContent), null, { timeout: 15000 }).catch(() => {});
check(await page.locator('.term-out .gl').count() === 0, 'terminal output has no links in it');
const at = await page.evaluate(() => { const w = document.createTreeWalker(document.querySelector('.term-out'), 4), r = document.createRange(); while (w.nextNode()) { const i = w.currentNode.data.indexOf('nmap'); if (i >= 0) { r.setStart(w.currentNode, i); r.setEnd(w.currentNode, i + 4); const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; } } });
await page.mouse.click(...at); check(await card.count() === 0, 'a plain click in the terminal opens nothing');
await page.keyboard.down('Control'); await page.mouse.click(...at); await page.keyboard.up('Control');
check(await card.count() === 1 && /which ports they have open/.test(await card.innerText()), 'Ctrl+click in the terminal explains the word');
await card.getByText('Open in glossary').click();
check(await page.locator('.glossary .gl-detail h4').innerText() === 'nmap', 'the card opens its entry in the glossary');
await shot('glossary-tiled');
await page.keyboard.press('F1');
check(await page.locator('.glossary').count() === 1, 'F1 reuses the open glossary');

await page.evaluate(() => { const w = window.__ch.wm; w.goWs(4); });
await page.evaluate(() => { const w = window.__ch.wm; const g = w.wss[0].find((x) => x.app.glossary); w.goWs(0); w.close(g); w.goWs(4); window.__ch.openGlossary('subnet'); });
await page.locator('.gl-q input').fill('sql');
check(/^SQL/.test(await page.locator('.gl-list button .nm').first().innerText()), 'search puts the best match first');
await page.keyboard.press('Enter'); await shot('glossary-window');
await page.locator('.gl-chips button', { hasText: 'Networking' }).click(); await page.locator('.gl-q input').fill('');
check(await page.locator('.gl-list .gl-cat').evaluateAll((x) => x.length > 30 && x.every((y) => y.textContent === 'Networking')), 'category filter works');
await page.locator('.gl-q input').fill('zzzz'); check(/Nothing matches/.test(await page.locator('.gl-list').innerText()), 'empty search says so');

await page.locator('.gl-q input').fill('hydra'); await page.locator('.gl-all').click();
check(await page.locator('.gl-list button .nm').first().innerText() === 'hydra', 'a filtered-out word can be searched everywhere');
if (OUT) for (const t of ['archblue', 'graphite', 'evergreen', 'daylight']) { await page.evaluate((x) => { document.documentElement.dataset.theme = x; }, t); await page.locator('.gl-q input').fill('hydra'); await page.keyboard.press('Enter'); await shot('glossary-' + t); }

/* keyboard, and a card at the bottom edge of the screen */
await page.evaluate(() => window.__ch.startMission(window.__ch.byId('def-hunt'))); await page.waitForTimeout(400);
await page.setViewportSize({ width: 1000, height: 560 });
await page.locator('.lesson .step .do .gl').last().scrollIntoViewIfNeeded();
const last = page.locator('.lesson .step .do .gl').last(); await last.focus(); await page.waitForTimeout(200); await page.keyboard.press('Enter');
const b = await card.boundingBox(); check(b && b.y >= 0 && b.y + b.height <= 560 && b.x >= 0 && b.x + b.width <= 1000, 'the card stays on screen');
await shot('glossary-small'); await page.keyboard.press('Escape');
check(await last.evaluate((x) => x === document.activeElement), 'closing returns keyboard focus to the word');
await browser.close(); srv.close(); process.exit(bad ? 1 : 0);
