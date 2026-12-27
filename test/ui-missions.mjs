/* Drives the mission screens in a headless browser with real key presses.
   node test/ui-missions.mjs [folder for screenshots] [theme] */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const [dir, theme = 'crimson'] = process.argv.slice(2); const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d || ''); }); }); await new Promise((r) => srv.listen(0, r));
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-')); const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 860 } }); page.setDefaultTimeout(8000); const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.message));
if (dir) fs.mkdirSync(dir, { recursive: true }); const shot = async (n) => { if (dir) await page.screenshot({ path: `${dir}/${n}.png` }); };
const must = (ok, t) => { console.log(ok ? 'ok    ' : 'FAILED', t); if (!ok) errs.push(t); };
await page.addInitScript((t) => { localStorage.setItem('bp-tour', 'done'); localStorage.setItem('bp-theme', t); }, theme);
await page.goto(`http://localhost:${srv.address().port}/index.html`); await page.waitForFunction(() => window.document.querySelector('.browser .card'), null, { timeout: 15000 }); await page.waitForTimeout(700);
const start = async (id) => { await page.evaluate((i) => __ch.startMission(__ch.byId(i)), id); await page.waitForTimeout(500); await focus(0); };
const focus = (i) => page.evaluate((k) => __ch.session.terms[k].focus(), i); const type = async (l) => { await page.keyboard.type(l); await page.keyboard.press('Enter'); };
const text = (i = 0) => page.evaluate((k) => __ch.session.terms[k].out.innerText, i); const step = (i) => page.evaluate((k) => __ch.session.stepDone(k), i);
const wait = async (re, i = 0) => { for (let t = 0; t < 60; t++) { if (re.test(await text(i))) return true; await page.waitForTimeout(100); } return false; };

const cards = await page.evaluate(() => { const b = document.querySelector('.browser'); return b && { cards: b.querySelectorAll('.card').length, heads: [...b.querySelectorAll('h3')].map((h) => h.textContent) }; });
must(cards?.cards === 32, `the picker shows 32 missions in: ${cards?.heads.join(', ')}`); await shot('picker');

await start('creds-1'); await type('ssh deploy@shop.tayri.lab'); await wait(/ssh deploy/); await page.waitForFunction(() => __ch.session.terms[0].pendingPrompt); await type('dragon2025'); must(await wait(/Linux web01/), 'an SSH password can be typed'); must(!/dragon2025/.test(await text()), 'the password is not shown');
await type('ping web01'); await wait(/icmp_seq=1/); await page.keyboard.press('Control+c'); must(await wait(/ping statistics[\s\S]*\^C/), 'Ctrl+C stops a running command'); await type('whoami'); must(await wait(/\ndeploy\n/), 'the prompt works again afterwards');

await start('net-address'); await type('ip addr'); await wait(/scope global/); await page.fill('.step.active .ask input', '1.2.3.4'); await page.click('.step.active .ask button'); must(await page.$eval('.step.active .say', (e) => /Not quite/.test(e.textContent)), 'a wrong answer gets a pointer'); await shot('question');
const ip = (await text()).match(/inet (10\.20\S+)\//)[1]; await page.fill('.step.active .ask input', ip); await page.keyboard.press('Enter'); await page.waitForTimeout(200); must(await step(0), 'the right answer in the lesson panel closes the step');
await focus(0); await type('ip route'); await wait(/default via/); await type('answer 10.20.5.1'); must(await wait(/Correct\./), 'answers work in the terminal too'); must(await step(1), 'and close the step');

await start('pkt-handshake'); await page.keyboard.press('Meta+Enter'); await page.waitForTimeout(400); must(await page.evaluate(() => __ch.session.terms.length) === 2, 'Super+Enter opens a second terminal');
await focus(0); await type('sudo tcpdump -n -c 3 host 10.10.10.20'); await wait(/listening/); await focus(1); await type('nc -zv 10.10.10.20 80'); must(await wait(/3 packets captured/), 'one terminal sees the traffic of the other'); must(await step(0), 'the handshake step closes'); await shot('handshake');

await page.waitForTimeout(3500); await start('nd-segment'); await page.evaluate(() => __ch.wm.goWs(2)); await page.waitForTimeout(400); await shot('map'); await start('net-trouble'); await page.evaluate(() => __ch.wm.goWs(2)); await page.waitForTimeout(300); await shot('map-down');
await start('def-ransom'); await page.evaluate(() => __ch.wm.goWs(1)); await page.waitForTimeout(500); await shot('soc');
console.log(errs.length ? '\nERRORS:\n' + errs.join('\n') : '\nAll good, no page errors.'); await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
