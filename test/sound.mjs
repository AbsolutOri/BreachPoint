/* Renders every sound without speakers and checks its level, then uses the sound panel, the mute key and the coach like a player.
   node test/sound.mjs [folder for screenshots and a .wav of all sounds] */
import fs from 'node:fs';
import { openApp } from './page.mjs';
const dir = process.argv[2];
const { page, must, shot, type, text, done } = await openApp({ dir });
const R = await page.evaluate(async () => {
  const { Synth, SOUNDS, HUM, sing } = __ch.sound,
    out = [],
    sr = 44100;
  const stat = (d) => {
    let p = 0,
      e = 0;
    for (const x of d) {
      p = Math.max(p, Math.abs(x));
      e += x * x;
    }
    return { peak: p, rms: Math.sqrt(e / d.length) };
  };
  for (const n of Object.keys(SOUNDS)) {
    const c = new OfflineAudioContext(1, sr * 4.5, sr),
      s = new Synth(c);
    sing(s, n);
    const d = (await c.startRendering()).getChannelData(0);
    let end = d.length;
    while (end && Math.abs(d[end - 1]) < 0.0008) end--;
    let hot = 0;
    for (let i = 0; i + 8820 < d.length; i += 4410) hot = Math.max(hot, stat(d.subarray(i, i + 8820)).rms);
    out.push({
      n,
      ...stat(d),
      hot,
      sec: end / sr,
      pcm: Array.from(d.subarray(0, end), (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)),
    });
  }
  for (const t of [0, 1]) {
    const c = new OfflineAudioContext(1, sr * 12, sr),
      s = new Synth(c);
    s.startAmbience();
    s.ambience(HUM);
    s.tension(t);
    const d = (await c.startRendering()).getChannelData(0).subarray(sr * 5);
    out.push({
      n: t ? 'ambience+tension' : 'ambience',
      ...stat(d),
      hot: stat(d).rms,
      sec: 7,
      pcm: Array.from(d, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)),
    });
  }
  return out;
});
const db = (x) => (20 * Math.log10(x || 1e-9)).toFixed(1).padStart(6);
for (const r of R) {
  console.log(r.n.padEnd(18), 'peak', db(r.peak), 'loudest 0.2 s', db(r.hot), 'length', r.sec.toFixed(2));
  if (!(r.peak > 0.002 && r.peak < 0.98)) must(false, `${r.n} is silent or clips`);
}
const L = Object.fromEntries(R.map((r) => [r.n, r]));
must(
  L.key.hot < L.step.hot && L.step.hot < L.slam.hot,
  'key clicks are quieter than notices, notices are quieter than impacts',
);
must(L.ambience.rms < L.step.hot, 'the hum stays under everything');
if (dir) {
  const gap = Array(11025).fill(0),
    all = R.flatMap((r) => [...r.pcm, ...gap]),
    b = Buffer.alloc(44 + all.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + all.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(44100, 24);
  b.writeUInt32LE(88200, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(all.length * 2, 40);
  all.forEach((x, i) => b.writeInt16LE(x, 44 + i * 2));
  fs.writeFileSync(dir + '/sounds.wav', b);
}

const played = () => page.evaluate(() => __ch.sound.played.slice(-12));
const box = () => page.$eval('#soundbox', (e) => !e.hidden);
await page.click('#sound-btn');
must(await box(), 'the speaker button opens the panel');
await shot('sound-panel');
await page.$eval('#soundbox input', (e) => {
  e.value = 25;
  e.dispatchEvent(new Event('input'));
});
must((await page.evaluate(() => __ch.sound.settings().vol)) === 0.25, 'the slider sets the volume');
await page.keyboard.press('Escape');
must(!(await box()), 'Escape closes it');
await page.evaluate(() => __ch.startSandbox());
await page.waitForTimeout(400);
await page.keyboard.press('Control+m');
must(await page.evaluate(() => __ch.sound.settings().mute), 'Ctrl+M mutes');
await shot('muted');
await page.reload();
await page.waitForFunction(() => document.querySelector('.browser .card') && !document.querySelector('#boot'), null, {
  timeout: 15000,
});
must(
  await page.evaluate(() => __ch.sound.settings().mute && __ch.sound.settings().vol === 0.25),
  'volume and mute survive a restart',
);
await page.keyboard.press('Control+m');
await type('nmpa 10.10.10.0/24');
await page.waitForTimeout(400);
must(/Did you mean nmap/.test(await text()), 'the coach speaks under a failed command');
must((await played()).includes('coach') && (await played()).includes('key'), 'typing and the coach are heard');
await shot('coach');
await type('nmpa 10.10.10.0/24');
await page.waitForTimeout(300);
must((await text()).match(/Did you mean nmap/g).length === 1, 'it does not repeat itself');
await type('cat nothing.txt');
await page.keyboard.type('ls');
await page.waitForTimeout(300);
must((await page.evaluate(() => __ch.session.terms[0].input.value)) === 'ls', 'typing goes on while it speaks');
await page.keyboard.press('Enter');
await page.evaluate(() => {
  localStorage.setItem('bp-difficulty', 'expert');
  __ch.startSandbox();
});
await page.waitForTimeout(300);
await type('nmpa');
await page.waitForTimeout(300);
must(!(await page.$('.coach')), 'it is silent on Expert');
await done();
