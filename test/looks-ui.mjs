/* Wallpaper, terminal style, rank rewards, lock screen and photo mode, used like a player.
   node test/looks-ui.mjs [folder for screenshots] [theme] */
import { openApp } from './page.mjs';
const [dir, theme = 'crimson'] = process.argv.slice(2);
const xp = (n) => ({ v: 1, awards: { old: n }, days: {}, stats: {}, got: {} });
const { page, must, shot, type, text, done } = await openApp({
  dir,
  store: { 'bp-theme': theme, 'bp-progress': xp(450) },
});
const js = (f, a) => page.evaluate(f, a),
  wait = (ms) => page.waitForTimeout(ms);
const run = (name) => js((n) => __ch.wm.launcherItems.find((i) => i.name === n).run(), name);
const pick = (what) => page.click(`[data-pick="${what}"]`);
const saved = () => js(() => JSON.parse(localStorage.getItem('bp-looks') || '{}'));
const wall = () => js(() => __ch.wm.desk.dataset.wall);

/* ---------- rewards: 450 XP is the third rank ---------- */
must(/unlocked 2 new looks/.test(await page.innerText('#toasts')), 'somebody with a rank hears what it unlocked');
await run('Wallpaper');
await wait(200);
await page.click('[data-wall="eclipse"].wallpick', { force: true });
must((await wall()) !== 'eclipse', 'a wallpaper of a higher rank stays shut');
must(/Sentinel/.test(await page.innerText('[data-wall="eclipse"].wallpick')), 'and says which rank has it');
await page.click('[data-wall="skyline"].wallpick');
must((await wall()) === 'skyline', 'one of this rank can be used');
await shot('wallpapers');

/* ---------- terminal ---------- */
await page.click('[data-tab="term"]');
await pick('prompt:arrow');
await pick('font:vt323');
await pick('cursor:block');
await pick('crt');
await page.click('[data-pick="prompt:blocks"]', { force: true });
must((await saved()).prompt === 'arrow', 'a prompt of a higher rank stays shut');
await shot('terminal-tab');
await page.keyboard.press('Escape');
await type('whoami');
await wait(200);
must(/learner@tayri ~ ❯ whoami\s+learner/.test(await text()), 'the prompt is used in the terminal');
must(
  await js(() => {
    const s = getComputedStyle(document.querySelector('.term-in'));
    return /VT323/.test(s.fontFamily) && s.caretShape === 'block';
  }),
  'and so are the font and the cursor',
);
await shot('terminal');
await page.reload();
await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'));
await wait(400);
must((await wall()) === 'skyline' && /❯/.test(await page.innerText('.term')), 'everything survives a restart');
must(!/new looks/.test(await page.innerText('#toasts')), 'the message about the looks comes once');

/* ---------- lock screen ---------- */
const lockUp = () => page.$('.lock');
await js(() => __ch.idleFor(11));
await page.waitForSelector('.lock', { timeout: 7000 });
await wait(1000);
await shot('lock');
await page.keyboard.press('x');
await wait(400);
must(!(await lockUp()), 'any key opens it');
must((await js(() => __ch.session.terms[0].input.value)) === '', 'and that key is not typed');
await page.keyboard.press('Alt+l');
must(await lockUp(), 'Alt+L locks');
await page.mouse.move(200, 200);
must(await lockUp(), 'moving the mouse is not enough');
await page.mouse.click(300, 300);
await wait(400);
must(!(await lockUp()), 'a click is');
await js(() => {
  __ch.startMission(__ch.byId('term-1'));
  __ch.idleFor(60);
});
await wait(5600);
must(!(await lockUp()), 'it never comes up during a mission');

/* ---------- the desk answers ---------- */
const alarm = () => js(() => +(__ch.wm.desk.dataset.alarm || 0));
must((await alarm()) === 0, 'the desk is calm in a mission about the shell');
await js(() => {
  __ch.startLive();
  __ch.redteam.stage = 2;
});
await wait(700);
must((await alarm()) === 2, 'it tenses up while the attacker gets closer');
await js(() => {
  __ch.redteam.rooted = true;
});
await wait(700);
must((await alarm()) === 3, 'and most when they are root');
await page.keyboard.press('Alt+l');
must(!(await lockUp()), 'live defense cannot be locked away');
await shot('alarm');
await js(() => {
  __ch.redteam.alive = false;
  __ch.redteam.onEnd({ win: true, reason: '' });
});
await wait(700);
must((await alarm()) === 0, 'it settles when the attack is over');
await js(() => {
  __ch.startMission(__ch.byId('def-harden'));
  __ch.session.w.emit('alert', { alert: { rule: 'Test', sev: 'high' } });
});
await wait(700);
must((await alarm()) > 0, 'an alert in a defense mission is felt');
await js(() => __ch.startSandbox());
must((await alarm()) === 0, 'leaving it ends that');

/* ---------- background sound ---------- */
await page.click('#sound-btn');
await page.click('#soundbox .sw >> nth=2');
must(!(await js(() => __ch.sound.settings().amb)), 'the server room has its own switch');
must((await js(() => __ch.sound.settings().mute)) === false, 'which leaves the other sounds on');
await page.keyboard.press('Escape');

/* ---------- photo mode ---------- */
await run('Photo mode');
await wait(300);
must(!(await page.isVisible('#bar')) && !(await page.isVisible('#toasts .toast')), 'photo mode hides the clutter');
must(!/false|undefined/.test(await page.innerText('.ph-hint')), 'its hint reads well');
await shot('photo');
await page.keyboard.press('ArrowRight');
const shown = () =>
  js(
    () =>
      [...document.querySelectorAll('.page.on > .win')].filter((w) => w.checkVisibility({ visibilityProperty: true }))
        .length,
  );
must((await shown()) === 1, 'one window alone');
await page.keyboard.press('ArrowRight');
must((await shown()) === 0, 'and the wallpaper alone');
const open = await js(() => __ch.wm.wss.flat().length);
for (const k of ['Alt+w', 'Alt+Enter', 'Alt+l']) await page.keyboard.press(k);
must((await js(() => __ch.wm.wss.flat().length)) === open && !(await lockUp()), 'no window opens or closes unseen');
await page.keyboard.press('Escape');
must((await page.isVisible('#bar')) && (await shown()) > 1, 'Escape brings the desk back');

/* ---------- a damaged save ---------- */
await js(() => localStorage.setItem('bp-looks', '{"wall":"gone","font":7,"prompt":"blocks","lock":"x"}'));
await page.reload();
await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'));
must(/learner@tayri ~ \]\$/.test(await page.innerText('.term')), 'a damaged save falls back to the defaults');
await done();
