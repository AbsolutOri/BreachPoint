/* Motion must never get in the way: input counts at once, hurried changes end tidy, reduce motion is respected.
   node test/motion.mjs [folder]   with a folder it also saves stills from the middle of the main animations */
import { openApp } from './page.mjs';
const { page, must, done, shot } = await openApp({ dir: process.argv[2], width: 1440, height: 860 });
const js = (f, a) => page.evaluate(f, a),
  rest = () => page.waitForTimeout(700);
/* stops every animation at one moment, takes a still, and lets them go on */
const still = async (name, act, ...times) => {
  if (!process.argv[2]) {
    await js(act);
    return rest();
  }
  await js(
    `(async () => { (${act})(); await 0; document.body.offsetWidth; window.__hold = document.getAnimations(); __hold.forEach((a) => a.pause()); })()`,
  );
  for (const t of times) {
    await js((t) => {
      for (const a of document.getAnimations()) {
        a.pause();
        if (!window.__hold.includes(a)) window.__hold.push(a);
      }
      __hold.forEach((a) => {
        if (a.effect && a.playState !== 'finished')
          a.currentTime = Math.min(t, a.effect.getComputedTiming().endTime - 1);
      });
    }, t);
    await shot(`${name}-${t}`);
  }
  await js(() => {
    document.getAnimations().forEach((a) => a.play());
  });
  await rest();
};
const tidy = () =>
  js(() => ({
    ghosts: document.querySelector('#ghosts').childElementCount,
    going: document.querySelectorAll('.page.going').length,
    on: [...document.querySelectorAll('.page')].findIndex((p) => p.classList.contains('on')),
    moving: document
      .getAnimations()
      .filter((a) => !a.transitionProperty && a.effect.getComputedTiming().endTime < 1e5 && a.playState === 'running')
      .length,
    wins: document.querySelectorAll('.page.on > .win').length,
  }));

/* a key pressed in the same moment a window opens is not lost */
await js(() => {
  __ch.startSandbox();
});
await page.keyboard.type('whoami');
must(
  (await js(() => __ch.session.terms[0].input.value)) === 'whoami',
  'typing works while the windows are still opening',
);
await page.keyboard.press('Enter');
await rest();
await page.keyboard.press('Alt+d');
await page.keyboard.type('glo');
await page.keyboard.press('Enter');
await rest();
must(
  (await js(() => __ch.wm.focus.app.title)) === 'Glossary',
  'the launcher takes keys before it has finished opening',
);
must(
  await js(() => {
    const L = document.querySelector('#launch');
    return getComputedStyle(L).display === 'none';
  }),
  'the closed launcher is gone',
);
await page.keyboard.press('Alt+w');
await js(() => __ch.wm.setFocus(__ch.wm.wss[0].find((x) => x.app.term)));
await page.keyboard.press('Alt+2');
await page.keyboard.press('Alt+1');
await page.keyboard.type('id');
must((await js(() => __ch.session.terms[0].input.value)) === 'id', 'typing works in the middle of a workspace change');
await page.keyboard.press('Enter');
await rest();
/* a clickable place takes clicks during the motion */
await page.keyboard.press('Alt+d');
await page.keyboard.press('Escape');
await page.click('#theme-btn', { timeout: 400 });
must(await js(() => __ch.wm.themes.open), 'the bar takes a click while the launcher closes');
await page.keyboard.press('Escape');
/* hurry */
await js(async () => {
  const w = __ch.wm;
  for (let i = 0; i < 40; i++) {
    w.goWs(i % 5);
    if (i % 7 === 0) w.launcherItems.find((x) => x.name === 'Help').run();
    if (i % 9 === 0 && w.focus) w.close(w.focus);
    if (i % 11 === 0 && w.focus) w.moveWs(w.focus);
    await new Promise((r) => setTimeout(r, (i % 3) * 25));
  }
  w.goWs(0);
});
await rest();
let t = await tidy();
must(
  !t.ghosts && !t.going && t.on === 0 && !t.moving,
  `after forty hurried changes everything rests ${JSON.stringify(t)}`,
);
must(!(await js(() => document.querySelector('.fly'))), 'nothing is left flying');
must(
  await js(
    () =>
      __ch.wm.wss.flat().every((w) => w.el.isConnected) &&
      document.querySelectorAll('.win').length === __ch.wm.wss.flat().length,
  ),
  'every window is on its page',
);
/* scroll positions survive */
await js(() => __ch.startSandbox());
await rest();
await js(async () => {
  const x = __ch.session.terms[0];
  for (let i = 0; i < 500; i++) x.write(`line ${i}\n${i % 50 ? '' : '\n'}`);
});
await rest();
must(
  await js(() => {
    const o = __ch.session.terms[0].out;
    return o.scrollHeight - o.scrollTop - o.clientHeight < 3;
  }),
  'a terminal follows a flood of output',
);
await page.mouse.move(400, 400);
await page.mouse.wheel(0, -900);
await rest();
const at = await js(() => __ch.session.terms[0].out.scrollTop);
await js(() => {
  __ch.session.terms[0].write('more\n');
});
await rest();
must((await js(() => __ch.session.terms[0].out.scrollTop)) === at, 'and stays put when you scroll up to read');
await page.keyboard.press('Alt+2');
await rest();
await page.keyboard.press('Alt+1');
await rest();
must((await js(() => __ch.session.terms[0].out.scrollTop)) === at, 'also after a visit to another workspace');
const copy = await js(() => {
    const o = __ch.session.terms[0].out;
    getSelection().selectAllChildren(o);
    const s = getSelection().toString();
    getSelection().removeAllRanges();
    return s;
  }),
  want = Array.from({ length: 500 }, (_, i) => `line ${i}\n${i % 50 ? '' : '\n'}`).join('');
must(copy.includes(want), 'copied output has exactly the lines that were printed');

await still(
  'open',
  () => {
    __ch.wm.launcherItems.find((x) => x.name === 'Help').run();
  },
  40,
  90,
  160,
);
await still(
  'close',
  () => {
    __ch.wm.close(__ch.wm.focus);
  },
  60,
  130,
);
await still(
  'workspace',
  () => {
    __ch.wm.goWs(1);
  },
  40,
  90,
  160,
);
await still(
  'move',
  () => {
    __ch.wm.moveWs(__ch.wm.focus);
  },
  120,
  220,
);
await still(
  'launcher',
  () => {
    __ch.wm.showLauncher();
  },
  30,
  90,
);
await page.keyboard.press('Escape');
await js(() => __ch.startMission(__ch.byId('term-1')));
await rest();
await still(
  'step',
  () => {
    __ch.session.terms[0].submit('pwd');
    __ch.session.mission.steps[0].check = () => true;
    __ch.session.w.emit('x');
  },
  60,
  200,
  400,
);
await still(
  'win',
  () => {
    __ch.session.win();
  },
  100,
  220,
  600,
);
await still(
  'theme',
  () => {
    document
      .querySelector('.swatch[data-theme="archblue"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: 1200, clientY: 200 }));
  },
  200,
);
must((await js(() => document.documentElement.dataset.theme)) === 'archblue', 'the theme changed');

/* the desk stays where it is, also when something takes the focus in the middle of a slide */
must(
  (await js(async () => {
    const d = document.querySelector('#desk'),
      wm = __ch.wm;
    __ch.startSandbox();
    let off = 0;
    for (let i = 0; i < 24; i++) {
      wm.goWs(i % 2);
      await new Promise((r) => setTimeout(r, 8 * (i % 9)));
      const f = [...wm.pages[wm.cur].querySelectorAll('input,button')];
      f[(i * 7) % f.length]?.focus();
      off = Math.max(off, d.scrollLeft, d.scrollTop);
    }
    d.scrollLeft = 50;
    return Math.max(off, d.scrollLeft);
  })) === 0,
  'the desk never moves out of place',
);
/* closing a terminal ends what runs in it */
must(
  await js(async () => {
    __ch.startSandbox();
    const wm = __ch.wm,
      t = __ch.session.terms[0],
      n = () => __ch.session.w.packets.filter((p) => p.proto === 'ICMP').length,
      wait = (ms) => new Promise((r) => setTimeout(r, ms));
    if (wm.focus.app.term !== t) return false;
    t.submit('ping 10.10.10.20');
    await wait(1500);
    const ran = n();
    wm.close(wm.focus);
    await wait(600);
    const at = n();
    await wait(1500);
    return ran > 0 && n() === at;
  }),
  'free-play starts in the terminal, and closing it stops its ping',
);

/* reduce motion */
await page.emulateMedia({ reducedMotion: 'reduce' });
must(
  (await js(async () => {
    __ch.startMission(__ch.byId('term-1'));
    __ch.wm.goWs(1);
    __ch.wm.goWs(0);
    __ch.wm.showLauncher();
    __ch.wm.toast('hello');
    __ch.wm.moveWs(__ch.wm.focus);
    __ch.wm.close(__ch.wm.focus);
    __ch.session.win();
    await new Promise((r) => setTimeout(r, 60));
    return document.getAnimations().filter((a) => a.playState === 'running').length;
  })) === 0,
  'with reduce motion nothing moves',
);
t = await tidy();
must(!t.ghosts && !t.going, 'and nothing is left behind');
await done();
