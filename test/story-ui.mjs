/* Walks the campaign screens in a real browser. Screenshots go to the folder given as the first argument.
   The second argument picks a half (early or late), so both can run at the same time. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve, launch } from './page.mjs';
const PART = process.argv[3] || 'all';
const OUT = process.argv[2] || path.join(os.tmpdir(), 'breachpoint-story');
fs.mkdirSync(OUT, { recursive: true });
const srv = await serve();

const b = await launch();
const page = await b.newPage({ viewport: { width: 1360, height: 860 } });
const errs = [];
page.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errs.push(m.text()));
page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem('bp-tour', 'done');
  localStorage.setItem('bp-tour-done', '1');
});
await page.goto(`http://localhost:${srv.address().port}/`);
await page.waitForFunction(() => window.__ch?.campaign && !document.querySelector('#boot'));
await page.waitForTimeout(400);
const shot = async (n) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${n}.jpg`, type: 'jpeg', quality: 82 });
};
const must = (ok, m) => {
  if (!ok) errs.push('CHECK: ' + m);
};
const type = async (line, answers = []) => {
  await page.evaluate(([l, a]) => window.__ch.session.terms[0].runCanned(l, a), [line, answers]);
};
const talk = async () => {
  await page.waitForSelector('.kbrief.on:not(.out)', { timeout: 40000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
};
const pick = async (id) => {
  await page.locator(`.story.ask:not(.bye) [data-id="${id}"]`).click({ timeout: 40000 });
  await page.waitForTimeout(450);
};

await page.evaluate(() => {
  window.__ends = [];
  for (const t of ['bp-complete', 'bp-campaign-end']) addEventListener(t, (e) => window.__ends.push([t, e.detail]));
});
if (PART !== 'late') {
  /* the three levels on one mission */
  for (const lv of ['beginner', 'standard', 'expert']) {
    await page.evaluate((l) => {
      localStorage.setItem('bp-difficulty', l);
      window.__ch.startMission(window.__ch.byId('creds-1'));
    }, lv);
    await shot('level-' + lv);
  }
  must((await page.locator('.step:visible').count()) === 0, 'expert shows steps');
  await page.locator('.lesson [data-level="beginner"]').click();
  must((await page.locator('.step:visible').count()) === 1, 'beginner shows one step');
  await page.evaluate(() => window.__ch.campaign.open());
  await shot('campaign-start');
  await page.locator('.camp .st-go').click();
  await page.waitForSelector('.kbrief.on');
  await page.waitForTimeout(1500);
  await shot('scene-intro');
  await talk();
  await shot('chapter-1');
  /* Restart sets up the same chapter again, without its opening scene */
  await type('rm ~/case/scope.txt');
  await page.evaluate(() => (window.__old = window.__ch.session));
  await page.click('.again');
  await page.click('.again');
  await page.waitForTimeout(500);
  must(
    await page.evaluate(
      () => window.__ch.session !== window.__old && window.__old.w.dead && !window.__ch.campaign.busy,
    ),
    'the chapter did not restart',
  );
  must(!(await page.locator('.kbrief').count()), 'the opening scene came back');
  for (const l of [
    'cat ~/case/scope.txt',
    'nmap -sn -T5 10.10.10.0/24',
    'nmap -T5 10.10.10.77',
    'curl http://shop.tayri.lab/backup/notes.txt',
  ])
    await type(l);
  await shot('chapter-1-radio');
  await type('echo 10.10.10.77 > ~/case/unknown.txt');
  await talk();
  await page.waitForTimeout(400);
  await shot('campaign-after-1');
  must(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('bp-campaign')).home['case/unknown.txt']?.c.includes('10.10.10.77'),
    ),
    'case folder not saved',
  );
}
/* jump to later chapters with the case file filled in */
await page.evaluate(() => window.__ch.campaign.ensure());
const jump = (i, extra = {}) =>
  page.evaluate(
    ([n, x]) => {
      const c = window.__ch.campaign.c;
      Object.assign(c, x, { chapter: n });
      window.__ch.campaign.play(n);
    },
    [i, extra],
  );
if (PART !== 'late') {
  await jump(2, { evidence: ['unknown', 'jonas', 'staff', 'support'] });
  await talk();
  const pw = await page.evaluate(() => window.__ch.campaign.c.facts.deployPw);
  await type('ssh deploy@web01', [pw]);
  for (const l of [
    'grep "Accepted password for deploy" /var/log/auth.log',
    'sudo find . -maxdepth 0 -exec /bin/bash -p \\;',
    'cat /etc/cron.d/logrotate-2',
    'cat /root/.cache/.sync',
  ])
    await type(l);
  await shot('chapter-3');
  await type('cat /root/.cache/id_sync');
  await talk();
  await shot('choice');
  await pick('watch');
  await talk();
}
if (PART !== 'early') {
  await jump(4);
  await talk();
  await page.evaluate(() => window.__ch.wm.goWs(1));
  await page.fill('.logv input', 'ip:203.0.113.66 -user:deploy');
  await page.keyboard.press('Enter');
  await shot('chapter-5-logs');
  await jump(5, { choices: { implant: 'watch', mira: 'call' } });
  await talk();
  await shot('chapter-6');
  await page.evaluate(() => {
    const n = window.__ch.session.w.data.night;
    n.left = 2;
    window.__ch.session.w.speed = 0.15;
  });
  await page.waitForTimeout(4500);
  await shot('chapter-6-attack');
  await talk();
  await shot('night-lost');
  await pick('on');
  must(
    await page.evaluate(() => window.__ch.campaign.c.night.lost.length === 2),
    'an undefended night should lose both',
  );
  await jump(8, {
    evidence: [
      'unknown',
      'jonas',
      'staff',
      'support',
      'nights',
      'key',
      'note',
      'relay',
      'rota',
      'beacon',
      'vpn',
      'ticket',
      'statement',
      'reuse',
      'draft',
    ],
    done: [0, 1, 2, 3, 4, 5, 6, 7],
  });
  await page.waitForSelector('.accuse');
  const name = async (who, ev) => {
    for (const i of [who, ...ev]) await page.locator(`.accuse:not(.bye) [data-id="${i}"]`).click();
  };
  await name('mira', ['key', 'relay', 'note']);
  await shot('accuse');
  await page.locator('.accuse:not(.bye) .st-go').click();
  await talk();
  await page.waitForTimeout(400);
  await name('elias', ['vpn', 'reuse', 'draft']);
  await page.locator('.accuse:not(.bye) .st-go').click();
  await page.waitForSelector('.kbrief.on:not(.out)');
  await page.waitForTimeout(1200);
  await shot('ending');
  await talk();
  await shot('campaign-end');
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'daylight';
  });
  await shot('campaign-daylight');
  await page.evaluate(() => {
    window.__ch.campaign.replay(4);
  });
  await page.waitForSelector('.kbrief.on');
  await shot('scene-daylight');
}
console.log(JSON.stringify(await page.evaluate(() => window.__ends)));
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'Campaign screens: no errors');
await b.close();
srv.close();
process.exit(errs.length ? 1 : 0);
