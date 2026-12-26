import { chromium } from 'playwright-core'; import fs from 'node:fs';
const exe = fs.readdirSync('/opt/pw-browsers').find((d) => d.startsWith('chromium-'));
const b = await chromium.launch({ executablePath: `/opt/pw-browsers/${exe}/chrome-linux64/chrome`, args: ['--no-sandbox','--force-color-profile=srgb'] });
const p = await b.newPage({ viewport: { width: 256, height: 256 }, deviceScaleFactor: 2 });
await p.goto('file:///tmp/icon.html'); await p.waitForTimeout(200);
await p.locator('#c').screenshot({ path: 'static/icon.png' });
await b.close(); console.log('icon rendered');
