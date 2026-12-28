/* opens the built app in a headless browser, past the tour, for the UI tests. gl: with WebGL drawn by the processor */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright-core';
const ROOT = new URL('../static/', import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
export async function openApp({ width = 1360, height = 860, store = {}, dir, tour = false, gl = false } = {}) {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d || ''); }); }); await new Promise((r) => srv.listen(0, r));
  const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
  const browser = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox', '--force-color-profile=srgb', ...(gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu'])] });
  const page = await browser.newPage({ viewport: { width, height } }); page.setDefaultTimeout(8000); const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); }); page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript((s) => { if (!localStorage.getItem('t-init')) { localStorage.setItem('t-init', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, { ...(tour ? {} : { 'bp-tour': 'done' }), ...store });
  await page.goto(`http://localhost:${srv.address().port}/index.html`); if (!tour) { await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'), null, { timeout: 15000 }); await page.waitForTimeout(400); }
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const must = (ok, t) => { console.log(ok ? 'ok    ' : 'FAILED', t); if (!ok) errs.push(t); };
  return { page, errs, must, shot: async (n) => { if (dir) await page.screenshot({ path: `${dir}/${n}.png` }); },
    type: async (l) => { await page.evaluate(() => __ch.session.terms[0].focus()); await page.keyboard.type(l); await page.keyboard.press('Enter'); },
    text: () => page.evaluate(() => __ch.session.terms[0].out.innerText),
    done: async () => { console.log(errs.length ? '\nERRORS:\n' + errs.join('\n') : '\nAll good, no page errors.'); await browser.close(); srv.close(); process.exit(errs.length ? 1 : 0); } };
}
