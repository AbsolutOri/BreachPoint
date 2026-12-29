import { h } from './dom.js';
import { ICON } from './icons.js';
import { scene, ask, accuse, Radio } from './story.js';
import { DifficultyPicker } from './difficulty.js';
import { byId } from '../missions/missions.js';
import { levelName } from '../missions/difficulty.js';
import { loadCase, saveCase, dropCase, newCase, packHome, mark, rewind } from '../campaign/case.js';
import {
  CHAPTERS,
  TITLE,
  EVIDENCE,
  SUSPECTS,
  ENDINGS,
  verdict,
  endingLines,
  wrongLines,
} from '../campaign/chapters.js';
import { NinthNight } from '../campaign/night.js';

const NUM = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

/* Runs the story: scenes, chapters, the case file and the ending. */
export class Campaign {
  constructor(api) {
    this.api = api;
    this.c = loadCase();
  }
  chapter(i) {
    const ch = CHAPTERS[i](this.c);
    return Object.assign(ch, { track: 'Campaign', number: i + 1 });
  }
  save() {
    saveCase(this.c);
    window.dispatchEvent(new CustomEvent('bp-case'));
  }
  open() {
    const { wm } = this.api;
    if (this.win && wm.wss.some((s) => s.includes(this.win))) wm.close(this.win);
    /* the case file needs room, so it gets a workspace of its own */
    const free = wm.wss.findIndex((x) => !x.length),
      ws = wm.wss[wm.cur].length && free >= 0 ? free : wm.cur;
    this.win = wm.open(CampaignApp(this), { ws, tag: 'story' });
    wm.goWs(ws);
  }
  async ensure() {
    if (!this.c) {
      this.c = await newCase();
      this.save();
    }
  }
  async begin() {
    await this.ensure();
    return this.play(this.c.chapter);
  }
  async replay(i) {
    if (!rewind(this.c, i)) return;
    this.save();
    return this.play(i);
  }
  restart() {
    dropCase();
    this.c = null;
    window.dispatchEvent(new CustomEvent('bp-case'));
  }

  async play(i) {
    if (this.busy || this.api.wm.gate) return;
    this.busy = true;
    try {
      const c = this.c;
      if (i >= CHAPTERS.length) return await this.name();
      mark(c, i);
      this.save();
      const ch = this.chapter(i);
      await scene({
        kicker: `Chapter ${NUM[i].toLowerCase()}`,
        title: ch.title,
        lines: ch.intro,
        next: ch.live ? 'Start the clock' : 'Begin',
      });
      this.start(i, ch);
    } finally {
      this.busy = false;
    }
  }
  start(i, ch) {
    this.api.startMission(ch, {
      onStart: (s, r) => this.wire(ch, s, r),
      onWin: (level) => this.finish(i, ch, level),
      again: () => this.again(i),
    });
  }
  /* the same chapter once more, without its opening scene */
  again(i) {
    if (this.busy || !rewind(this.c, i)) return;
    this.save();
    this.start(i, this.chapter(i));
    this.api.wm.toast(`Restarted: <b>Chapter ${i + 1}</b>`, '');
  }
  /* radio lines, evidence and the ninth night, all driven by the running lab */
  wire(ch, s, r) {
    const c = this.c,
      { wm } = this.api,
      radio = new Radio(wm.desk, (t) => s.onSay?.(t)),
      said = new Set(),
      found = new Set(c.evidence);
    this.run = { s, r, radio, found };
    const look = () => {
      if (s._won && !ch.live) return;
      ch.steps.forEach((st, k) => {
        if (st.say && !said.has(k) && s.stepDone(k)) {
          said.add(k);
          radio.say(st.say);
        }
      });
      ch.finds.forEach((f) => {
        let ok = false;
        try {
          ok = f.check(s.progress);
        } catch {
          /* not there yet */
        }
        if (ok && !found.has(f.id)) {
          found.add(f.id);
          wm.toast(`<b>Evidence:</b> ${EVIDENCE[f.id].name}`, 'good');
        }
      });
    };
    const off = s.w.on(look),
      dispose = s.dispose.bind(s);
    s.dispose = () => {
      off();
      radio.stop();
      dispose();
    };
    if (!ch.live) return;
    const time = h('b', {}),
      tray = h('div', { class: 'tray live' }, h('span', { class: 'dot' }), time);
    const pause = h(
      'button',
      {
        class: 'tray',
        onclick: () => {
          s.w.paused = !s.w.paused;
          pause.textContent = s.w.paused ? 'Resume' : 'Pause';
        },
      },
      'Pause',
    );
    const night = new NinthNight(s.w, r.net, c, {
      level: s.level,
      say: (t, kind) => radio.say(t, kind),
      onTick: (left) => {
        time.textContent =
          left > 0 ? `02:17 in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'THEY ARE HERE';
      },
      onEnd: (res) => {
        c.night = res;
        wm.setTray([]);
        setTimeout(() => {
          if (!s.w.dead) s.win();
        }, 1500);
      },
    });
    s.w.data.night = night;
    night.onTick(night.left);
    wm.setTray([tray, pause]);
    night.start();
  }
  async finish(i, ch, level) {
    const c = this.c,
      { s, r, radio, found } = this.run,
      { wm, clearAll } = this.api;
    if (this.busy) return;
    this.busy = true;
    try {
      await radio.drain();
      if (s.w.dead) return;
      const say = (o) => scene({ kicker: `Chapter ${NUM[i].toLowerCase()}`, title: ch.title, ...o });
      await say({ lines: typeof ch.outro === 'function' ? ch.outro(c) : ch.outro, next: 'Continue' });
      if (ch.live && c.night.lost.length) {
        const pick = await ask({
          kicker: 'The ninth night',
          title: 'They got something. Do you live with it?',
          options: [
            { id: 'on', label: 'Carry on', text: 'The loss stays in the story, and in the ending.' },
            { id: 'again', label: 'Play the night again', text: 'Back to the operations room, with the clock reset.' },
          ],
        });
        if (pick === 'again') {
          clearAll();
          rewind(c, i);
          this.save();
          this.busy = false;
          return this.play(i);
        }
      }
      c.evidence = [...found];
      if (ch.choice) {
        const id = await ask({ kicker: 'Your call', title: ch.choice.ask, options: ch.choice.options });
        c.choices[ch.choice.id] = id;
        await scene({ lines: [ch.choice.options.find((o) => o.id === id).reply], next: 'Continue' });
      }
      if (!ch.live) packHome(c, r.net.me, r.net.me.users[r.entry.user].home);
      ch.after?.(c);
      c.done.push(i);
      c.levels[i] = level;
      c.chapter = i + 1;
      this.save();
      clearAll();
      if (ch.final) return await this.name();
      this.open();
      wm.toast(`Chapter ${i + 1} done. The next one is ready.`, 'good');
    } finally {
      this.busy = false;
    }
  }
  async name() {
    const c = this.c;
    for (;;) {
      const { who, picks } = await accuse({
          suspects: SUSPECTS,
          evidence: c.evidence.map((id) => ({ id, ...EVIDENCE[id] })),
        }),
        v = verdict(c, who, picks);
      if (v.ending === 'wrong') {
        c.wrong = (c.wrong || 0) + 1;
        this.save();
        await scene({ title: 'No.', lines: wrongLines[who], next: 'Look again' });
        continue;
      }
      c.ending = v.ending;
      this.save();
      await scene({ kicker: TITLE, title: ENDINGS[v.ending].title, lines: endingLines(c, v), next: 'Close the case' });
      window.dispatchEvent(new CustomEvent('bp-campaign-end', { detail: { ending: v.ending } }));
      return this.open();
    }
  }
}

/* The campaign window: chapters on the left, the case file on the right. */
export function CampaignApp(camp) {
  const node = h('div', { class: 'camp' });
  const draw = () => {
    const c = camp.c,
      at = c?.chapter ?? 0,
      over = !!c?.ending;
    node.innerHTML = '';
    const main = h(
      'button',
      { class: 'st-go', onclick: () => camp.begin() },
      !c
        ? 'Start the story'
        : at >= CHAPTERS.length
          ? 'Name the intruder'
          : at === 0 && !c.done.length
            ? 'Start chapter one'
            : `Continue with chapter ${NUM[at].toLowerCase()}`,
    );
    node.append(
      h(
        'div',
        { class: 'camp-hero' },
        h('img', { src: 'brand.webp', alt: '' }),
        h(
          'div',
          {},
          h('h1', {}, TITLE),
          h(
            'p',
            {},
            over
              ? `Case closed: ${ENDINGS[c.ending].title.toLowerCase()}. Replay a chapter below to decide differently.`
              : 'A story inside TAyriBox. Someone comes to the same company every night at 02:17. Tonight would be the ninth time. Eight chapters, one case, and what you do in one stays done in the next.',
          ),
          h('div', { class: 'st-act' }, !over && main, DifficultyPicker()),
        ),
      ),
    );
    const facts = c || { facts: { archives: {} }, choices: {}, evidence: [], start: Date.now(), done: [] };
    const list = h(
      'ol',
      { class: 'camp-list' },
      ...CHAPTERS.map((mk, i) => {
        const ch = mk(facts),
          done = i < at,
          now = !over && i === at,
          seen = done || now;
        const pract = now && ch.practice.map(byId).filter(Boolean);
        return h(
          'li',
          { class: done ? 'done' : now ? 'now' : 'next' },
          h('span', { class: 'no' }, done ? h('span', { class: 'ic', html: ICON.check }) : String(i + 1)),
          h(
            'div',
            {},
            h('b', {}, seen ? ch.title : 'Not yet'),
            seen &&
              h(
                'span',
                {},
                ch.place + (done && c.levels[i] ? ` · ${levelName(c.levels[i])}` : ` · about ${ch.time} min`),
              ),
            pract?.length
              ? h(
                  'span',
                  { class: 'prac' },
                  'Practice first: ',
                  ...pract.map((m) => h('button', { onclick: () => camp.api.startMission(m) }, m.title)),
                )
              : null,
          ),
          done &&
            c.marks?.[i] &&
            h(
              'button',
              {
                class: 'redo',
                title: 'Go back to this chapter. Everything after it is undone.',
                onclick: async () => {
                  if (
                    (await ask({
                      kicker: `Chapter ${NUM[i].toLowerCase()}`,
                      title: 'Go back to this chapter?',
                      options: [
                        { id: 'yes', label: 'Go back', text: 'Everything you did after this point is undone.' },
                        { id: 'no', label: 'Stay', text: 'Keep the story as it is.' },
                      ],
                    })) === 'yes'
                  )
                    camp.replay(i);
                },
              },
              'Replay',
            ),
        );
      }),
    );
    const file = h('div', { class: 'camp-file' }, h('h3', {}, 'Case file'));
    if (!c?.evidence.length)
      file.append(
        h(
          'p',
          { class: 'muted' },
          'Empty. What you find in each chapter is kept here, and you will need it at the end.',
        ),
      );
    else
      file.append(
        h(
          'ul',
          {},
          ...c.evidence.map((id) => h('li', {}, h('b', {}, EVIDENCE[id].name), h('span', {}, EVIDENCE[id].text))),
        ),
      );
    const made = CHAPTERS.map((mk) => mk(facts).choice).filter((q) => q && c?.choices[q.id]);
    if (made.length || c?.night)
      file.append(
        h('h3', {}, 'What you decided'),
        h(
          'ul',
          {},
          ...made.map((q) =>
            h('li', {}, h('b', {}, q.options.find((o) => o.id === c.choices[q.id]).label), h('span', {}, q.ask)),
          ),
          c.night &&
            h(
              'li',
              {},
              h('b', {}, c.night.lost.length ? 'The ninth night was lost' : 'The ninth night was held'),
              h(
                'span',
                {},
                c.night.lost.includes('files')
                  ? 'The archives reached the buyer.'
                  : c.night.lost.length
                    ? 'One night of orders reached the buyer.'
                    : c.night.shopDown
                      ? 'Nothing left, but the shop went dark.'
                      : 'Nothing left the building.',
              ),
            ),
        ),
      );
    if (c) {
      const again = h(
        'button',
        {
          class: 'st-skip',
          onclick: async () => {
            if (
              (await ask({
                title: 'Start the story over?',
                options: [
                  { id: 'yes', label: 'Start over', text: 'The case file is deleted. New passwords, same intruder.' },
                  { id: 'no', label: 'Keep playing', text: 'Nothing changes.' },
                ],
              })) === 'yes'
            )
              camp.restart();
          },
        },
        'Start over',
      );
      file.append(again);
    }
    node.append(h('div', { class: 'camp-body' }, list, file));
  };
  window.addEventListener('bp-case', draw);
  draw();
  return {
    icon: ICON.play,
    title: 'Campaign',
    sub: TITLE,
    node,
    dispose: () => window.removeEventListener('bp-case', draw),
  };
}
