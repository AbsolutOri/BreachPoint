/* Two copies of the app play a match against each other over a real connection on this computer.
   node test/duel-ui.mjs [screenshot folder] [theme] */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { serve, launch } from './page.mjs';
const { createNet } = createRequire(import.meta.url)('../src/net.cjs');
const [OUT, theme] = process.argv.slice(2);
if (OUT) fs.mkdirSync(OUT, { recursive: true });

const srv = await serve(),
  browser = await launch(),
  errs = [];
async function copy(name, version = '1.0.0') {
  const context = await browser.newContext({ viewport: { width: 1360, height: 860 } }),
    page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errs.push(`${name}: ${e.message}`));
  /* what src/preload.cjs does in the desktop app */
  const wire = createNet((e) => page.evaluate((x) => window.__net?.(x), e).catch(() => {}), {
    own: () => [
      { name: 'Wi-Fi', address: '127.0.0.1' },
      { name: 'Ethernet 2', address: '127.0.0.2' },
    ],
    timeout: 1500,
  });
  await page.exposeFunction('__ask', (what, ...args) => (what === 'version' ? version : wire[what](...args)));
  await page.addInitScript(
    ([n, t]) => {
      localStorage.setItem('bp-tour', 'done');
      if (n) localStorage.setItem('bp-name', n);
      if (t) localStorage.setItem('bp-theme', t);
      const ask =
        (what) =>
        (...args) =>
          window.__ask(what, ...args);
      window.bpNet = { on: (fn) => (window.__net = fn) };
      for (const k of ['version', 'addresses', 'host', 'join', 'send', 'close', 'stop']) window.bpNet[k] = ask(k);
    },
    [name, theme],
  );
  await page.goto(`http://localhost:${srv.address().port}/index.html`);
  await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 });
  await page.waitForFunction(() => window.__ch.session);
  const o = {
    page,
    wire,
    js: (f, a) => page.evaluate(f, a),
    shot: (n) => OUT && page.waitForTimeout(500).then(() => page.screenshot({ path: `${OUT}/${n}.png` })),
    open: async () => {
      await page.keyboard.press('Control+Space');
      await page.keyboard.type('multiplayer');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.duel');
    },
    click: (text) => page.click(`.duel button:text-is("${text}")`),
    says: (text) => page.waitForSelector(`.duel:has-text("${text}")`),
    async type(line, wait) {
      await o.js(() => __ch.wm.goWs(0));
      await o.js(() => __ch.session.terms[0].focus());
      await page.keyboard.type(line);
      await page.keyboard.press('Enter');
      if (wait) await o.sees(wait);
    },
    sees: (text) => page.waitForFunction((t) => __ch.session.terms[0].out.innerText.includes(t), text),
  };
  return o;
}
const [ada, lin] = await Promise.all([copy('Ada'), copy('<b>Lin</b>')]);

/* wrong codes first */
await lin.open();
await lin.click('Join with a code');
await lin.page.fill('#du-code', 'K7QF-3');
await lin.click('Join');
await lin.says('not a full code');

/* Ada hosts, picks the other network once, and goes back */
await ada.open();
await ada.shot('01-menu');
await ada.click('Host a match');
await ada.shot('02-firewall');
await ada.click('Open the room');
await ada.says('Your room is open');
const first = await ada.page.inputValue('.du-code');
await ada.page.selectOption('#du-net', '127.0.0.2');
await ada.page.waitForFunction((c) => document.querySelector('.du-code')?.value !== c, first);
await ada.page.selectOption('#du-net', '127.0.0.1');
await ada.page.waitForFunction(() => document.querySelector('#du-net')?.value === '127.0.0.1');
await ada.page.waitForTimeout(500); // longer than an old room needs to close
const code = await ada.page.inputValue('.du-code');
await ada.shot('03-room');

await lin.page.fill('#du-code', first);
await lin.click('Join');
await lin.says('The code is wrong');
await lin.page.fill('#du-code', code.toLowerCase());
await lin.click('Join');
await lin.says('You are in');
await ada.says('Start the match');
assert.equal(await ada.page.locator('.duel h3 b').count(), 0, 'a name is text, not markup');
await ada.page.selectOption('#du-first', 'friend');
await ada.page.selectOption('#du-head', '0');
await ada.shot('04-rules');
await ada.click('Start the match');

/* round one: Lin attacks */
await lin.says('Round 1 of 2: you attack');
await ada.says('Round 1 of 2: you defend');
const range = await lin.js(() => __ch.duel.now.range);
await lin.type(`nmap -sn ${range}`, 'Nmap done');
await ada.type('ssh ops@web01', 'web01');
await ada.type('find / -perm -4000', '/usr/bin/sudo');
await ada.type('sudo cat /etc/sudoers', 'NOPASSWD');
/* completion, an editor, and Ctrl+C all reach the other computer */
await lin.js(() => __ch.session.terms[0].focus());
await lin.page.keyboard.type('hyd');
await lin.page.keyboard.press('Tab');
await lin.page.waitForFunction(() => __ch.session.terms[0].input.value === 'hydra ');
await lin.page.keyboard.press('Control+u');
await lin.type('nano notes.txt');
await lin.page.waitForSelector('.editor textarea');
await lin.page.fill('.editor textarea', 'remember the milk');
await lin.page.click('.editor .save');
await lin.type('cat notes.txt', 'remember the milk');
await lin.type('ping web01');
await lin.page.waitForTimeout(300);
await lin.page.keyboard.press('Control+c');
await lin.sees('^C');

/* a flag, taken straight from the lab to save time */
const flag = await ada.js(() => __ch.duel.match.r.flags[0].flag);
await lin.type(`submit ${flag}`, 'Correct');
await ada.page.waitForSelector('.du-flag.gone');
await lin.page.waitForSelector('.du-flag.got');
await lin.shot('05-attack');
await ada.shot('06-defend');
await ada.js(() => __ch.wm.goWs(1));
assert.ok((await ada.page.locator('.logv .le').count()) > 0, 'the defender has logs');
await ada.shot('07-logs');
await ada.js(() => __ch.wm.goWs(2));
await ada.page.waitForFunction(() => document.querySelectorAll('.map .node').length === 3);

/* nothing else starts during a match */
await lin.js(() => __ch.startSandbox());
assert.equal(await lin.js(() => __ch.session.kind), 'duel');

/* the connection drops and comes back */
const wire = await lin.js(() => __ch.duel.room.id),
  seat = await ada.js(() => __ch.duel.room.guest);
lin.wire.close(wire);
await lin.page.waitForFunction((id) => !__ch.duel.held && __ch.duel.room.id > id, wire);
await ada.page.waitForFunction((id) => !__ch.duel.held && __ch.duel.room.guest > id, seat);
await lin.type('echo still here', 'still here');

/* round two */
await lin.js(() => __ch.duel.open());
await lin.click('Give up this round');
await lin.click('End the round now?');
await ada.says('Round 1 is over');
await lin.says('Round 1 is over');
await lin.shot('08-between');
await ada.click('Ready for round 2');
await lin.says('Ada is ready');
await lin.click('Ready for round 2');
await ada.says('Round 2 of 2: you attack');
await lin.says('Round 2 of 2: you defend');
await ada.click('Give up this round');
await ada.click('End the round now?');
await lin.says('You win');
await ada.says('wins');
await lin.shot('09-result');
assert.ok(await lin.js(() => __ch.progression.stat('duelWins') === 1 && __ch.progression.stat('duels') === 1));
assert.ok(await ada.js(() => __ch.progression.stat('duelWins') === 0 && __ch.progression.stat('duels') === 1));

/* once more, and this time Lin walks out */
await ada.click('Play again');
await ada.click('Start the match');
await lin.says('Round 1 of 2');
await lin.click('Leave the match');
await lin.click('Leave? It will not count.');
await ada.says('The match does not count');
await lin.says('Host a match');
await ada.js(() => __ch.startSandbox());
assert.equal(await ada.js(() => __ch.session.kind), 'sandbox');

/* another version */
const old = await copy('Old', '0.9.0');
await ada.open();
await ada.click('Host a match');
await ada.click('Open the room');
await ada.says('Your room is open');
await old.open();
await old.click('Join with a code');
await old.page.fill('#du-code', await ada.page.inputValue('.du-code'));
await old.click('Join');
await old.says('different versions');
await old.shot('10-version');

for (const c of [ada, lin, old]) c.wire.stop();
await browser.close();
srv.close();
assert.deepEqual(errs, []);
console.log('multiplayer: hosting, joining, both rounds, a lost connection and leaving');
process.exit(0);
