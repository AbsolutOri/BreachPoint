/* Plays the guided tour in a headless browser, the way a new player would.
   node test/tour.mjs [folder for screenshots] [--show] [--size=1024x680] [--theme=graphite]   (--show presses "Show me" instead of doing each task) */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--')), useShow = args.includes('--show');
const [width, height] = (args.find((a) => a.startsWith('--size='))?.slice(7) || '1360x860').split('x').map(Number);
const theme = args.find((a) => a.startsWith('--theme='))?.slice(8) || 'daylight';
const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((req, res) => { let f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end('nf'); } else { res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); } }); });
await new Promise((r) => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/index.html`;
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--disable-gpu', '--force-color-profile=srgb'] });
const page = await browser.newPage({ viewport: { width, height } });
const errs = []; page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.message));
if (dir) fs.mkdirSync(dir, { recursive: true });
let n = 0; const shot = async (name) => { if (dir) await page.screenshot({ path: `${dir}/${String(n++).padStart(2, '0')}-${name}.png` }); };
const must = (ok, what) => { if (!ok) { errs.push('FAILED: ' + what); console.log('FAILED:', what); } };
const pip = () => page.evaluate(() => [...document.querySelectorAll('.tpips i')].findIndex((p) => p.className === 'now'));
const next = () => page.click('.tplate .kbtn.main');
const at = async (i) => { await page.waitForFunction((k) => [...document.querySelectorAll('.tpips i')].findIndex((p) => p.className === 'now') === k, i, { timeout: 12000 }); await page.waitForTimeout(1500); };
const act = async (fn) => { if (useShow) await page.click('.tplate .kbtn:not(.main)'); else await fn(); };
const run = async (line) => { await page.keyboard.type(line); await page.keyboard.press('Enter'); };

await page.goto(url);
await page.waitForSelector('.kbrief', { timeout: 15000 }); await page.waitForTimeout(900); await shot('eyes');
await page.waitForSelector('.kbrief.on'); await page.waitForTimeout(1300); await shot('intro');
for (let i = 0; i < 4; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(60); await page.keyboard.press('Enter'); await page.waitForTimeout(400); if (i === 1) await shot('intro-2'); if (await page.$('#tour')) break; }
await at(0); await shot('terminal');
// things that must not work while the terminal is being explained
await page.keyboard.press('Meta+w'); await page.keyboard.press('Control+Space');
must(await page.evaluate(() => __ch.session.terms.length === 1 && !document.querySelector('#launch.show')), 'the tour keeps its windows');
await act(() => run('whoami'));
await at(1); await act(() => run('nmap -sn 10.10.10.0/24')); await page.waitForTimeout(700); await shot('scan');
await at(2); await shot('map'); await next();
await at(3); await shot('workspaces'); await act(() => page.click('#bar .ws button:nth-child(2)'));
await at(4); await shot('flags'); await next();
await at(5); await shot('theme'); await page.click('#theme-btn'); await page.waitForTimeout(900); await shot('theme-picker');
await page.click(`.swatch[data-theme="${theme}"]`); await page.waitForTimeout(900); await shot('theme-picked'); await next();
must(await page.evaluate((t) => document.documentElement.dataset.theme === t && !__ch.wm.themes.open, theme), 'the picked color stays and the picker closes');
await at(6); await shot('launcher-key'); await act(() => page.keyboard.press('Control+Space'));
await at(7); if (!useShow) { await page.keyboard.type('live'); await page.keyboard.press('Enter'); must(await page.evaluate(() => __ch.session.kind === 'sandbox'), 'a wrong pick does not leave the tour'); for (let i = 0; i < 4; i++) await page.keyboard.press('Backspace'); }
await shot('launcher'); await act(async () => { await page.keyboard.type('missions'); await page.keyboard.press('Enter'); });
await at(8); await shot('missions'); await page.waitForTimeout(1200); await shot('missions-scrolled'); await next();
await at(9); await shot('first-mission'); await act(() => page.click('.card[data-id="term-1"]'));
await at(10); await shot('lesson'); await next();
await at(11); await shot('first-step'); await act(async () => { await run('pwd'); await page.waitForTimeout(500); await run('ls'); });
await at(12); await shot('live-defense'); await next();
await at(13); await shot('farewell'); await next();
await page.waitForTimeout(1000); await shot('after');
must(await page.evaluate(() => !document.querySelector('#tour') && !__ch.wm.gate && __ch.session.mission.id === 'term-1' && localStorage.getItem('bp-tour') === 'done'), 'the tour ends in the first mission');
await page.keyboard.type('cat welcome.txt'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
must(await page.evaluate(() => __ch.session.stepDone(1)), 'the player can carry on typing');
// second start goes straight to the desktop; replay and skip both work
await page.reload(); await page.waitForSelector('.browser', { timeout: 15000 }); await page.waitForTimeout(800);
must(!(await page.$('.kbrief')), 'the tour does not start twice');
await page.keyboard.press('Control+Space'); await page.keyboard.type('guided tour'); await page.keyboard.press('Enter');
await page.waitForSelector('.kbrief.on'); await page.click('.kbrief .kbtn:not(.main)'); await page.waitForTimeout(900);
must(await page.evaluate(() => !document.querySelector('.kbrief') && !__ch.wm.gate && !!document.querySelector('.browser')), 'skip returns to the desktop');
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : `tour ok at ${width}x${height}${useShow ? ' (show me)' : ''}`);
await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0);
