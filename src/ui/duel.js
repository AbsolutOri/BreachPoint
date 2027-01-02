import { h, esc, md } from './dom.js';
import { ICON } from './icons.js';
import { cleanName } from './card.js';
import { TermApp, LogApp, AlertApp, MapApp } from './apps.js';
import { play, tension } from './sound.js';
import { Host, Guest } from '../duel/room.js';
import { Match, MINUTES, HEADS, POINTS } from '../duel/match.js';
import { View, FarShell } from '../duel/view.js';
import { forLab, forPlayer } from '../duel/protocol.js';
import { SIZES } from '../missions/random.js';

/* Multiplayer on the screen: the window to host or join, the two rounds, and the result. */
const NAME = 'bp-name',
  RULES = 'bp-duel',
  ROLE = { attack: 'You attack', defend: 'You defend' };
const PAGES = {
  menu: 'menuPage',
  firewall: 'firewallPage',
  hosting: 'hostPage',
  join: 'joinPage',
  joining: 'joiningPage',
  lobby: 'lobbyPage',
  play: 'roundPage',
  over: 'resultPage',
};
const time = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const code = (s) => h('code', {}, s);
const button = (text, onclick, main) => h('button', { class: 'kbtn' + (main ? ' main' : ''), onclick }, text);
/* asks once more on the button itself */
function sure(text, again, go) {
  const b = button(text, () => {
    if (b.dataset.sure) return go();
    b.dataset.sure = '1';
    b.textContent = again;
    setTimeout(() => {
      delete b.dataset.sure;
      b.textContent = text;
    }, 4000);
  });
  return b;
}

const TROUBLE = [
  'Are both PCs on the same Wi-Fi or router? A guest Wi-Fi often keeps devices apart, and so does a VPN.',
  'Did the PC that hosts say no when Windows asked? There, open Windows Security, then Firewall & network protection, then Allow an app through firewall, and tick Breachpoint.',
  'If it still does not work, swap: let the other PC host.',
];
const ERRORS = {
  typo: 'That is not a full code, or there is a typing mistake in it. It looks like 7K2M-XQ4D-90TB.',
  closed: 'Nobody is hosting with that code any more. Ask for a new one.',
  unreachable: 'The other PC does not answer.',
  stranger: 'Something answered at that address, but it is not the match you have the code for. Ask for a new code.',
  code: 'The code is wrong. Ask for it again.',
  tries: 'Too many wrong codes from this PC. Ask your friend to close the room and open a new one.',
  full: 'Somebody else is already in that match.',
  version: (r, mine) =>
    `The two copies are different versions: yours is ${mine}, your friend's is ${r.version}. Both need the same one, so the older one has to be updated.`,
};

export class Duel {
  /* api: { wm, clearAll, setSession, progression } */
  constructor(api) {
    this.api = api;
    this.net = window.bpNet || null;
    this.phase = 'menu';
    this.note = null;
    this.win = null;
    this.names = ['', ''];
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(RULES)) || {};
    } catch {
      /* the usual rules */
    }
    const among = (l, v, usual) => (l.includes(v) ? v : usual);
    this.rules = {
      size: among(SIZES, saved.size, 2),
      minutes: among(MINUTES, saved.minutes, 15),
      head: among(HEADS, saved.head, 60),
      first: among(['random', 'me', 'friend'], saved.first, 'random'),
    };
    this.net?.on((e) => this.room?.event(e));
  }
  get playing() {
    return this.phase === 'play';
  }
  get rival() {
    return this.names[1 - this.seat] || 'your friend';
  }
  toast(text, kind, sound) {
    this.api.wm.toast(text, kind, sound);
  }

  /* ---- getting together ---- */
  who() {
    return cleanName(localStorage.getItem(NAME) || '').trim() || 'Player';
  }
  async host(address) {
    this.seat = 0;
    this.room?.close();
    const room = (this.room = new Host(this.net, {
      name: this.who(),
      on: {
        joined: (name) => {
          this.names = [room.name, cleanName(name).trim() || 'Player 2'];
          this.go('lobby');
          this.toast(`<b>${esc(this.names[1])} is here.</b> You can start the match.`, 'good');
          play('recon');
        },
        message: (m) => {
          if (this.match && !this.match.ended) this.match.receive(1, m);
          else if (m.t === 'quit') this.ended({ why: 'quit', who: 1 });
        },
        lost: () => this.lost(),
        back: () => this.back(),
        gone: () => this.away(),
      },
    }));
    this.address = address;
    const r = await room.open(address);
    if (this.room !== room) return;
    if (r.error) {
      this.room = null;
      clearInterval(room.beat);
      return this.go('menu', 'This PC could not open a room on the network. Check that the Wi-Fi is connected.');
    }
    this.code = r.code;
    this.go('hosting');
  }
  async openRoom() {
    const list = (await this.net.addresses()) || [];
    if (!list.length) return this.go('menu', 'This PC is not on a network. Connect it to the Wi-Fi first.');
    this.addresses = list;
    await this.host(list[0].address);
  }
  async join(text) {
    this.seat = 1;
    const room = (this.room = new Guest(this.net, {
      name: this.who(),
      on: {
        message: (m) => this.receive(m),
        lost: () => this.lost(),
        back: () => this.back(),
        gone: () => this.away(),
      },
    }));
    this.go('joining');
    const r = await room.join(text);
    if (this.room !== room) return;
    if (r.error) {
      room.close();
      this.room = null;
      const say = ERRORS[r.error] || ERRORS.unreachable;
      play('bad');
      return this.go('join', typeof say === 'function' ? say(r, room.version) : say, r.error === 'unreachable');
    }
    this.names = [cleanName(r.name).trim() || 'Player 1', room.name];
    play('recon');
    this.go('lobby');
  }
  /* to the lab, wherever it runs */
  send(m) {
    if (this.seat) return this.room?.send(m);
    const ok = forLab(m);
    if (ok) queueMicrotask(() => this.match?.receive(0, ok));
  }
  start() {
    const { size, minutes, head, first } = this.rules;
    localStorage.setItem(RULES, JSON.stringify(this.rules));
    this.match = new Match({
      names: this.names,
      size,
      minutes,
      head,
      ...(first !== 'random' && { first: first === 'me' ? 0 : 1 }),
      send: (seat, m) => {
        if (seat) return this.room?.send(m);
        const copy = forPlayer(structuredClone(m));
        queueMicrotask(() => this.receive(copy));
      },
    });
    this.match.start();
  }
  lost() {
    this.held = true;
    this.match?.hold(true);
    this.toast(`<b>The connection to ${esc(this.rival)} is gone.</b> Waiting for it to come back.`, 'bad');
    this.draw();
  }
  back() {
    if (!this.held) return; // it was back before anybody noticed
    this.held = false;
    this.match?.hold(false);
    this.toast(`${esc(this.rival)} is back.`, 'good');
    this.draw();
  }
  away() {
    if (this.match && !this.match.ended) this.match.end('lost', 1);
    else this.ended({ why: 'lost', who: 1 - this.seat });
  }
  leave() {
    const on = this.match && !this.match.ended;
    if (this.seat) this.room?.send({ t: 'quit' });
    else if (on) return this.match.end('quit', 0);
    else this.room?.send({ t: 'end', why: 'quit', who: 0 });
    this.ended({ why: 'quit', who: this.seat });
  }
  /* the room is over, whoever closed it */
  ended({ why, who }) {
    if (!this.room) return;
    const counted = this.phase === 'over' && this.result?.last,
      name = esc(this.names[who] || 'Your friend'),
      mine = who === this.seat;
    this.room.close();
    this.room = this.match = null;
    this.stopRound();
    const say = mine
      ? ''
      : `${this.names[who] || 'Your friend'} ${why === 'lost' ? 'did not come back' : 'left'}.${counted ? '' : ' The match does not count.'}`;
    if (!mine && !counted) this.toast(`<b>${name} ${why === 'lost' ? 'did not come back' : 'left'}.</b>`, 'warn');
    if (counted && !mine) {
      this.note = say;
      return this.draw();
    }
    this.go('menu', say);
  }

  /* ---- a match ---- */
  receive(m) {
    if (!m) return;
    if (m.t === 'room') {
      this.names = m.names;
      this.info = m;
      this.seat = m.you;
    } else if (m.t === 'round') this.round(m);
    else if (m.t === 'clock') {
      this.clock = m;
      this.tickers?.forEach((f) => f());
    } else if (m.t === 'score') this.scored(m);
    else if (m.t === 'over') this.over(m);
    else if (m.t === 'waiting') {
      this.ready = m.ready;
      this.draw();
    } else if (m.t === 'end') this.ended(m);
    else {
      if (m.t === 'saved')
        this.toast(m.ok ? 'Saved ' + esc(m.path) : `Could not save ${esc(m.path)}.`, m.ok ? 'good' : 'bad');
      this.view?.receive(m);
    }
  }
  round(m) {
    const { wm, clearAll, setSession } = this.api;
    this.now = m;
    this.score = { points: 0, outage: 0, down: [], flags: [] };
    this.clock = { left: 0, head: 0 };
    this.ready = null;
    this.held = false;
    this.stopRound();
    clearAll();
    const view = (this.view = new View(m, (x) => this.send(x)));
    const session = {
      w: view,
      kind: 'duel',
      entry: m.entry,
      level: 'expert', // no hints from the coach: it would need to know the lab
      terms: [],
      targets: [],
      flagsFound: new Set(),
      shell: (entry) => new FarShell(view, entry),
      dispose: () => view.dispose(),
    };
    setSession(session);
    this.phase = 'play';
    this.note = null;
    const attack = m.role === 'attack';
    const term = wm.open(TermApp(session, m.entry, wm), { ws: 0, tag: 'term' });
    this.open(0);
    if (attack) wm.open(MapApp(session, wm), { ws: 1, tag: 'map' });
    else {
      wm.open(AlertApp(session, wm), { ws: 1, tag: 'alerts' });
      wm.open(LogApp(session, wm), { ws: 1, tag: 'logs' });
      wm.open(MapApp(session, wm), { ws: 2, tag: 'map' });
    }
    wm.goWs(0);
    wm.setFocus(term);
    this.tray();
    tension(attack ? 0.2 : 0.3);
    this.toast(`<b>Round ${m.n + 1} of 2. ${ROLE[m.role]}.</b>`, 'warn');
  }
  tray() {
    const clock = h('b', {}),
      points = h('span', {}),
      tray = h('button', { class: 'tray live', title: 'Open the match window', onclick: () => this.open() });
    tray.append(h('span', { class: 'dot' }), h('span', {}, ROLE[this.now.role]), clock, points);
    const tick = () => {
      const head = this.now.role === 'defend' && this.clock.head;
      clock.textContent = this.held || this.clock.held ? 'on hold' : time(head || this.clock.left);
      points.textContent = `${this.score.points} points`;
      tray.classList.toggle('late', !head && this.clock.left < 60000);
    };
    this.tickers = [tick];
    tick();
    this.api.wm.setTray([tray]);
  }
  scored(m) {
    const before = this.score,
      mine = this.now?.role === 'attack';
    this.score = m;
    for (const f of m.flags)
      if (!before.flags.some((x) => x.i === f.i)) {
        const { name, points } = this.now.flags[f.i] || {};
        if (mine) this.toast(`<b>${esc(name)}</b>, ${points} points`, 'good', 'flag');
        else
          this.toast(
            f.how === 'lost'
              ? `<b>A file is gone: ${esc(name)}.</b> It counts as taken.`
              : `<b>${esc(this.rival)} took a flag.</b> ${esc(name)}`,
            'bad',
          );
      }
    if (!mine && m.down.length > before.down.length) this.toast(`<b>Outage.</b> ${esc(m.down[0])}`, 'bad');
    if (!mine) tension(Math.min(0.9, 0.3 + m.flags.length * 0.15));
    this.tickers?.forEach((f) => f());
    this.draw();
  }
  stopRound() {
    this.view?.dispose();
    this.tickers = [];
    tension(0);
    if (this.playing) this.api.wm.setTray([]);
  }
  over(m) {
    const { wm, progression } = this.api;
    this.stopRound();
    this.result = m;
    this.ready = null;
    this.phase = 'over';
    wm.setTray([]);
    this.open(0);
    if (!m.last) return play('step');
    const won = m.winner === this.seat;
    wm.scenery.settle(won);
    play(won ? 'win' : m.winner === null ? 'complete' : 'lose');
    progression.duel({ win: won });
  }

  /* ---- the window ---- */
  go(phase, note = null, trouble = false) {
    this.phase = phase;
    this.note = note;
    this.trouble = trouble;
    this.draw();
  }
  /* the one window, wherever it is */
  open(ws) {
    const { wm } = this.api,
      at = wm.wss.findIndex((l) => l.includes(this.win));
    if (at >= 0) {
      wm.goWs(at);
      wm.setFocus(this.win);
    } else {
      this.node = h('div', { class: 'duel' });
      this.win = wm.open(
        { icon: ICON.swords, title: 'Multiplayer', sub: '', node: this.node },
        { ...(ws !== undefined && { ws }), tag: 'duel' },
      );
    }
    this.draw();
  }
  draw() {
    if (!this.node) return;
    if (this.tickers) this.tickers.length = Math.min(this.tickers.length, 1);
    const top = this.node.scrollTop;
    this.node.replaceChildren(...(this.net ? this[PAGES[this.phase]]() : this.noNet()).flat().filter(Boolean));
    this.node.scrollTop = this.drawn === this.phase ? top : 0;
    this.drawn = this.phase;
  }
  noted() {
    return [this.note && h('p', { class: 'du-note', role: 'status' }, this.note), this.trouble && this.help()];
  }
  help() {
    return h('ul', { class: 'du-help' }, ...TROUBLE.map((t) => h('li', {}, t)));
  }
  noNet() {
    return [h('h3', {}, 'Multiplayer'), h('p', {}, 'This works in the desktop app only.')];
  }
  nameField() {
    const input = h('input', {
      id: 'du-name',
      maxlength: 24,
      spellcheck: 'false',
      placeholder: 'Player',
      oninput: () => localStorage.setItem(NAME, cleanName(input.value)),
    });
    input.value = cleanName(localStorage.getItem(NAME) || '');
    return h('div', { class: 'du-row' }, h('label', { for: 'du-name' }, 'Your name'), input);
  }
  menuPage() {
    return [
      h('h3', {}, 'Multiplayer'),
      ...this.noted(),
      h(
        'p',
        {},
        'Two players, two PCs, one network. One breaks in and hunts for flags, the other keeps the servers safe. Then you swap sides on a new network, and the better attacker wins.',
      ),
      h('p', {}, 'Both PCs have to be on the same Wi-Fi or router, with the same version of Breachpoint.'),
      this.nameField(),
      h(
        'div',
        { class: 'bk-btns' },
        button('Host a match', () => this.go('firewall'), true),
        button('Join with a code', () => this.go('join')),
      ),
    ];
  }
  firewallPage() {
    const open = button(
      'Open the room',
      () => {
        open.disabled = true;
        this.openRoom();
      },
      true,
    );
    return [
      h('h3', {}, 'Before you host'),
      h(
        'p',
        {},
        'Windows may ask whether Breachpoint may use the network. That is expected: your friend\u2019s copy has to be able to reach yours. Choose ',
        h('b', {}, 'Allow'),
        '. If there are boxes to tick, tick ',
        h('b', {}, 'Private networks'),
        '. Windows may want an administrator password for it.',
      ),
      h(
        'p',
        {},
        'Breachpoint listens only while your room is open, and only somebody with your code gets in. Your friend can act on the simulated servers and on nothing else on this PC.',
      ),
      h(
        'div',
        { class: 'bk-btns' },
        open,
        button('Back', () => this.go('menu')),
      ),
    ];
  }
  hostPage() {
    const field = h('input', { class: 'du-code', readonly: true, 'aria-label': 'Your code' });
    field.value = this.code;
    const copy = button('Copy', () => {
      field.select();
      document.execCommand('copy');
      copy.textContent = 'Copied';
    });
    const more = this.addresses.length > 1;
    const pick = h(
      'select',
      { id: 'du-net', onchange: () => this.host(pick.value) },
      ...this.addresses.map((a) => h('option', { value: a.address }, `${a.name} (${a.address})`)),
    );
    pick.value = this.address;
    return [
      h('h3', {}, 'Your room is open'),
      h('p', {}, 'Give this code to your friend. They open Multiplayer, choose Join with a code, and type it in.'),
      h('div', { class: 'du-row' }, field, copy),
      h(
        'p',
        { class: 'du-wait' },
        h('span', { class: 'dot' }),
        'Waiting for your friend. You can play something else until then.',
      ),
      more && h('div', { class: 'du-row' }, h('label', { for: 'du-net' }, 'Network'), pick),
      more &&
        h(
          'p',
          { class: 'tiny muted' },
          'Pick the one your friend is on, usually the Wi-Fi. Another network means a new code.',
        ),
      h('details', {}, h('summary', {}, 'Your friend cannot connect?'), this.help()),
      h(
        'div',
        { class: 'bk-btns' },
        button('Close the room', () => this.leave()),
      ),
    ];
  }
  joiningPage() {
    return [
      h('h3', {}, 'Connecting'),
      h('p', { class: 'du-wait' }, h('span', { class: 'dot' }), 'Looking for the other PC.'),
      h(
        'div',
        { class: 'bk-btns' },
        button('Cancel', () => {
          this.room?.close();
          this.room = null;
          this.go('join');
        }),
      ),
    ];
  }
  lobbyPage() {
    const r = this.rules,
      head = [h('h3', {}, `${this.names[0]} against ${this.names[1]}`), ...this.noted()],
      out = sure('Leave', 'Really leave?', () => this.leave());
    if (this.held) head.push(this.holding());
    if (this.seat)
      return [
        ...head,
        h(
          'p',
          { class: 'du-wait' },
          h('span', { class: 'dot' }),
          `You are in. ${this.names[0]} picks the rules and starts the match.`,
        ),
        h('div', { class: 'bk-btns' }, out),
      ];
    const choice = (id, label, list) => {
      const s = h(
        'select',
        {
          id: 'du-' + id,
          onchange: () => (r[id] = typeof list[0][0] === 'number' ? +s.value : s.value),
        },
        ...list.map(([v, t]) => h('option', { value: v }, t)),
      );
      s.value = r[id];
      return h('div', { class: 'du-row' }, h('label', { for: 'du-' + id }, label), s);
    };
    const go = button('Start the match', () => this.start(), true);
    go.disabled = !!this.held;
    return [
      ...head,
      choice(
        'size',
        'Servers',
        SIZES.map((n) => [n, `${n}`]),
      ),
      choice(
        'minutes',
        'Time per round',
        MINUTES.map((n) => [n, `${n} minutes`]),
      ),
      choice(
        'head',
        'Head start for the attacker',
        HEADS.map((n) => [n, n ? `${n / 60} minute${n > 60 ? 's' : ''}` : 'none']),
      ),
      choice('first', 'Who attacks first', [
        ['random', 'random'],
        ['me', this.names[0]],
        ['friend', this.names[1]],
      ]),
      h('p', { class: 'tiny muted' }, 'You both attack once, on two different networks that take about the same work.'),
      h('div', { class: 'bk-btns' }, go, out),
    ];
  }
  holding() {
    return h(
      'p',
      { class: 'du-note', role: 'status' },
      `No connection to ${this.rival}. The match stands still and goes on when it is back. After 90 seconds it ends.`,
    );
  }
  roundPage() {
    const { now, score } = this,
      attack = now.role === 'attack',
      clock = h('b', { class: 'du-clock' }),
      head = h('p', { class: 'du-head' });
    const tick = () => {
      clock.textContent = time(this.clock.left);
      head.textContent = !this.clock.head
        ? ''
        : attack
          ? `Head start: ${this.rival} can only watch for another ${time(this.clock.head)}.`
          : `Your shift starts in ${time(this.clock.head)}. Until then, look around: map, logs and alerts.`;
    };
    this.tickers.push(tick);
    tick();
    const flags = now.flags.map((f, i) => {
      const got = score.flags.find((x) => x.i === i);
      return h(
        'div',
        { class: 'row du-flag' + (got ? (attack ? ' got' : ' gone') : '') },
        h('span', { class: 'ic', html: ICON.flag }),
        h('span', { class: 'fl' }, f.name),
        h(
          'span',
          { class: 'st' },
          got ? `${got.how === 'lost' ? 'deleted' : attack ? 'captured' : 'taken'}, ${f.points}` : `${f.points} points`,
        ),
      );
    });
    return [
      h('div', { class: 'du-top' }, h('h3', {}, `Round ${now.n + 1} of 2: ${ROLE[now.role].toLowerCase()}`), clock),
      this.held && this.holding(),
      head,
      attack
        ? h(
            'p',
            {},
            'Break into the servers and hand in what you find with ',
            code('submit FLAG{...}'),
            '. Start with ',
            code(`nmap -sn ${now.range}`),
            '.',
          )
        : h(
            'p',
            {},
            `Find the weak spots before ${this.rival} does, close them, and throw them out when they get in. Everything has to keep working for customers and staff.`,
          ),
      h(
        'p',
        { class: 'du-sum' },
        h('b', {}, `${score.points}`),
        attack ? ' points for you' : ` points for ${this.rival}`,
      ),
      ...flags,
      score.outage > 0 || score.down.length
        ? h(
            'div',
            { class: 'du-down' },
            h('b', {}, `Outages: ${score.outage} of at most ${POINTS.outageMax} points`),
            ...(attack ? [] : score.down.map((d) => h('div', {}, d))),
          )
        : null,
      ...(attack ? this.attackHelp() : this.defendHelp()),
      h(
        'div',
        { class: 'bk-btns' },
        attack && sure('Give up this round', 'End the round now?', () => this.send({ t: 'giveup' })),
        sure('Leave the match', 'Leave? It will not count.', () => this.leave()),
      ),
    ];
  }
  attackHelp() {
    return [
      h('h4', {}, 'Good to know'),
      h(
        'ul',
        {},
        h('li', {}, 'Blocked? ', code('newip'), ' gives you another address, three times per round.'),
        h(
          'li',
          {},
          `The defender sees failed logins, scans and new root shells. Every outage brings you ${POINTS.outage} points every few seconds, up to ${POINTS.outageMax}.`,
        ),
      ),
    ];
  }
  defendHelp() {
    const [web] = this.now.servers;
    return [
      h('h4', {}, 'Your servers'),
      ...this.now.servers.map((s) =>
        h('div', { class: 'du-srv' }, h('b', {}, s.host), h('span', {}, s.ip), h('span', {}, `used by ${s.user}`)),
      ),
      h('h4', {}, 'Getting in'),
      h(
        'ul',
        {},
        h('li', {}, code(`ssh ops@${web.host}`), ' logs you in, and ', code('sudo'), ' makes you root.'),
        h(
          'li',
          {},
          'Locked out by your own firewall or by the attacker? ',
          code(`console ${web.host}`),
          ' always works.',
        ),
      ),
      h('h4', {}, 'Where weak spots hide'),
      h(
        'ul',
        {},
        h('li', {}, code('sudo cat /etc/sudoers'), ': rules that let a normal user run a program as root.'),
        h(
          'li',
          {},
          code('sudo find / -perm -4000'),
          ': programs that run as root for everybody. ',
          code('sudo chmod u-s FILE'),
          ' ends that.',
        ),
        h(
          'li',
          {},
          code('sudo ls -laR /home /var/backups /opt'),
          ': keys, notes and old copies with passwords in them.',
        ),
        h(
          'li',
          {},
          code(`sudo passwd ${web.user}`),
          ': a new password makes every leaked one worthless. Login keys are in ',
          code('.ssh/authorized_keys'),
          '.',
        ),
      ),
      h('h4', {}, 'When they are in'),
      h(
        'ul',
        {},
        h('li', {}, code('ps aux'), ' shows their session and ', code('sudo kill PID'), ' ends it.'),
        h(
          'li',
          {},
          code('sudo ufw deny from ADDRESS'),
          ' keeps an address out, until they change it. Once per server it also needs ',
          code('sudo ufw default allow; sudo ufw enable'),
          '. Without the first part, the firewall shuts out the customers too.',
        ),
        h(
          'li',
          {},
          'A stopped service, a locked account or a deleted file counts against you. A flag that is gone counts as taken.',
        ),
      ),
    ];
  }
  side(s) {
    const name = this.names[s.attacker];
    return h(
      'div',
      { class: 'du-side' },
      h('div', { class: 'du-who' }, `${name} attacked`),
      h('div', { class: 'du-big' }, String(s.points)),
      h(
        'div',
        { class: 'tiny muted' },
        `${s.flags.filter((f) => f.how).length} of ${s.flags.length} flags${s.outage ? `, ${s.outage} points from outages` : ''}`,
      ),
      ...s.flags.map((f) =>
        h(
          'div',
          { class: 'du-line' + (f.how ? ' on' : '') },
          h('span', {}, f.name),
          h('span', {}, f.how ? `${f.how === 'lost' ? 'deleted' : 'taken'} at ${time(f.at)}` : 'safe'),
        ),
      ),
    );
  }
  resultPage() {
    const m = this.result,
      s = m.sides.at(-1),
      name = s.attacker === this.seat ? 'You' : this.names[s.attacker];
    const why = {
      time: 'Time is up.',
      flags: 'Every flag is gone.',
      giveup: `${name} ended the round early.`,
    }[m.why];
    const title = !m.last
      ? 'Round 1 is over'
      : m.winner === null
        ? 'A draw'
        : m.winner === this.seat
          ? 'You win'
          : `${this.names[m.winner]} wins`;
    const ready = button(
      'Ready for round 2',
      () => {
        ready.disabled = true;
        this.send({ t: 'ready' });
      },
      true,
    );
    const mine = this.ready?.[this.seat],
      theirs = this.ready?.[1 - this.seat];
    ready.disabled = !!mine;
    return [
      h('h3', { class: m.last ? 'du-title' : '' }, title),
      this.held && this.holding(),
      h('p', {}, why, !m.last ? ' Next, you swap sides on a new network.' : ''),
      ...this.noted(),
      h('div', { class: 'du-sides' }, ...m.sides.map((x) => this.side(x))),
      !m.last &&
        h('p', { class: 'du-wait' }, mine ? `Waiting for ${this.rival}.` : theirs ? `${this.rival} is ready.` : ''),
      h(
        'div',
        { class: 'bk-btns' },
        !m.last && ready,
        m.last && this.room && !this.seat && button('Play again', () => this.go('lobby'), true),
        m.last && !this.room && button('Back to Multiplayer', () => this.go('menu'), true),
        this.room &&
          (m.last
            ? button('Leave', () => this.leave())
            : sure('Leave the match', 'Leave? It will not count.', () => this.leave())),
      ),
      m.last &&
        this.room &&
        !!this.seat &&
        h('p', { class: 'tiny muted' }, `${this.names[0]} can start another match.`),
      ...m.sides.map((x, i) =>
        h(
          'details',
          { open: i === m.sides.length - 1 },
          h('summary', {}, `How round ${i + 1} could be broken into`),
          ...x.spots.map((p) => h('div', { class: 'du-spot' }, h('b', {}, p.title), h('div', { html: md(p.say) }))),
        ),
      ),
    ];
  }
  joinPage() {
    const field = h('input', {
      id: 'du-code',
      class: 'du-code',
      placeholder: '7K2M-XQ4D-90TB',
      maxlength: 20,
      spellcheck: 'false',
      autocomplete: 'off',
      onkeydown: (e) => e.key === 'Enter' && go(),
    });
    field.value = this.typed || '';
    const go = () => {
      this.typed = field.value;
      this.join(field.value);
    };
    requestAnimationFrame(() => field.isConnected && field.focus());
    return [
      h('h3', {}, 'Join a match'),
      ...this.noted(),
      h(
        'p',
        {},
        'Your friend hosts and reads you a code. You need the same Wi-Fi and the same version of Breachpoint.',
      ),
      this.nameField(),
      h('div', { class: 'du-row' }, h('label', { for: 'du-code' }, 'Code'), field),
      h(
        'div',
        { class: 'bk-btns' },
        button('Join', go, true),
        button('Back', () => this.go('menu')),
      ),
    ];
  }
}
