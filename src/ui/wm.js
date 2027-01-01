import { stepText } from './textsize.js';
import { h, el, fmtClock } from './dom.js';
import { ICON } from './icons.js';
import { ICON_span } from './apps.js';
import { play } from './sound.js';
import { ThemePicker, sceneFor, onTheme } from './theme.js';
import { calm, flow, leave, move, EASE, T } from './motion.js';

/* A small i3/sway-style tiling window manager across 5 workspaces. */
export class WM {
  constructor(root) {
    this.root = root;
    this.wss = Array.from({ length: 5 }, () => []);
    this.cur = 0;
    this.focus = null;
    this.launcherItems = [];
    this.barBtns = [];
    this.gate = null; // set by the guided tour: (action) => may the player do this right now?
    this.bar = h('div', { id: 'bar' });
    this.desk = h('div', { id: 'desk' });
    this.tiles = h('div', { id: 'tiles' });
    this.ghosts = h('div', { id: 'ghosts', 'aria-hidden': 'true', inert: true });
    /* every workspace keeps its own page, so going back to one costs nothing and loses nothing */
    this.pages = this.wss.map(() => h('div', { class: 'page' }));
    this.tiles.append(...this.pages);
    this.slabs = new Map();
    this.was = null;
    this.launch = h('div', { id: 'launch' });
    this.toasts = h('div', { id: 'toasts' });
    this.wall = h('div', { id: 'wall' });
    this.desk.append(this.wall, this.tiles, this.toasts, this.launch, this.ghosts); // the ghosts come last, so a search of the page finds the real window first
    this.buildWall();
    root.append(this.bar, this.desk);
    this.title = h('div', { class: 'title' });
    this.clock = h('div', { class: 'clock' }, fmtClock());
    this.trayEls = h('div', { class: 'right' });
    this.wsPill = h('i', { class: 'pill-on' });
    this.wsBtns = h('div', { class: 'ws' }, this.wsPill);
    this.wsList = this.wss.map((_, i) => ({
      btn: h(
        'button',
        {
          onclick: () => {
            if (this.may('ws')) this.goWs(i);
          },
        },
        h('span', { class: 'n' }, String(i + 1)),
        h('span', {}),
      ),
    }));
    this.bar.append(
      h(
        'button',
        {
          class: 'logo',
          title: 'Open the launcher (Ctrl+Space)',
          onclick: () => {
            if (this.may('launcher')) this.showLauncher();
          },
        },
        h('img', { class: 'brandimg', src: 'brand.webp', alt: '' }),
        'Breachpoint',
      ),
      this.wsBtns,
      this.title,
      this.trayEls,
    );
    this.themes = new ThemePicker(() => this.focus?.app.focus?.());
    this.desk.append(this.themes.root);
    this.setTray([]);
    this.renderWs();
    setInterval(() => (this.clock.textContent = fmtClock()), 15000);
    this.buildLauncher();
    window.addEventListener('keydown', (e) => this.key(e), true);
    window.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        /* a touchpad sends many small turns, so they add up to one step */
        this.turned = (this.turned || 0) + e.deltaY;
        if (Math.abs(this.turned) < 60) return;
        if (this.may('text')) stepText(this.turned < 0 ? 1 : -1);
        this.turned = 0;
      },
      { passive: false },
    );
    this.launch.addEventListener('mousedown', (e) => {
      if (e.target === this.launch) this.hideLauncher();
    });
  }
  buildWall() {
    const tools =
      'nmap masscan rustscan hydra medusa john hashcat sqlmap gobuster ffuf dirb feroxbuster wfuzz nikto wpscan nuclei amass subfinder theharvester recon-ng maltego netcat socat tcpdump wireshark tshark ettercap bettercap responder mitm6 impacket crackmapexec evil-winrm mimikatz bloodhound kerbrute enum4linux smbclient smbmap ldapsearch snmpwalk dnsrecon dnsenum fierce whatweb httpx katana hakrawler arjun dalfox xsstrike commix tplmap jwt-tool hashid hash-identifier cewl crunch cupp aircrack-ng reaver wifite kismet bully hcxdumptool macchanger proxychains tor sshuttle chisel ligolo frp msfconsole msfvenom searchsploit exploitdb empire covenant sliver havoc villain pwncat radare2 ghidra gdb pwndbg ltrace strace binwalk volatility autopsy foremost steghide exiftool openvas nessus nexpose lynis chkrootkit rkhunter clamav yara snort suricata zeek fail2ban ufw iptables nftables wireguard hping3 scapy mitmproxy burpsuite zaproxy sqlninja beef setoolkit gophish king-phisher'.split(
        ' ',
      );
    const rows = [];
    for (let i = 0; i < 90; i++) {
      let line = '',
        n = 0;
      while (line.length < 260 && n < 18) {
        line += tools[(i * 7 + n * 13) % tools.length] + '  ' + (520 + ((i * 29 + n * 101) % 480)) + ')  ';
        n++;
      }
      rows.push(line);
    }
    const scene = h('div', { class: 'scene' });
    onTheme((id) => {
      scene.innerHTML = sceneFor(id);
    });
    this.wall.append(
      scene,
      h('div', { class: 'moon' }),
      h('div', { class: 'names', text: rows.join('\n') }),
      h('img', { class: 'emblem', src: 'brand.webp', alt: '' }),
    );
  }
  renderWs() {
    let before = null;
    this.wsList.forEach(({ btn }, i) => {
      const ws = this.wss[i],
        tag = ws[0]?.tag || (i === 0 ? 'main' : 'ws');
      if (btn.lastChild.textContent !== tag) btn.lastChild.textContent = tag;
      btn.className = i === this.cur ? 'active' : '';
      if (ws.length || i === this.cur || !i) {
        if ((before ? before.nextSibling : this.wsBtns.firstChild) !== btn) {
          before ? before.after(btn) : this.wsBtns.prepend(btn);
          move(btn, [{ opacity: 0 }, { opacity: 1 }], { key: 'in' });
        }
        before = btn;
      } else btn.remove();
    });
    this.desk.style.setProperty('--ws', this.cur);
    if (!this.pillDue) {
      this.pillDue = true;
      requestAnimationFrame(() => this.placePill());
    }
  }
  /* the mark under the current workspace glides to the next one */
  placePill() {
    this.pillDue = false;
    const b = this.wsList[this.cur].btn;
    this.wsPill.style.width = b.offsetWidth + 'px';
    this.wsPill.style.transform = `translateX(${b.offsetLeft}px)`;
  }
  may(action) {
    return !this.gate || this.gate(action);
  }
  goWs(i) {
    if (i === this.cur) return;
    play('move');
    this.watch();
    const ws = this.wss[i];
    if (this.focus) this.wss[this.cur].last = this.focus;
    this.cur = i;
    this.layout();
    this.setFocus(ws.includes(ws.last) ? ws.last : ws[0] || null); // back to the window you left
  }
  open(app, { ws = this.cur, tag } = {}) {
    const win = { app, id: Math.random().toString(36).slice(2), tag };
    this.watch();
    win.el = this.render(win);
    if (ws === this.cur) play('open');
    this.wss[ws].push(win);
    this.layout();
    if (ws === this.cur) this.setFocus(win);
    if (app.bindWin) app.bindWin(win);
    return win;
  }
  /* Call before anything changes: it remembers where the windows are, so animate() can move them from there. */
  watch(fresh = false) {
    if (this.was) {
      this.was.fresh ||= fresh;
      return;
    }
    this.was = { cur: this.cur, at: new Map(), fresh };
    queueMicrotask(() => {
      const w = this.was;
      this.was = null;
      this.animate(w);
    });
    if (calm() || document.hidden) return;
    for (const win of this.wss[this.cur]) if (win.el?.isConnected) this.was.at.set(win, win.el.getBoundingClientRect());
  }
  animate({ cur, at, fresh }) {
    if (calm() || document.hidden || document.querySelector('#boot:not(.out)')) return;
    const page = this.pages[this.cur],
      now = this.wss[this.cur],
      all = this.wss.flat(),
      desk = this.desk.getBoundingClientRect();
    /* gone for good: it sinks away where it stood */
    for (const [win, r] of at) if (!all.includes(win)) this.sink(win, r, desk);
    if (cur !== this.cur && !fresh) return this.slide(cur);
    if (page.dataset.empty) {
      move(page.firstChild, [{ opacity: 0 }, { opacity: 1 }], { ms: 320, delay: 60 });
      return;
    }
    const boxes = now.map((win) => win.el.getBoundingClientRect());
    let late = 0;
    now.forEach((win, i) => {
      const b = boxes[i],
        a = at.get(win);
      if (!a) {
        move(
          win.el,
          [
            { transform: 'translateY(9px) scale(.965)', opacity: 0 },
            { transform: 'none', opacity: 1 },
          ],
          { delay: 35 * late++, key: 'win' },
        );
        return;
      }
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 2)
        return;
      this.stretch(win, a, b, desk);
    });
  }
  /* A window that changes size keeps its text at the right size: the content is uncovered or covered,
     and a plain panel behind it draws the moving edge. */
  stretch(win, a, b, desk) {
    const o = { ms: T.move, ease: EASE.move },
      box = (r) => ({
        left: r.x - desk.x + 'px',
        top: r.y - desk.y + 'px',
        width: r.width + 'px',
        height: r.height + 'px',
      });
    const dw = Math.max(0, b.width - a.width),
      dh = Math.max(0, b.height - a.height);
    move(
      win.el,
      [
        {
          transform: `translate(${a.x - b.x}px,${a.y - b.y}px)`,
          clipPath: `inset(-40px ${dw ? dw + 1 : -40}px ${dh ? dh + 1 : -40}px -40px)`,
        },
        { transform: 'none', clipPath: `inset(-40px ${dw ? 0 : -40}px ${dh ? 0 : -40}px -40px)` },
      ],
      { ...o, key: 'win' },
    );
    this.slabs.get(win)?.remove();
    const slab = h('div', { class: 'slab' + (win === this.focus ? ' focus' : '') });
    this.slabs.set(win, slab);
    this.ghosts.append(slab);
    const done = () => {
        slab.remove();
        if (this.slabs.get(win) === slab) this.slabs.delete(win);
      },
      run = move(slab, [box(a), box(b)], { ...o, hold: true });
    if (run) run.finished.then(done, done);
    else done();
  }
  sink(win, r, desk) {
    const n = win.el,
      spots = win.spots || [];
    Object.assign(n.style, {
      position: 'absolute',
      left: r.x - desk.x + 'px',
      top: r.y - desk.y + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
    });
    this.ghosts.append(n);
    spots.forEach(([x, y]) => (x.scrollTop = y));
    leave(
      n,
      [
        { transform: 'none', opacity: 1 },
        { transform: 'scale(.97)', opacity: 0 },
      ],
      () => n.remove(),
      { key: 'win' },
    );
  }
  /* the old workspace makes room to one side while the new one comes in from the other */
  slide(from) {
    const out = this.pages[from],
      into = this.pages[this.cur],
      d = this.cur > from ? 1 : -1;
    this.pages.forEach((p) => {
      if (p !== out) p.classList.remove('going');
    });
    out.classList.add('going');
    leave(
      out,
      [
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${-44 * d}px)`, opacity: 0 },
      ],
      () => out.classList.remove('going'),
      { ms: 110, key: 'page', hold: false },
    );
    move(
      into,
      [
        { transform: `translateX(${64 * d}px)`, opacity: 0 },
        { opacity: 1, offset: 0.6 },
        { transform: 'none', opacity: 1 },
      ],
      { ms: T.move, ease: EASE.move, key: 'page' },
    );
  }
  render(win) {
    const a = win.app;
    const titlebar = h(
      'div',
      { class: 'wt' },
      h('span', { class: 'ic', html: a.icon }),
      h('span', { class: 'nm' }, a.title),
      a.sub && h('span', { class: 'sub' }, a.sub),
      h(
        'div',
        { class: 'btns' },
        h(
          'button',
          {
            title: 'Move to next workspace',
            onclick: (e) => {
              e.stopPropagation();
              if (this.may('move')) this.moveWs(win);
            },
          },
          ICON_span(ICON.grid),
        ),
        h(
          'button',
          {
            class: 'x',
            title: 'Close',
            onclick: (e) => {
              e.stopPropagation();
              if (this.may('close')) this.close(win);
            },
          },
          ICON_span(ICON.x),
        ),
      ),
    );
    const body = h('div', { class: 'wb' }, a.node);
    const w = h('div', { class: 'win', onmousedown: () => this.setFocus(win) }, titlebar, body);
    win._sub = a.sub ? titlebar.querySelector('.sub') : null;
    return w;
  }
  layout() {
    this.pages.forEach((page, i) => {
      page.classList.toggle('on', i === this.cur);
      page.inert = i !== this.cur;
      this.arrange(page, this.wss[i], i === this.cur);
    });
    if (!this.wss[this.cur].length) this.title.textContent = '';
    this.renderWs();
  }
  arrange(page, ws, on) {
    /* only touch windows that come or go: taking one off the page loses its scroll position */
    const keep = new Set(ws.map((w) => w.el)),
      empty = page.dataset.empty;
    for (const n of [...page.children])
      if (!keep.has(n) && !(empty && !ws.length)) {
        const win = n._win;
        if (win)
          win.spots = [...n.querySelectorAll('.wb,.wb div,.wb ul,.wb pre,.wb textarea')]
            .filter((x) => x.scrollTop)
            .map((x) => [x, x.scrollTop]);
        n.remove();
      }
    if (!ws.length) {
      page.style.gridTemplate = '';
      if (!on) {
        page.replaceChildren();
        delete page.dataset.empty;
      } else if (!page.firstChild) {
        page.dataset.empty = '1';
        page.append(this.emptyHint());
      }
      return;
    }
    delete page.dataset.empty;
    const n = ws.length;
    let cols = n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    ws.forEach((win) => {
      if (win._sub && win.app.sub !== undefined && win._sub.textContent !== win.app.sub)
        win._sub.textContent = win.app.sub;
    });
    const came = ws.filter((win, i) => {
      if (page.children[i] === win.el) return false;
      const isNew = win.el.parentNode !== page;
      page.insertBefore(win.el, page.children[i] || null);
      win.el._win = win;
      if (isNew) {
        win.spots?.forEach(([x, y]) => (x.scrollTop = y));
        win.spots = null;
      }
      return isNew;
    });
    // let a single terminal + lesson feel natural: lesson narrower
    const guide = (x) => x.app.title === 'Lesson' || x.app.aside,
      wide = n === 2 && ws.some(guide) && (guide(ws[0]) ? '0.82fr 1.18fr' : '1.18fr 0.82fr');
    page.style.gridTemplateColumns = wide || `repeat(${cols},1fr)`;
    page.style.gridTemplateRows = `repeat(${rows},1fr)`;
    // a glossary opened next to a mission goes under the terminal; the lesson keeps its full height
    const side = n === 3 && guide(ws[0]) && ws.some((x) => x.app.glossary);
    const hole = side ? 0 : cols * rows - n; // the last window fills the row, so no space is wasted
    ws.forEach((win, i) => {
      win.el.style.gridRow = side && !i ? 'span 2' : '';
      win.el.style.gridColumn = hole && i === n - 1 ? `span ${hole + 1}` : '';
    });
    if (on && (came.length || page !== this.shownPage))
      ws.forEach((win) => {
        if (came.includes(win) || page !== this.shownPage) win.app.shown?.();
      });
    if (on) this.shownPage = page;
  }
  emptyHint() {
    return h(
      'div',
      { class: 'empty' },
      h('img', { class: 'brandimg lg', src: 'brand.webp', alt: '' }),
      h('div', {}, 'Empty workspace'),
      h(
        'div',
        { class: 'tiny muted' },
        'Press ',
        h('kbd', {}, 'Ctrl'),
        ' + ',
        h('kbd', {}, 'Space'),
        ' or ',
        h('kbd', {}, 'Alt'),
        ' + ',
        h('kbd', {}, 'D'),
        ' to open an app',
      ),
    );
  }
  setFocus(win) {
    this.focus = win;
    this.title.textContent = win ? `${win.app.title}${win.app.sub ? ' — ' + win.app.sub : ''}` : '';
    for (const w of this.wss[this.cur]) w.el.classList.toggle('focus', w === win);
    win?.app.focus?.();
  }
  close(win) {
    if (win.app.mayClose && !win.app.mayClose()) return;
    play('close');
    this.watch();
    const ws = this.wss[this.cur];
    const i = ws.indexOf(win);
    if (i < 0) {
      for (const s of this.wss) {
        const j = s.indexOf(win);
        if (j >= 0) {
          s.splice(j, 1);
          win.app.dispose?.();
        }
      }
      this.renderWs();
      return;
    }
    ws.splice(i, 1);
    win.app.dispose?.();
    this.layout();
    if (this.focus === win) this.setFocus(ws[Math.min(i, ws.length - 1)] || null);
  }
  closeApp(app) {
    for (const s of this.wss) {
      const w = s.find((x) => x.app === app);
      if (w) return this.close(w);
    }
  }
  moveWs(win) {
    this.watch();
    const from = this.wss.findIndex((s) => s.includes(win)),
      to = (this.cur + 1) % 5,
      r = win.el.getBoundingClientRect();
    this.wss[from].splice(this.wss[from].indexOf(win), 1);
    this.wss[to].push(win);
    this.layout();
    this.setFocus(this.wss[this.cur][0] || null);
    this.toast(`Moved to workspace ${to + 1}`);
    /* it flies to the button of its new workspace */
    if (calm()) return;
    const g = h('div', { class: 'fly' }, win.el.firstChild.cloneNode(true)),
      b = this.wsList[to].btn.getBoundingClientRect();
    Object.assign(g.style, { left: r.x + 'px', top: r.y + 'px', width: r.width + 'px', height: r.height + 'px' });
    this.root.append(g);
    leave(
      g,
      [
        { transform: 'none', opacity: 1 },
        { opacity: 0.9, offset: 0.7 },
        {
          transform: `translate(${b.x - r.x}px,${b.y - r.y}px) scale(${b.width / r.width},${b.height / r.height})`,
          opacity: 0,
        },
      ],
      () => g.remove(),
      { ms: 300, ease: 'cubic-bezier(.45,0,.2,1)' },
    );
  }
  cycle(dir = 1) {
    const ws = this.wss[this.cur];
    if (ws.length < 2) return;
    const i = ws.indexOf(this.focus);
    this.setFocus(ws[(i + dir + ws.length) % ws.length]);
  }
  /* launcher */
  addLaunch(item) {
    this.launcherItems.push(item);
  }
  buildLauncher() {
    this.lInput = h('input', { placeholder: 'Type to run — terminal, lesson, logs, map…', spellcheck: 'false' });
    this.lOpts = h('div', { class: 'opts' });
    this.launch.append(h('div', { class: 'box' }, this.lInput, this.lOpts));
    this.lSel = 0;
    this.lInput.addEventListener('input', () => this.renderLauncher());
    this.lInput.addEventListener('keydown', (e) => {
      const vis = this._lvis || [];
      if (e.key === 'Escape') this.hideLauncher();
      else if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.lSel = Math.min(this.lSel + 1, vis.length - 1);
        this.pickOpt();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.lSel = Math.max(this.lSel - 1, 0);
        this.pickOpt();
      } else if (e.key === 'Enter') {
        const it = vis[this.lSel];
        if (it) this.runItem(it);
      }
    });
  }
  showLauncher() {
    play('open');
    this.themes.hide();
    this.launch.classList.add('show');
    this.lInput.value = '';
    this.lSel = 0;
    this.renderLauncher();
    this.lInput.focus();
  }
  runItem(it) {
    if (!this.may('run:' + it.name)) return;
    this.hideLauncher();
    it.run(this);
  }
  hideLauncher() {
    this.launch.classList.remove('show');
    this.focus?.app.focus?.();
  }
  /* moves the highlight without rebuilding the list, so a mouse resting on it does not steal it back */
  pickOpt(scroll = true) {
    [...this.lOpts.children].forEach((o, i) => {
      o.classList.toggle('sel', i === this.lSel);
      if (scroll && i === this.lSel) o.scrollIntoView({ block: 'nearest' });
    });
  }
  renderLauncher() {
    const q = this.lInput.value.toLowerCase();
    const vis = this.launcherItems.filter(
      (it) => !it.hide?.() && (it.name.toLowerCase().includes(q) || (it.desc || '').toLowerCase().includes(q)),
    );
    this._lvis = vis;
    this.lSel = 0;
    this.lOpts.innerHTML = '';
    vis.forEach((it, i) =>
      this.lOpts.append(
        h(
          'div',
          {
            class: 'opt' + (i === this.lSel ? ' sel' : ''),
            onmousemove: () => {
              if (this.lSel !== i) {
                this.lSel = i;
                this.pickOpt(false);
              }
            },
            onclick: () => this.runItem(it),
          },
          h('span', { class: 'ic', html: it.icon }),
          h('span', { class: 'nm' }, it.name),
          h('span', { class: 'ds' }, it.desc || ''),
        ),
      ),
    );
  }
  toast(text, kind = '', snd) {
    play(snd || { good: 'step', bad: 'bad', warn: 'warn' }[kind] || 'note');
    this.push(h('div', { class: 'toast ' + kind, html: text }), kind === 'bad' || kind === 'warn' ? 5200 : 3200);
  }
  /* any message at the bottom right: it slides in, the others make room, and it goes by itself */
  push(t, life) {
    flow(this.toasts, () => {
      this.toasts.append(t);
      while (this.toasts.childElementCount > 4) this.toasts.firstChild.remove();
    });
    move(
      t,
      [
        { transform: 'translateX(28px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { ms: T.move, key: 'in' },
    );
    setTimeout(
      () =>
        leave(
          t,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateX(20px)', opacity: 0 },
          ],
          () => {
            if (t.isConnected) flow(this.toasts, () => t.remove());
          },
        ),
      life,
    );
  }
  setTray(els) {
    this.trayEls.innerHTML = '';
    els.forEach((e) => this.trayEls.append(e));
    this.trayEls.append(...this.barBtns, this.themes.btn, this.clock);
  }
  /* a permanent button at the right end of the bar, left of Theme */
  addBarButton(btn) {
    btn.classList.add('barbtn');
    this.barBtns.push(btn);
    this.themes.btn.before(btn);
  }
  /* Windows keeps the Super key and Alt+Tab for itself, so every shortcut also works with Alt or Ctrl.
     Letters go by their place on the keyboard: they work in any language. AltGr (Ctrl+Alt) types characters. */
  key(e) {
    if (document.querySelector('.kbrief:not(.out), .story:not(.bye), .bintro:not(.out), .bend:not(.out), .bpause'))
      return; // a scene has the keyboard
    const alt = e.altKey && !e.ctrlKey && !e.getModifierState?.('AltGraph'),
      mod = (alt && !e.shiftKey) || (e.metaKey && !e.ctrlKey),
      latin = /^[a-z]$/i.test(e.key);
    const is = (c) => (latin ? e.key.toLowerCase() === c : e.code === 'Key' + c.toUpperCase()),
      n = /^(?:Digit|Numpad)([1-5])$/.exec(e.code)?.[1];
    const run = (action, fn, again) => {
      e.preventDefault();
      e.stopPropagation();
      if ((!e.repeat || again) && this.may(action)) fn();
    };
    if ((e.ctrlKey && !e.altKey && e.code === 'Space') || (mod && is('d')))
      return run('launcher', () =>
        this.launch.classList.contains('show') ? this.hideLauncher() : this.showLauncher(),
      );
    if ((e.ctrlKey || alt) && e.key === 'Tab') return run('cycle', () => this.cycle(e.shiftKey ? -1 : 1), true);
    if (mod && n)
      return run('ws', () => {
        this.hideLauncher();
        this.goWs(+n - 1);
      });
    if (mod && e.key === 'Enter')
      return run('term', () => {
        this.hideLauncher();
        this.launcherItems.find((i) => i.name === 'Terminal')?.run(this);
      });
    const size = { '+': 1, '=': 1, '-': -1, 0: 0 }[e.key];
    if (e.ctrlKey && !e.altKey && size !== undefined) return run('text', () => stepText(size), true);
    if (mod && is('w'))
      return run('close', () => {
        if (this.launch.classList.contains('show')) this.hideLauncher();
        else if (this.focus) this.close(this.focus);
      });
  }
}
