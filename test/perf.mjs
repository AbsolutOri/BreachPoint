/* How much main-thread time the busy moments take. One frame at 120 Hz is 8.3 ms.
   node test/perf.mjs [--report]   --report only prints, without the limits */
import { openApp } from './page.mjs';
const { page, must, done } = await openApp({ width: 1600, height: 900 });
const report = process.argv.includes('--report'),
  cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const metrics = async () =>
  Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value * 1000]));
const rows = [],
  add = (name, ms, limit, unit = 'ms') => {
    rows.push([name, ms]);
    const t = `${name.padEnd(58)} ${ms.toFixed(2)} ${unit} (limit ${limit})`;
    if (report) console.log(t);
    else must(ms <= limit, t);
  };
/* script plus the style and layout it causes, per call */
const cost = (setup, n, body) =>
  page.evaluate(
    ([setup, n, body]) => {
      const ctx = new Function(`return (${setup})()`)(),
        f = new Function('c', 'i', body);
      document.body.offsetHeight;
      const t = performance.now();
      for (let i = 0; i < n; i++) {
        f(ctx, i);
      }
      document.body.offsetHeight;
      return (performance.now() - t) / n;
    },
    [String(setup), n, body],
  );
const settle = (ms = 500) => page.waitForTimeout(ms);
const line =
  'const L = (i) => `\\x1b[32mopen\\x1b[0m  ${i}/tcp  http  Apache httpd 2.4.${i % 60} (Ubuntu) and a longer tail that wraps on narrow windows, as real scan output does\\n`;';

await page.evaluate(() => __ch.startSandbox());
await settle();
await cost(() => __ch.session.terms[0], 3000, `${line} c.write(L(i))`);
add(
  'terminal: one more line under 3,000 others',
  await cost(() => __ch.session.terms[0], 150, `${line} c.write(L(i)); c.out.scrollHeight`),
  0.6,
);
add(
  'terminal: a key typed under 3,000 lines',
  await cost(() => __ch.session.terms[0], 100, 'c.input.value += "a"; c.input.offsetWidth'),
  0.5,
);
add(
  'workspace: there and back, next to a full terminal',
  await cost(() => __ch.wm, 30, 'c.goWs(i % 2 ? 0 : 1); document.body.offsetHeight'),
  8,
);
add(
  'window: open and close, next to a full terminal',
  await cost(
    () => __ch.wm,
    10,
    'c.launcherItems.find((x) => x.name === "Help").run(); document.body.offsetHeight; c.close(c.focus); document.body.offsetHeight',
  ),
  16,
);
await page.evaluate(() => {
  __ch.startLive();
  __ch.redteam.stop();
});
await settle();
await page.evaluate(() => {
  const { w } = __ch.session,
    h = Object.values(w.hosts)[0];
  for (let i = 0; i < 2000; i++)
    w.events.push({ t: Date.now(), host: h.name, source: 'web', msg: `GET /p/${i} 200`, type: 'web' });
});
const burst = async () => {
  const a = await metrics();
  await page.evaluate(async () => {
    const { w } = __ch.session,
      h = Object.values(w.hosts)[0];
    for (let k = 0; k < 40; k++) {
      for (let i = 0; i < 5; i++) w.log(h, 'web', `GET /product?id=${i} 200`, { type: 'web', status: 200 });
      await new Promise((r) => requestAnimationFrame(r));
    }
  });
  const b = await metrics();
  return (b.TaskDuration - a.TaskDuration) / 40;
};
add('live defense: a frame with five new log lines', await burst(), 7);
await page.evaluate(() => __ch.startMission(__ch.byId('recon-1')));
await settle();
add('lesson: one event from the lab', await cost(() => __ch.session.w, 400, 'c.emit("tick")'), 0.05);
add(
  'map: one network change',
  await cost(
    () => {
      __ch.wm.goWs(2);
      return __ch.session.w;
    },
    60,
    'c.emit("hosts"); document.body.offsetHeight',
  ),
  0.6,
);
const idle = async (name, limit) => {
  const a = await metrics();
  await settle(2000);
  const b = await metrics();
  add(name, (b.TaskDuration - a.TaskDuration) / 2, limit, 'ms per second');
};
await page.evaluate(() => {
  __ch.wm.goWs(0);
});
await settle(6000);
await idle('at rest: a mission is open', 25);
await page.evaluate(() => {
  __ch.fightBoss('moth');
});
await settle(2500);
await idle('scene: the Arch Knight speaks', 700);
await done();
