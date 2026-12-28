import { h, ansi, esc } from './dom.js';
import { Shell } from '../engine/shell.js';
import { coach } from '../engine/coach.js';
import { play } from './sound.js';

/* the mistake coach can be switched off from the launcher; Expert never has it */
export const coachOn = () => localStorage.getItem('bp-coach') !== 'off';
export const setCoach = (on) => localStorage.setItem('bp-coach', on ? 'on' : 'off');

/* text the player selected in the output (what is selected inside a text field is not part of it) */
const picked = () => getSelection().toString();

/* A terminal bound to one Shell. Handles typing, history, tab-complete,
   password prompts (sudo/ssh), long-running commands, and the editor hand-off. */
export class Terminal {
  constructor(session, entry, { onEdit, banner } = {}) {
    this.session = session; this.w = session.w; this.onEdit = onEdit;
    this.sh = new Shell(this.w, this.w.hosts[entry.host], entry.user, {});
    this.hist = []; this.hi = 0; this.busy = false; this.abort = null; this.queue = []; this.pendingPrompt = null; this.autoAnswers = []; this.stick = true;
    this.out = h('div', { class: 'term-out' });
    this.input = h('input', { class: 'term-in', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    this.promptEl = h('span', { class: 'prompt' });
    this.inrow = h('div', { class: 'term-inrow' }, this.promptEl, this.input);
    this.root = h('div', { class: 'term', tabindex: '0' }, this.out, this.inrow);
    this.io = {
      out: (s) => this.write(s),
      clear: () => { this.out.innerHTML = ''; },
      edit: (ctx) => this.onEdit?.(ctx),
      prompt: (text, hidden) => new Promise((res) => { if (this.autoAnswers.length) { const v = this.autoAnswers.shift(); this.write(`${text}${hidden ? '' : v}\n`); return res(v); } this.pendingPrompt = { res, hidden }; this.promptEl.innerHTML = `<span class="s">${esc(text)}</span>`; this.input.type = hidden ? 'password' : 'text'; this.input.value = ''; this.focus(); }),
      get signal() { return undefined; },
    };
    /* a click brings the cursor back; dragging over output selects it, and Ctrl+C then copies */
    this.root.addEventListener('mouseup', (e) => { if (e.button === 0 && e.target !== this.input && !picked()) this.focus(); });
    this.root.addEventListener('mousedown', (e) => { if (e.button === 2 && e.target !== this.input) { e.preventDefault(); this.focus(); } });
    this.root.addEventListener('keydown', (e) => this.key(e));
    this.input.addEventListener('paste', (e) => this.paste(e));
    this.out.addEventListener('scroll', () => { if (this.out.clientHeight) this.stick = this.out.scrollHeight - this.out.scrollTop - this.out.clientHeight < 30; });
    if (banner) this.write(banner);
    this.setPrompt();
  }
  focus() { this.input.focus(); }
  /* follow new output, unless the player has scrolled up to read */
  follow() { if (this.stick) this.out.scrollTop = this.out.scrollHeight; }
  write(s) { const node = h('span', { class: 'term-line', html: ansi(s) }); this.out.append(node); while (this.out.childNodes.length > 4000) this.out.firstChild.remove(); this.follow(); }
  setPrompt() {
    if (this.pendingPrompt || this.busy) return;
    const p = this.sh.ps1;
    this.promptEl.innerHTML = `<span class="br">[ </span><span class="u">${p.user}</span><span class="at">@</span><span class="h">${p.host}</span><span class="d"> ${p.dir}</span><span class="br"> ]${p.root ? '#' : '$'}&nbsp;</span>`;
    this.input.type = 'text';
  }
  async key(e) {
    if (e.metaKey || e.altKey && !e.ctrlKey) return; // Super and Alt shortcuts belong to the desktop
    const el = this.input, ctrl = e.ctrlKey && !e.altKey, hold = () => e.preventDefault();
    /* Ctrl shortcuts by the key's place when the layout is not Latin (Hebrew, Russian...) */
    const c = ctrl && (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key/.test(e.code) ? e.code[3].toLowerCase() : e.key);
    if (c === 'c' && (e.shiftKey || picked() || el.selectionStart !== el.selectionEnd)) { hold(); document.execCommand('copy'); getSelection().removeAllRanges(); this.focus(); el.setSelectionRange(el.value.length, el.value.length); return; }
    if (e.target !== el) { if (ctrl ? c === 'c' || c === 'v' : e.key.length === 1) this.focus(); else return; } // typing after a click on the output
    if (this.pendingPrompt) {
      if (e.key === 'Enter') { hold(); const { res, hidden } = this.pendingPrompt; this.pendingPrompt = null; this.promptEl.innerHTML = ''; const v = el.value; this.write((hidden ? '' : v) + '\n'); el.value = ''; el.type = 'text'; res(v); }
      else if (c === 'c') { hold(); const { res } = this.pendingPrompt; this.pendingPrompt = null; this.queue.length = 0; el.value = ''; el.type = 'text'; this.write('^C\n'); res(null); this.abort?.abort(); }
      else if (c === 'u') { hold(); el.value = ''; }
      else if (e.key === 'Tab') hold();
      return;
    }
    const at = el.selectionStart, set = (v, k = v.length) => { hold(); el.value = v; el.setSelectionRange(k, k); };
    if (e.key === 'Enter') { hold(); const line = el.value; el.value = ''; await this.submit(line); }
    else if (e.key === 'Tab') { hold(); if (!ctrl && !e.shiftKey) this.tab(); }
    else if (e.key === 'ArrowUp' || c === 'p') { hold(); if (this.hi > 0) { if (this.hi === this.hist.length) this.draft = el.value; set(this.hist[--this.hi] || ''); } }
    else if (e.key === 'ArrowDown' || c === 'n') { hold(); if (this.hi < this.hist.length) set(++this.hi === this.hist.length ? this.draft || '' : this.hist[this.hi]); }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { hold(); this.out.scrollTop += (e.key === 'PageUp' ? -0.9 : 0.9) * this.out.clientHeight; }
    else if (c === 'c') { hold(); this.queue.length = 0; if (this.busy) this.abort?.abort(); else { this.write(this.rendered() + el.value + '^C\n'); this.hi = this.hist.length; } el.value = ''; }
    else if (c === 'l') { hold(); this.out.innerHTML = ''; this.stick = true; }
    /* the line editing keys every Linux shell has */
    else if (c === 'a') set(el.value, 0);
    else if (c === 'e') set(el.value);
    else if (c === 'u') set(el.value.slice(at), 0);
    else if (c === 'k') set(el.value.slice(0, at));
    else if (c === 'w') { const head = el.value.slice(0, at).replace(/\S+\s*$/, ''); set(head + el.value.slice(at), head.length); }
    else if (c === 'd' && !el.value && !this.busy) { hold(); if (this.sh.frames.length > 1) await this.submit('exit'); }
  }
  /* A text field drops line breaks and would join pasted commands into one, so run them one by one. */
  paste(e) {
    const text = (e.clipboardData?.getData('text') || '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\n+$/, '');
    e.preventDefault(); const el = this.input, lines = this.pendingPrompt ? [text.split('\n')[0]] : text.split('\n');
    el.setRangeText(lines.shift(), el.selectionStart, el.selectionEnd, 'end');
    while (lines.length) { const line = el.value; el.value = lines.shift(); this.submit(line); }
    el.scrollLeft = el.scrollWidth;
  }
  rendered() { const p = this.sh.ps1; return `\x1b[95m[ \x1b[0m\x1b[95m${p.user}\x1b[0m@\x1b[32m${p.host}\x1b[0m\x1b[33m ${p.dir}\x1b[0m\x1b[95m ]${p.root ? '#' : '$'} \x1b[0m`; }
  tab() {
    if (this.busy) return;
    const { word, opts } = this.sh.complete(this.input.value);
    if (opts.length === 1) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + opts[0];
    else if (opts.length > 1) { this.stick = true; const common = opts.reduce((a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); }); if (common.length > word.length) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + common; this.write(this.rendered() + this.input.value + '\n' + opts.map((o) => o.trim()).join('   ') + '\n'); }
  }
  async submit(line) {
    /* typed ahead while something runs: keep it for when the prompt is back */
    if (this.busy) { this.queue.push(line); return; }
    this.stick = true; this.write(this.rendered() + line + '\n');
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
    this.out.append(h('div', { class: 'coach', role: 'note' }, h('img', { src: 'brand.webp', alt: 'Arch Knight:' }), p)); this.follow(); play('coach');
  }
  runCanned(line, answers) { if (answers) this.autoAnswers.push(...answers); this.input.value = ''; return this.submit(line); }
  dispose() {}
}
