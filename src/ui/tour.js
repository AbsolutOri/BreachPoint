import { h, el } from './dom.js';
import { ICON } from './icons.js';
import { Knight, typeLine, briefing } from './knight.js';
import { Progress } from '../missions/state.js';
import { TRACKS } from '../missions/missions.js';

/* The guided tour. A step: { say, target, task?, done?, show?, before?, after?, ready?, allow?, side? }
   before() sets up the desktop and runs again when ready() is false. show() does the task for the player. */
const KEY = 'bp-tour';
export const tourSeen = () => !!localStorage.getItem(KEY);
const kbd = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(' + ');
const code = (c) => `<code>${c}</code>`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

let active = null;

export async function startTour(api) {
  if (active) return;
  active = {};
  api.wm.gate = () => false;
  const how = await briefing({
    kicker: 'Guardian of TAyriBox',
    go: 'Begin training',
    skip: 'Skip the tour',
    lines: [
      'You found your way in. Good.',
      'I am the Arch Knight. I guard TAyriBox, the network behind this screen.',
      'Every machine in it is simulated. Attack them, break them, defend them. Nothing you do here reaches a real computer.',
      'Give me three minutes and I will show you how to use this place.',
    ],
  });
  if (how === 'skip') {
    active = null;
    return finish(api, false);
  }
  active = new Tour(api);
}

function finish(api, all) {
  localStorage.setItem(KEY, all ? 'done' : 'skipped');
  api.wm.gate = null;
  active = null;
  if (!all && api.session()?.kind !== 'mission') api.home();
  api.wm.toast(
    all
      ? '<b>Tour complete.</b> Replay it any time: launcher, then Guided tour.'
      : 'Tour skipped. You can start it from the launcher: <b>Guided tour</b>.',
    all ? 'good' : '',
  );
}

function steps(api) {
  const { wm } = api;
  const S = () => api.session();
  const winOf = (title) => wm.wss[wm.cur].find((w) => w.app.title === title)?.el;
  const term = () => S()?.terms[0];
  const type = async (line) => {
    const t = term();
    if (!t || t.busy) return;
    t.input.value = '';
    for (const ch of line) {
      t.input.value += ch;
      await new Promise((r) => setTimeout(r, 45));
    }
    await new Promise((r) => setTimeout(r, 220));
    t.input.value = '';
    t.submit(line);
  };
  const lab = {
    ready: () => S()?.kind === 'sandbox' && !!term(),
    before: () => {
      if (S()?.kind !== 'sandbox' || !term()) api.lab();
    },
  };
  const picker = {
    ready: () => wm.cur === 0 && !!winOf('Missions'),
    before: () => {
      wm.hideLauncher();
      wm.goWs(0);
      if (!winOf('Missions')) api.missions();
      const map = wm.wss[0].find((w) => w.app.title === 'Network Map');
      if (map) wm.close(map);
    },
  };
  const card = () => el('.browser .card[data-id="term-1"]') || el('.browser .card');
  const inMission = {
    ready: () => S()?.mission?.id === 'term-1',
    before: () => {
      if (S()?.mission?.id !== 'term-1') api.mission('term-1');
    },
  };
  let ran;
  const watch = () => {
    if (ran?.w !== S()?.w) ran = S() && new Progress(S().w);
    return ran;
  };
  watch();
  return [
    {
      ...lab,
      target: () => winOf('Terminal'),
      say: 'This is your terminal. Every tool you will use runs from here. Start small: ask the machine who you are.',
      task: `Type ${code('whoami')} and press ${kbd('Enter')}`,
      done: () => watch()?.ran(/^\s*whoami\b/),
      show: () => type('whoami'),
      typing: true,
    },
    {
      ...lab,
      target: () => winOf('Terminal'),
      say: 'That is your account on this machine. Now find out who else is here. A ping sweep knocks on every address and lists the ones that answer.',
      task: `Run ${code('nmap -sn 10.10.10.0/24')}`,
      done: () => watch()?.okRan(/nmap\s+.*10\.10\.10\.0\/24/),
      show: () => type('nmap -sn 10.10.10.0/24'),
      typing: true,
    },
    {
      ...lab,
      target: () => winOf('Network Map'),
      say: 'The Network Map draws the same machines. You are at the bottom, the servers are above you. In a live attack, a server that falls turns red.',
    },
    {
      ...lab,
      target: () => el('#bar .ws'),
      say: 'One screen is not enough, so you have workspaces. The lab keeps its flag board on the second one.',
      allow: ['ws'],
      task: `Click workspace <b>2</b>, or press ${kbd('Alt', '2')}`,
      done: () => wm.cur === 1,
      show: () => wm.goWs(1),
    },
    {
      ready: () => S()?.kind === 'sandbox' && wm.cur === 1 && !!winOf('Flags'),
      before: () => {
        if (S()?.kind !== 'sandbox' || !wm.wss[1].some((w) => w.app.title === 'Flags')) api.lab();
        wm.goWs(1);
      },
      target: () => winOf('Flags'),
      say: () =>
        `Flags are proof that you got in. This lab hides ${S().targets.length} of them. When you find one, hand it in with ${code('submit')} and it lights up here.`,
    },
    {
      target: () => (wm.themes.open ? el('#themes .box') : wm.themes.btn),
      say: 'You will spend hours in here, so make it easy on your eyes. Open <b>Theme</b> and try a few colors. Press Continue when one suits you.',
      after: () => wm.themes.hide(),
    },
    {
      target: () => el('#bar .logo'),
      say: 'Everything else opens from the launcher. Remember this shortcut more than any other.',
      allow: ['launcher'],
      task: `Press ${kbd('Ctrl', 'Space')}, or click my crest`,
      done: () => el('#launch').classList.contains('show'),
      show: () => wm.showLauncher(),
    },
    {
      ready: () => el('#launch').classList.contains('show'),
      before: () => {
        wm.goWs(0);
        wm.showLauncher();
      },
      target: () => el('#launch .box'),
      say: 'Type a few letters to filter, or pick from the list. Open the missions.',
      allow: ['run:Missions'],
      task: 'Choose <b>Missions</b>',
      done: () => !!winOf('Missions'),
      show: () => {
        wm.hideLauncher();
        api.missions();
      },
    },
    {
      ...picker,
      target: () => winOf('Missions'),
      scroll: () => el('.browser'),
      say: () =>
        `Missions are grouped by skill: ${list(TRACKS)}. The dots show how hard each one is. If you are new, start at the top and work down.`,
    },
    {
      ...picker,
      target: card,
      say: 'This is the first one. It teaches you to move around a machine, and everything after it builds on that.',
      task: 'Click the mission to start it',
      done: () => S()?.mission?.id === (card()?.dataset.id || 'term-1'),
      show: () => api.mission('term-1'),
    },
    {
      ...inMission,
      target: () => winOf('Lesson'),
      say: `On the left is your briefing and the steps. A step ticks itself off once you have really done it. If you are stuck, ${code('Show hint')} gives you a push.`,
    },
    {
      ...inMission,
      target: () => winOf('Terminal'),
      say: 'Take the first step now. See which folder you are in, then list what is inside it.',
      task: `Run ${code('pwd')}, then ${code('ls')}`,
      done: () => S()?.stepDone(0),
      show: async () => {
        await type('pwd');
        await new Promise((r) => setTimeout(r, 700));
        await type('ls');
      },
      typing: true,
    },
    {
      ...inMission,
      target: () => null,
      say: 'Later, open <b>Live defense</b> from the launcher. An attacker comes at your network in real time and you have to stop them. Learn first. Then face that.',
    },
    {
      ...inMission,
      target: () => winOf('Lesson'),
      last: true,
      say: 'You know enough to start. Finish this mission, then take the next. I will be watching the network.',
    },
  ];
}

class Tour {
  constructor(api) {
    this.api = api;
    this.wm = api.wm;
    this.i = -1;
    this.box = null;
    this.sideNow = null;
    if (api.session()?.kind !== 'sandbox') api.lab();
    this.wm.goWs(0);
    this.steps = steps(api);
    this.wm.gate = (a) => {
      const s = this.cur;
      if (!s) return false;
      const ok = (s.allow || []).includes(a);
      if (!ok && a.startsWith('run:')) this.nudge();
      return ok;
    };
    this.knight = new Knight({ width: 330 });
    this.dims = [0, 1, 2, 3].map(() => h('div', { class: 'td' }));
    this.ring = h('div', { class: 'tring' });
    this.text = h('p', { class: 'tsay', 'aria-live': 'polite' });
    this.task = h('div', { class: 'ttask' });
    this.pips = h('div', { class: 'tpips', 'aria-hidden': 'true' }, ...this.steps.map(() => h('i')));
    this.nextBtn = h('button', { class: 'kbtn main', onclick: () => this.next() }, 'Continue');
    this.showBtn = h(
      'button',
      {
        class: 'kbtn',
        onclick: () => {
          this.showBtn.disabled = true;
          this.cur.show();
        },
      },
      'Show me',
    );
    this.plate = h(
      'div',
      {
        class: 'tplate',
        role: 'dialog',
        'aria-label': 'Arch Knight tour',
        onclick: (e) => {
          if (e.target.tagName !== 'BUTTON') this.line?.finish();
          this.refocus();
        },
      },
      h(
        'div',
        { class: 'thead' },
        h('div', { class: 'kname' }, 'Arch Knight'),
        h('button', { class: 'tskip', onclick: () => this.end(false) }, 'Skip tour'),
      ),
      this.text,
      this.task,
      h('div', { class: 'tfoot' }, this.pips, this.showBtn, this.nextBtn),
    );
    // the knight stands behind the lit window (his layer is cut out around it), the plate in front
    this.figure = h('div', { class: 'tstage dark' }, this.knight.node);
    this.stage = h('div', { class: 'tstage' }, this.plate);
    this.back = h('div', { class: 'tback' }, this.figure);
    this.root = h('div', { id: 'tour' }, ...this.dims, this.back, this.ring, this.stage);
    document.body.append(this.root);
    this.knight.pose({ spread: 0.15 }).enter();
    this.knight.onFrame((dt) => this.frame(dt));
    this.poll = setInterval(() => this.check(), 160);
    this.next();
  }
  get cur() {
    return this.steps[this.i];
  }
  next() {
    if (this.ended || this.moving) return;
    if (this.i === this.steps.length - 1) return this.end(true);
    this.cur?.after?.();
    this.i++;
    const s = this.cur;
    this.ok = false;
    s.before?.();
    this.pips.childNodes.forEach((p, n) => {
      p.className = n < this.i ? 'past' : n === this.i ? 'now' : '';
    });
    this.line?.stop();
    this.knight.speak(true);
    this.line = typeLine(this.text, typeof s.say === 'function' ? s.say() : s.say, {
      onEnd: () => this.knight.speak(false),
    });
    this.task.className = 'ttask' + (s.task ? ' on' : '');
    this.task.innerHTML = s.task ? `<span class="tbox"></span><span>${s.task}</span>` : '';
    this.nextBtn.style.display = s.task ? 'none' : '';
    this.nextBtn.textContent = s.last ? 'Start the mission' : 'Continue';
    this.showBtn.style.display = s.task ? '' : 'none';
    this.showBtn.disabled = false;
    if (s.scroll) this.pan(s.scroll());
    else if (s.target) s.target()?.scrollIntoView?.({ block: 'nearest' });
    this.place();
    this.refocus();
  }
  /* run down the list and back, so the player sees that there is more below */
  pan(node) {
    if (!node || node.scrollHeight <= node.clientHeight + 4) return;
    const far = node.scrollHeight - node.clientHeight,
      at = this.i,
      t0 = performance.now(),
      dur = Math.min(5200, 1800 + far * 1.5);
    const go = (t) => {
      if (this.ended || this.i !== at) {
        node.scrollTop = 0;
        return;
      }
      const p = Math.min(1, (t - t0) / dur);
      node.scrollTop = far * Math.sin(p * Math.PI) ** 2;
      if (p < 1) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }
  refocus() {
    const s = this.cur;
    if (!s || this.ended) return;
    if (!s.task) this.nextBtn.focus({ preventScroll: true });
    else if (s.typing) this.api.session()?.terms[0]?.focus();
    else if (el('#launch').classList.contains('show')) this.wm.lInput.focus();
    else document.activeElement?.blur();
  }
  nudge() {
    this.task.classList.remove('nudge');
    void this.task.offsetWidth;
    this.task.classList.add('nudge');
  }
  check() {
    const s = this.cur;
    if (!s || this.moving || this.ended) return;
    this.place();
    if (s.done?.()) {
      this.moving = true;
      this.task.classList.add('ok');
      this.line?.finish();
      this.knight.flare();
      setTimeout(() => {
        this.moving = false;
        this.next();
      }, 950);
    } else if (s.ready && !s.ready()) {
      s.before();
      this.refocus();
    }
  }
  rect() {
    const t = this.cur?.target?.();
    if (!t) return null;
    const r = t.getBoundingClientRect(),
      p = 5;
    return {
      x: Math.max(0, r.left - p),
      y: Math.max(0, r.top - p),
      r: Math.min(innerWidth, r.right + p),
      b: Math.min(innerHeight, r.bottom + p),
    };
  }
  /* stand on the side with the most room, and turn towards what is being explained */
  place() {
    const r = this.rect();
    const mid = r ? (r.x + r.r) / 2 : innerWidth;
    const wide = r && r.r - r.x > innerWidth * 0.7;
    const side = !r ? 'mid' : wide || mid < innerWidth / 2 ? 'right' : 'left';
    if (side !== this.sideNow) {
      this.sideNow = side;
      this.stage.dataset.side = this.figure.dataset.side = side;
      this.knight.flare(0.7);
    }
    const w = Math.max(270, Math.min(360, innerHeight * 0.42));
    if (Math.abs(w - this.knight.width) > 1) this.knight.resize(w);
    this.knight.pose({
      look: side === 'right' ? -1 : side === 'left' ? 1 : 0,
      left: side === 'right' ? 1 : 0,
      right: side === 'left' ? 1 : 0,
      spread: side === 'mid' ? 0.7 : 0.15,
    });
  }
  frame(dt) {
    if (this.ended) return;
    if (innerWidth + innerHeight !== this.size) {
      this.size = innerWidth + innerHeight;
      this.place();
    }
    const goal = this.rect() || { x: innerWidth / 2, y: innerHeight / 2, r: innerWidth / 2, b: innerHeight / 2 };
    this.box ||= { x: 0, y: 0, r: innerWidth, b: innerHeight };
    const k = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 9),
      b = this.box;
    for (const n in goal) {
      b[n] += (goal[n] - b[n]) * k;
      if (Math.abs(goal[n] - b[n]) < 0.4) b[n] = goal[n];
    }
    const set = (e, x, y, r, m) =>
      Object.assign(e.style, {
        left: x + 'px',
        top: y + 'px',
        width: Math.max(0, r - x) + 'px',
        height: Math.max(0, m - y) + 'px',
      });
    const [T, L, R, B] = this.dims,
      W = innerWidth,
      H = innerHeight;
    // whole pixels, so the four panels meet without a seam
    const x = Math.round(b.x),
      y = Math.round(b.y),
      r = Math.round(b.r),
      m = Math.round(b.b);
    set(T, 0, 0, W, y);
    set(L, 0, y, x, m);
    set(R, r, y, W, m);
    set(B, 0, m, W, H);
    set(this.ring, x, y, r, m);
    this.back.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0ZM${x} ${y}V${m}H${r}V${y}Z")`;
    this.figure.style.paddingBottom = this.plate.offsetHeight - 74 + 'px';
    this.ring.style.opacity = this.cur?.target?.() ? 1 : 0;
  }
  end(all) {
    if (this.ended) return;
    this.ended = true;
    clearInterval(this.poll);
    this.line?.stop();
    this.knight.flare().leave();
    this.root.classList.add('out');
    finish(this.api, all);
    this.api.session()?.terms[0]?.focus();
    setTimeout(() => {
      this.knight.dispose();
      this.root.remove();
    }, 650);
  }
}
