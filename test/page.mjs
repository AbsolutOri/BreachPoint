/* Shared by the UI tests: a small web server for static/, a headless browser, and the app opened past the tour. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = fileURLToPath(new URL('../static/', import.meta.url));
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function serve() {
  const srv = http.createServer((req, res) => {
    let file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (/[\\/]$/.test(file)) file += 'index.html';
    fs.readFile(file, (err, data) => {
      res.writeHead(err ? 404 : 200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data || '');
    });
  });
  await new Promise((done) => srv.listen(0, done));
  return srv;
}

/* Uses Edge on Windows and Chrome elsewhere. Set CHROME_PATH to use another Chromium. */
export function launch(gl = false) {
  const exe = process.env.CHROME_PATH;
  const which = exe ? { executablePath: exe } : { channel: process.platform === 'win32' ? 'msedge' : 'chrome' };
  const gpu = gl ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu'];
  return chromium.launch({ ...which, args: ['--no-sandbox', '--force-color-profile=srgb', ...gpu] });
}

/* gl: WebGL drawn by the processor */
export async function openApp({ width = 1360, height = 860, store = {}, dir, tour = false, gl = false } = {}) {
  const srv = await serve(),
    browser = await launch(gl);
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(8000);
  const errs = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(
    (s) => {
      if (!localStorage.getItem('t-init')) {
        localStorage.setItem('t-init', '1');
        for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      }
    },
    { ...(tour ? {} : { 'bp-tour': 'done' }), ...store },
  );
  await page.goto(`http://localhost:${srv.address().port}/index.html`);
  if (!tour) {
    await page.waitForFunction(
      () => document.querySelector('.browser .card') && !document.querySelector('#boot'),
      null,
      { timeout: 15000 },
    );
    await page.waitForTimeout(400);
  }
  if (dir) fs.mkdirSync(dir, { recursive: true });
  const must = (ok, t) => {
    console.log(ok ? 'ok    ' : 'FAILED', t);
    if (!ok) errs.push(t);
  };
  return {
    page,
    errs,
    must,
    shot: async (n) => {
      if (dir) await page.screenshot({ path: `${dir}/${n}.png` });
    },
    type: async (l) => {
      await page.evaluate(() => __ch.session.terms[0].focus());
      await page.keyboard.type(l);
      await page.keyboard.press('Enter');
    },
    text: () => page.evaluate(() => __ch.session.terms[0].out.innerText),
    done: async () => {
      console.log(errs.length ? '\nERRORS:\n' + errs.join('\n') : '\nAll good, no page errors.');
      await browser.close();
      srv.close();
      process.exit(errs.length ? 1 : 0);
    },
  };
}
