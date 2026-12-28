import { h, el, fmtClock } from './dom.js';
import { ICON } from './icons.js';
import { ICON_span } from './apps.js';
import { play } from './sound.js';
import { ThemePicker, sceneFor, onTheme } from './theme.js';

/* A small i3/sway-style tiling window manager across 5 workspaces. */
export class WM {
  constructor(root) {
    this.root = root; this.wss = Array.from({ length: 5 }, () => []); this.cur = 0; this.focus = null; this.launcherItems = []; this.barBtns = [];
    this.gate = null; // set by the guided tour: (action) => may the player do this right now?
    this.bar = h('div', { id: 'bar' }); this.desk = h('div', { id: 'desk' }); this.tiles = h('div', { id: 'tiles' });
    this.launch = h('div', { id: 'launch' }); this.toasts = h('div', { id: 'toasts' });
    this.wall = h('div', { id: 'wall' });
    this.desk.append(this.wall, this.tiles, this.toasts, this.launch);
    this.buildWall();
    root.append(this.bar, this.desk);
    this.title = h('div', { class: 'title' });
    this.clock = h('div', { class: 'clock' }, fmtClock());
    this.trayEls = h('div', { class: 'right' });
    this.wsBtns = h('div', { class: 'ws' });
    this.bar.append(h('button', { class: 'logo', title: 'Open the launcher (Ctrl+Space)', onclick: () => { if (this.may('launcher')) this.showLauncher(); } }, h('img', { class: 'brandimg', src: 'brand.webp', alt: '' }), 'Breachpoint'), this.wsBtns, this.title, this.trayEls);
    this.themes = new ThemePicker(() => this.focus?.app.focus?.());
    this.desk.append(this.themes.root); this.setTray([]);
    this.renderWs();
    setInterval(() => (this.clock.textContent = fmtClock()), 15000);
    this.buildLauncher();
    window.addEventListener('keydown', (e) => this.key(e), true);
    this.launch.addEventListener('mousedown', (e) => { if (e.target === this.launch) this.hideLauncher(); });
  }
  buildWall() {
    const tools = ('nmap masscan rustscan hydra medusa john hashcat sqlmap gobuster ffuf dirb feroxbuster wfuzz nikto wpscan nuclei amass subfinder theharvester recon-ng maltego netcat socat tcpdump wireshark tshark ettercap bettercap responder mitm6 impacket crackmapexec evil-winrm mimikatz bloodhound kerbrute enum4linux smbclient smbmap ldapsearch snmpwalk dnsrecon dnsenum fierce whatweb httpx katana hakrawler arjun dalfox xsstrike commix tplmap jwt-tool hashid hash-identifier cewl crunch cupp aircrack-ng reaver wifite kismet bully hcxdumptool macchanger proxychains tor sshuttle chisel ligolo frp msfconsole msfvenom searchsploit exploitdb empire covenant sliver havoc villain pwncat radare2 ghidra gdb pwndbg ltrace strace binwalk volatility autopsy foremost steghide exiftool openvas nessus nexpose lynis chkrootkit rkhunter clamav yara snort suricata zeek fail2ban ufw iptables nftables wireguard hping3 scapy mitmproxy burpsuite zaproxy sqlninja beef setoolkit gophish king-phisher').split(' ');
    const rows = [];
    for (let i = 0; i < 90; i++) { let line = '', n = 0; while (line.length < 260 && n < 18) { line += tools[(i * 7 + n * 13) % tools.length] + '  ' + (520 + ((i * 29 + n * 101) % 480)) + ')  '; n++; } rows.push(line); }
    const scene = h('div', { class: 'scene' }); onTheme((id) => { scene.innerHTML = sceneFor(id); });
    this.wall.append(scene, h('div', { class: 'moon' }), h('div', { class: 'names', text: rows.join('\n') }), h('img', { class: 'emblem', src: 'brand.webp', alt: '' }));
  }
  renderWs() {
    this.wsBtns.innerHTML = '';
    this.wss.forEach((ws, i) => {
      if (!ws.length && i !== this.cur && i > 0) return;
      this.wsBtns.append(h('button', { class: i === this.cur ? 'active' : '', onclick: () => { if (this.may('ws')) this.goWs(i); } }, h('span', { class: 'n' }, String(i + 1)), ws[0]?.tag || (i === 0 ? 'main' : 'ws')));
    });
  }
  may(action) { return !this.gate || this.gate(action); }
  goWs(i) { if (i === this.cur) return; play('move'); this.cur = i; this.layout(); this.renderWs(); const f = this.wss[i][0]; if (f) this.setFocus(f); }
  open(app, { ws = this.cur, tag } = {}) {
    const win = { app, id: Math.random().toString(36).slice(2), tag };
    win.el = this.render(win); if (ws === this.cur) play('open');
    this.wss[ws].push(win);
    if (ws === this.cur) { this.layout(); this.setFocus(win); } else this.renderWs();
    if (app.bindWin) app.bindWin(win);
    return win;
  }
  render(win) {
    const a = win.app;
    const titlebar = h('div', { class: 'wt' },
      h('span', { class: 'ic', html: a.icon }), h('span', { class: 'nm' }, a.title), a.sub && h('span', { class: 'sub' }, a.sub),
      h('div', { class: 'btns' },
        h('button', { title: 'Move to next workspace', onclick: (e) => { e.stopPropagation(); if (this.may('move')) this.moveWs(win); } }, ICON_span(ICON.grid)),
        h('button', { class: 'x', title: 'Close', onclick: (e) => { e.stopPropagation(); if (this.may('close')) this.close(win); } }, ICON_span(ICON.x))));
    const body = h('div', { class: 'wb' }, a.node);
    const w = h('div', { class: 'win', onmousedown: () => this.setFocus(win) }, titlebar, body);
    win._sub = a.sub ? titlebar.querySelector('.sub') : null;
    return w;
  }
  layout() {
    this.tiles.innerHTML = ''; const ws = this.wss[this.cur];
    if (!ws.length) { this.tiles.style.gridTemplate = ''; this.tiles.append(this.emptyHint()); this.title.textContent = ''; return; }
    const n = ws.length;
    let cols = n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    this.tiles.style.gridTemplateColumns = `repeat(${cols},1fr)`;
    this.tiles.style.gridTemplateRows = `repeat(${rows},1fr)`;
    ws.forEach((win) => { if (win._sub && win.app.sub !== undefined) win._sub.textContent = win.app.sub; this.tiles.append(win.el); });
    // let a single terminal + lesson feel natural: lesson narrower
    const guide = (x) => x.app.title === 'Lesson' || x.app.aside;
    if (n === 2 && ws.some(guide)) this.tiles.style.gridTemplateColumns = guide(ws[0]) ? '0.82fr 1.18fr' : '1.18fr 0.82fr';
    // a glossary opened next to a mission goes under the terminal; the lesson keeps its full height
    const side = n === 3 && guide(ws[0]) && ws.some((x) => x.app.glossary);
    ws.forEach((win, i) => { win.el.style.gridRow = side && !i ? 'span 2' : ''; });
    this.renderWs();
  }
  emptyHint() { return h('div', { class: 'empty' }, h('img', { class: 'brandimg lg', src: 'brand.webp', alt: '' }), h('div', {}, 'Empty workspace'), h('div', { class: 'tiny muted' }, 'Press ', h('kbd', {}, 'Super'), ' + ', h('kbd', {}, 'D'), ' or ', h('kbd', {}, 'Ctrl'), '+', h('kbd', {}, 'Space'), ' to open an app')); }
  setFocus(win) {
    this.focus = win; this.title.textContent = win ? `${win.app.title}${win.app.sub ? ' — ' + win.app.sub : ''}` : '';
    for (const w of this.wss[this.cur]) w.el.classList.toggle('focus', w === win);
    win?.app.focus?.();
  }
  close(win) {
    play('close');
    const ws = this.wss[this.cur]; const i = ws.indexOf(win); if (i < 0) { for (const s of this.wss) { const j = s.indexOf(win); if (j >= 0) s.splice(j, 1); } return; }
    ws.splice(i, 1); win.app.dispose?.(); this.layout(); if (this.focus === win) this.setFocus(ws[Math.min(i, ws.length - 1)] || null);
  }
  closeApp(app) { for (const s of this.wss) { const w = s.find((x) => x.app === app); if (w) return this.close(w); } }
  moveWs(win) { const from = this.wss.findIndex((s) => s.includes(win)); const to = (this.cur + 1) % 5; this.wss[from].splice(this.wss[from].indexOf(win), 1); this.wss[to].push(win); this.layout(); this.setFocus(this.wss[this.cur][0] || null); this.toast(`Moved to workspace ${to + 1}`); }
  cycle(dir = 1) { const ws = this.wss[this.cur]; if (ws.length < 2) return; const i = ws.indexOf(this.focus); this.setFocus(ws[(i + dir + ws.length) % ws.length]); }
  /* launcher */
  addLaunch(item) { this.launcherItems.push(item); }
  buildLauncher() {
    this.lInput = h('input', { placeholder: 'Type to run — terminal, lesson, logs, map…', spellcheck: 'false' });
    this.lOpts = h('div', { class: 'opts' });
    this.launch.append(h('div', { class: 'box' }, this.lInput, this.lOpts));
    this.lSel = 0;
    this.lInput.addEventListener('input', () => this.renderLauncher());
    this.lInput.addEventListener('keydown', (e) => {
      const vis = this._lvis || [];
      if (e.key === 'Escape') this.hideLauncher();
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.lSel = Math.min(this.lSel + 1, vis.length - 1); this.renderLauncher(true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.lSel = Math.max(this.lSel - 1, 0); this.renderLauncher(true); }
      else if (e.key === 'Enter') { const it = vis[this.lSel]; if (it) this.runItem(it); }
    });
  }
  showLauncher() { play('open'); this.themes.hide(); this.launch.classList.add('show'); this.lInput.value = ''; this.lSel = 0; this.renderLauncher(); this.lInput.focus(); }
  runItem(it) { if (!this.may('run:' + it.name)) return; this.hideLauncher(); it.run(this); }
  hideLauncher() { this.launch.classList.remove('show'); this.focus?.app.focus?.(); }
  renderLauncher(keepSel) {
    const q = this.lInput.value.toLowerCase();
    const vis = this.launcherItems.filter((it) => !it.hide?.() && (it.name.toLowerCase().includes(q) || (it.desc || '').toLowerCase().includes(q)));
    this._lvis = vis; if (!keepSel) this.lSel = 0; this.lSel = Math.min(this.lSel, Math.max(0, vis.length - 1));
    this.lOpts.innerHTML = '';
    vis.forEach((it, i) => this.lOpts.append(h('div', { class: 'opt' + (i === this.lSel ? ' sel' : ''), onmouseenter: () => { this.lSel = i; this.renderLauncher(true); }, onclick: () => this.runItem(it) }, h('span', { class: 'ic', html: it.icon }), h('span', { class: 'nm' }, it.name), h('span', { class: 'ds' }, it.desc || ''))));
  }
  toast(text, kind = '', snd) { play(snd || { good: 'step', bad: 'bad', warn: 'warn' }[kind] || 'note'); const t = h('div', { class: 'toast ' + kind, html: text }); this.toasts.append(t); setTimeout(() => { t.style.transition = 'opacity .4s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, kind === 'bad' || kind === 'warn' ? 5200 : 3200); }
  setTray(els) { this.trayEls.innerHTML = ''; els.forEach((e) => this.trayEls.append(e)); this.trayEls.append(...this.barBtns, this.themes.btn, this.clock); }
  /* a permanent button at the right end of the bar, left of Theme */
  addBarButton(btn) { btn.classList.add('barbtn'); this.barBtns.push(btn); this.themes.btn.before(btn); }
  key(e) {
    const sup = e.metaKey || (e.altKey && !e.ctrlKey && e.key.length === 1 && /[0-9dw]/i.test(e.key));
    if ((e.ctrlKey && e.code === 'Space') || (e.metaKey && e.key.toLowerCase() === 'd')) { e.preventDefault(); if (!this.may('launcher')) return; this.launch.classList.contains('show') ? this.hideLauncher() : this.showLauncher(); return; }
    if (e.altKey && e.key === 'Tab') { e.preventDefault(); if (this.may('cycle')) this.cycle(e.shiftKey ? -1 : 1); return; }
    if (e.metaKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); if (this.may('ws')) this.goWs(+e.key - 1); return; }
    if (e.metaKey && e.key === 'Enter') { e.preventDefault(); if (this.may('term')) this.launcherItems.find((i) => i.name === 'Terminal')?.run(this); return; }
    if (e.metaKey && e.key.toLowerCase() === 'w') { e.preventDefault(); if (this.focus && this.may('close')) this.close(this.focus); return; }
  }
}
