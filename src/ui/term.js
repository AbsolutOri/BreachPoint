import { h, ansi, el } from './dom.js';
import { Shell } from '../engine/shell.js';
import { coach } from '../engine/coach.js';
import { play } from './sound.js';

/* the mistake coach can be switched off from the launcher; Expert never has it */
export const coachOn = () => localStorage.getItem('bp-coach') !== 'off';
export const setCoach = (on) => localStorage.setItem('bp-coach', on ? 'on' : 'off');

/* A terminal bound to one Shell. Handles typing, history, tab-complete,
   password prompts (sudo/ssh), long-running commands, and the editor hand-off. */
export class Terminal {
  constructor(session, entry, { onEdit, banner } = {}) {
    this.session = session; this.w = session.w; this.onEdit = onEdit;
    this.sh = new Shell(this.w, this.w.hosts[entry.host], entry.user, {});
    this.hist = []; this.hi = 0; this.busy = false; this.abort = null; this.queue = []; this.pendingPrompt = null; this.autoAnswers = [];
    this.out = h('div', { class: 'term-out' });
    this.input = h('input', { class: 'term-in', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    this.promptEl = h('span', { class: 'prompt' });
    this.inrow = h('div', { class: 'term-inrow' }, this.promptEl, this.input);
    this.root = h('div', { class: 'term', tabindex: '0' }, this.out, this.inrow);
    this.io = {
      out: (s) => this.write(s),
      clear: () => { this.out.innerHTML = ''; },
      edit: (ctx) => this.onEdit?.(ctx),
      prompt: (text, hidden) => new Promise((res) => { if (this.autoAnswers.length) { const v = this.autoAnswers.shift(); this.write(`${text}${hidden ? '' : v}\n`); return res(v); } this.pendingPrompt = { res, hidden }; this.promptEl.innerHTML = `<span class="s">${text}</span>`; this.input.type = hidden ? 'password' : 'text'; this.input.value = ''; this.focus(); }),
      get signal() { return undefined; },
    };
    this.root.addEventListener('mousedown', (e) => { if (!getSelection().toString() && e.target.tagName !== 'INPUT') setTimeout(() => this.focus(), 0); });
    this.input.addEventListener('keydown', (e) => this.key(e));
    if (banner) this.write(banner);
    this.setPrompt();
  }
  focus() { this.input.focus(); }
  write(s) { const node = h('span', { class: 'term-line', html: ansi(s) }); this.out.append(node); this.out.scrollTop = this.out.scrollHeight; }
  setPrompt() {
    if (this.pendingPrompt || this.busy) return;
    const p = this.sh.ps1;
    this.promptEl.innerHTML = `<span class="br">[ </span><span class="u">${p.user}</span><span class="at">@</span><span class="h">${p.host}</span><span class="d"> ${p.dir}</span><span class="br"> ]${p.root ? '#' : '$'}&nbsp;</span>`;
    this.input.type = 'text';
  }
  async key(e) {
    if (this.pendingPrompt) {
      if (e.key === 'Enter') { const { res, hidden } = this.pendingPrompt; this.pendingPrompt = null; this.promptEl.innerHTML = ''; const v = this.input.value; this.write((hidden ? '' : v) + '\n'); this.input.value = ''; this.input.type = 'text'; res(v); }
      else if (e.key === 'c' && e.ctrlKey) { const { res } = this.pendingPrompt; this.pendingPrompt = null; this.input.value = ''; this.input.type = 'text'; this.write('^C\n'); res(null); }
      return;
    }
    if (e.metaKey) return; // Super shortcuts belong to the desktop
    if (e.key === 'Enter') { e.preventDefault(); const line = this.input.value; this.input.value = ''; await this.submit(line); }
    else if (e.key === 'Tab') { e.preventDefault(); this.tab(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (this.hi > 0) this.input.value = this.hist[--this.hi] || ''; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); if (this.hi < this.hist.length) this.input.value = this.hist[++this.hi] || ''; }
    else if (e.key === 'c' && e.ctrlKey) { if (this.busy && this.abort) { this.abort.abort(); } else { this.write(this.rendered() + '^C\n'); this.input.value = ''; } }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); this.out.innerHTML = ''; }
  }
  rendered() { const p = this.sh.ps1; return `\x1b[95m[ \x1b[0m\x1b[95m${p.user}\x1b[0m@\x1b[32m${p.host}\x1b[0m\x1b[33m ${p.dir}\x1b[0m\x1b[95m ]${p.root ? '#' : '$'} \x1b[0m`; }
  tab() {
    const { word, opts } = this.sh.complete(this.input.value);
    if (opts.length === 1) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + opts[0];
    else if (opts.length > 1) { const common = opts.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); }); if (common.length > word.length) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + common; this.write(this.rendered() + this.input.value + '\n' + opts.map((o) => o.trim()).join('   ') + '\n'); }
  }
  async submit(line) {
    /* typed ahead while something runs: keep it for when the prompt is back */
    if (this.busy) { this.queue.push(line); return; }
    this.write(this.rendered() + line + '\n');
    if (line.trim()) { this.hist.push(line); this.sh.hist.push(line); }
    this.hi = this.hist.length;
    this.busy = true; this.promptEl.innerHTML = '';
    this.abort = new AbortController();
    const io = { ...this.io, signal: this.abort.signal }; let ev = null;
    const off = this.w.on((e) => { if (e.type === 'cmd' && e.line === line.trim()) ev = e; });
    try { await this.sh.exec(line, io); } catch (err) { this.write(`\x1b[31m${err.message}\x1b[0m\n`); }
    off(); this.busy = false; this.abort = null; this.setPrompt();
    if (ev && !this.queue.length) this.advise(ev);
    if (this.queue.length) { const next = this.queue.shift(); await this.submit(next); }
  }
  /* one line from the Arch Knight under a failed command. The same line is not said twice in a row. */
  advise(ev) {
    if (this.session.level === 'expert' || !coachOn()) return;
    let tip = null; try { tip = coach(ev, this.w); } catch (e) { console.warn(e); } if (!tip) return;
    const now = Date.now(), last = this.session._tip; if (last?.key === tip.key && now - last.t < 45000) return; this.session._tip = { key: tip.key, t: now };
    const p = h('span', {}); tip.text.split('`').forEach((s, i) => p.append(i % 2 ? h('code', {}, s) : s));
    this.out.append(h('div', { class: 'coach', role: 'note' }, h('img', { src: 'brand.webp', alt: 'Arch Knight:' }), p)); this.out.scrollTop = this.out.scrollHeight; play('coach');
  }
  runCanned(line, answers) { if (answers) this.autoAnswers.push(...answers); this.input.value = ''; return this.submit(line); }
  dispose() {}
}
