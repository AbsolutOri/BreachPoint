import { h, ansi, esc } from './dom.js';
import { Shell } from '../engine/shell.js';
import { unfinished } from '../engine/syntax.js';
import { c as ink } from '../engine/util.js';
import { coach } from '../engine/coach.js';
import { play } from './sound.js';
import { seen } from './motion.js';
import { looks, onLooks } from './looks.js';
import { promptText } from './prompt.js';

/* the mistake coach can be switched off from the launcher; Expert never has it */
export const coachOn = () => localStorage.getItem('bp-coach') !== 'off';
export const setCoach = (on) => localStorage.setItem('bp-coach', on ? 'on' : 'off');

/* text the player selected in the output (what is selected inside a text field is not part of it) */
const picked = () => getSelection().toString();

/* A terminal bound to one Shell. Handles typing, history, tab-complete,
   password prompts (sudo/ssh), long-running commands, and the editor hand-off. */
export class Terminal {
  constructor(session, entry, { onEdit, banner } = {}) {
    this.session = session;
    this.w = session.w;
    this.onEdit = onEdit;
    this.sh = session.shell?.(entry) || new Shell(this.w, this.w.hosts[entry.host], entry.user, {});
    this.hist = [];
    this.hi = 0;
    this.busy = false;
    this.abort = null;
    this.queue = [];
    this.open = ''; // the lines of a block that is not closed yet
    this.pendingPrompt = null;
    this.autoAnswers = [];
    this.out = h('div', { class: 'term-out' });
    this.reset();
    this.input = h('input', { class: 'term-in', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    this.promptEl = h('span', { class: 'prompt' });
    this.inrow = h('div', { class: 'term-inrow' }, this.promptEl, this.input);
    this.root = h('div', { class: 'term', tabindex: '0' }, this.out, this.inrow);
    this.io = {
      out: (s) => this.write(s),
      clear: () => this.reset(),
      edit: (ctx) => this.onEdit?.(ctx),
      prompt: (text, hidden) =>
        new Promise((res) => {
          if (this.autoAnswers.length) {
            const v = this.autoAnswers.shift();
            this.write(`${text}${hidden ? '' : v}\n`);
            return res(v);
          }
          this.pendingPrompt = { res, hidden };
          this.promptEl.innerHTML = `<span class="s">${esc(text)}</span>`;
          this.input.type = hidden ? 'password' : 'text';
          this.input.value = '';
          this.focus();
        }),
      get signal() {
        return undefined;
      },
    };
    /* a click brings the cursor back; dragging over output selects it, and Ctrl+C then copies */
    this.root.addEventListener('mouseup', (e) => {
      if (e.button === 0 && e.target !== this.input && !picked()) this.focus();
    });
    this.root.addEventListener('mousedown', (e) => {
      if (e.button === 2 && e.target !== this.input) {
        e.preventDefault();
        this.focus();
      }
    });
    this.root.addEventListener('keydown', (e) => this.key(e));
    this.input.addEventListener('paste', (e) => this.paste(e));
    this.out.addEventListener(
      'scroll',
      () => {
        const { scrollTop, scrollHeight, clientHeight } = this.out;
        if (!clientHeight) return;
        if (scrollHeight - scrollTop - clientHeight < 30) this.stick = true;
        else if (scrollTop < this.top - 1) this.stick = false; // only scrolling up lets go
      },
      { passive: true },
    );
    this.fit = new ResizeObserver(() => this.follow());
    this.fit.observe(this.out);
    if (banner) this.write(banner);
    this.unlook = onLooks(() => this.setPrompt());
  }
  focus() {
    this.input.focus();
  }
  /* follow new output, unless the player has scrolled up to read. Once per frame, however much was printed. */
  follow() {
    if (this.due) return;
    this.due = true;
    requestAnimationFrame(() => {
      this.due = false;
      if (this.stick && seen(this.out)) {
        this.out.scrollTop = this.out.scrollHeight;
        this.top = this.out.scrollTop;
      }
    });
  }
  reset() {
    this.out.replaceChildren();
    this.block = null;
    this.blocks = [];
    this.lines = 0;
    this.stick = true;
    this.top = 0;
  }
  /* Output is kept in blocks of about 40 writes. A finished block never has to be laid out again,
     so printing stays as fast on line 4,000 as on line 1. */
  write(s) {
    if (this.block && this.block.parentNode !== this.out) this.reset(); // somebody else emptied the screen
    if (!this.block) {
      this.block = h('div', { class: 'term-block' });
      this.blocks.push([this.block, 0]);
      this.out.append(this.block);
    }
    const node = h('span', { class: 'term-line', html: ansi(s) }),
      now = this.blocks.at(-1);
    this.block.append(node);
    now[1]++;
    this.lines++;
    if (now[1] >= 40 && /[^\n]\n$/.test(node.textContent)) this.seal(node);
    while (this.lines > 4000 && this.blocks.length > 1) {
      const [old, n] = this.blocks.shift();
      while (this.out.firstChild !== old) this.out.firstChild.remove();
      old.remove();
      this.lines -= n;
      this.top = 0;
    }
    this.follow();
  }
  /* the end of a block is a line break by itself, so its last one goes */
  seal(node) {
    let t = node;
    while (t && t.nodeType !== 3) t = [...t.childNodes].findLast((c) => c.textContent);
    if (t) t.data = t.data.slice(0, -1);
    const rows = this.block.textContent.split('\n').length;
    this.block.style.containIntrinsicSize = `auto ${Math.round(rows * 20.25)}px`;
    this.block.classList.add('full');
    this.block = null;
  }
  setPrompt() {
    if (this.pendingPrompt || this.busy) return;
    this.promptEl.innerHTML = ansi(this.rendered());
    this.input.type = 'text';
  }
  async key(e) {
    if (e.metaKey || (e.altKey && !e.ctrlKey)) return; // Super and Alt shortcuts belong to the desktop
    const el = this.input,
      ctrl = e.ctrlKey && !e.altKey,
      hold = () => e.preventDefault();
    /* Ctrl shortcuts by the key's place when the layout is not Latin (Hebrew, Russian...) */
    const c =
      ctrl && (/^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key/.test(e.code) ? e.code[3].toLowerCase() : e.key);
    if (c === 'c' && (e.shiftKey || picked() || el.selectionStart !== el.selectionEnd)) {
      hold();
      document.execCommand('copy');
      getSelection().removeAllRanges();
      this.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      return;
    }
    if (e.target !== el) {
      if (ctrl ? c === 'c' || c === 'v' : e.key.length === 1) this.focus();
      else return;
    } // typing after a click on the output
    if (this.pendingPrompt) {
      if (e.key === 'Enter') {
        hold();
        const { res, hidden } = this.pendingPrompt;
        this.pendingPrompt = null;
        this.promptEl.innerHTML = '';
        const v = el.value;
        this.write((hidden ? '' : v) + '\n');
        el.value = '';
        el.type = 'text';
        res(v);
      } else if (c === 'c') {
        hold();
        const { res } = this.pendingPrompt;
        this.pendingPrompt = null;
        this.queue.length = 0;
        el.value = '';
        el.type = 'text';
        this.write('^C\n');
        res(null);
        this.abort?.abort();
      } else if (c === 'u') {
        hold();
        el.value = '';
      } else if (e.key === 'Tab') hold();
      return;
    }
    const at = el.selectionStart,
      set = (v, k = v.length) => {
        hold();
        el.value = v;
        el.setSelectionRange(k, k);
      };
    if (e.key === 'Enter') {
      hold();
      const line = el.value;
      el.value = '';
      await this.submit(line);
    } else if (e.key === 'Tab') {
      hold();
      if (!ctrl && !e.shiftKey) this.tab();
    } else if (e.key === 'ArrowUp' || c === 'p') {
      hold();
      if (this.hi > 0) {
        if (this.hi === this.hist.length) this.draft = el.value;
        set(this.hist[--this.hi] || '');
      }
    } else if (e.key === 'ArrowDown' || c === 'n') {
      hold();
      if (this.hi < this.hist.length) set(++this.hi === this.hist.length ? this.draft || '' : this.hist[this.hi]);
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      hold();
      this.out.scrollTop += (e.key === 'PageUp' ? -0.9 : 0.9) * this.out.clientHeight;
    } else if (c === 'c') {
      hold();
      this.queue.length = 0;
      if (this.busy) this.abort?.abort();
      else {
        this.write(this.rendered() + el.value + '^C\n');
        this.hi = this.hist.length;
        this.open = '';
        this.setPrompt();
      }
      el.value = '';
    } else if (c === 'l') {
      hold();
      this.reset();
    }
    /* the line editing keys every Linux shell has */
    else if (c === 'a') set(el.value, 0);
    else if (c === 'e') set(el.value);
    else if (c === 'u') set(el.value.slice(at), 0);
    else if (c === 'k') set(el.value.slice(0, at));
    else if (c === 'w') {
      const head = el.value.slice(0, at).replace(/\S+\s*$/, '');
      set(head + el.value.slice(at), head.length);
    } else if (c === 'd' && !el.value && !this.busy) {
      hold();
      if (this.sh.frames.length > 1) await this.submit('exit');
    }
  }
  /* A text field drops line breaks and would join pasted commands into one, so run them one by one. */
  paste(e) {
    const text = (e.clipboardData?.getData('text') || '')
      .replace(/\r\n?/g, '\n')
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
      .replace(/\n+$/, '');
    e.preventDefault();
    const el = this.input,
      lines = this.pendingPrompt ? [text.split('\n')[0]] : text.split('\n');
    el.setRangeText(lines.shift(), el.selectionStart, el.selectionEnd, 'end');
    while (lines.length) {
      const line = el.value;
      el.value = lines.shift();
      this.submit(line);
    }
    el.scrollLeft = el.scrollWidth;
  }
  rendered() {
    if (this.open) return '> ';
    return promptText(this.sh.ps1, looks().prompt);
  }
  async tab() {
    if (this.busy) return;
    const asked = this.input.value;
    let found = this.sh.complete(asked);
    if (found.then) {
      found = await found; // a multiplayer match: the lab may be on the other computer
      if (this.busy || this.input.value !== asked) return;
    }
    const { word, opts } = found;
    if (opts.length === 1)
      this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + opts[0];
    else if (opts.length > 1) {
      this.stick = true;
      const common = opts.reduce((a, b) => {
        let i = 0;
        while (i < a.length && a[i] === b[i]) i++;
        return a.slice(0, i);
      });
      if (common.length > word.length)
        this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + common;
      this.write(this.rendered() + this.input.value + '\n' + opts.map((o) => o.trim()).join('   ') + '\n');
    }
  }
  async submit(line) {
    /* typed ahead while something runs: keep it for when the prompt is back */
    if (this.busy) {
      this.queue.push(line);
      return;
    }
    this.stick = true;
    this.write(this.rendered() + line + '\n');
    if (line.trim()) this.hist.push(line);
    this.hi = this.hist.length;
    /* a loop or an if goes on over several lines until it is closed */
    const first = !this.open;
    if (this.open) line = this.open + '\n' + line;
    this.open = unfinished(line) ? line : '';
    if (this.open) {
      if (first && !this.told)
        this.write(ink.dim('This block is still open. Type the rest of it, or Ctrl+C to drop it.\n'));
      this.told = true;
      this.setPrompt();
      if (this.queue.length) await this.submit(this.queue.shift());
      return;
    }
    if (line.trim()) this.sh.hist.push(line);
    this.busy = true;
    this.promptEl.innerHTML = '';
    this.abort = new AbortController();
    const io = { ...this.io, signal: this.abort.signal };
    let ev = null;
    const off = this.w.on((e) => {
      if (e.type === 'cmd' && e.line === line.trim()) ev = e;
    });
    try {
      await this.sh.exec(line, io);
    } catch (err) {
      this.write(`\x1b[31m${err.message}\x1b[0m\n`);
    }
    off();
    this.busy = false;
    this.abort = null;
    this.setPrompt();
    if (ev && !this.queue.length) this.advise(ev);
    if (this.queue.length) {
      const next = this.queue.shift();
      await this.submit(next);
    }
  }
  /* one line from the Arch Knight under a failed command. The same line is not said twice in a row. */
  advise(ev) {
    if (this.closed || this.session.level === 'expert' || !coachOn()) return;
    let tip = null;
    try {
      tip = coach(ev, this.w);
    } catch (e) {
      console.warn(e);
    }
    if (!tip) return;
    const now = Date.now(),
      last = this.session._tip;
    if (last?.key === tip.key && now - last.t < 45000) return;
    this.session._tip = { key: tip.key, t: now };
    const p = h('span', {});
    tip.text.split('`').forEach((s, i) => p.append(i % 2 ? h('code', {}, s) : s));
    this.out.append(
      h('div', { class: 'coach', role: 'note' }, h('img', { src: 'brand.webp', alt: 'Arch Knight:' }), p),
    );
    this.block = null;
    this.follow();
    play('coach');
  }
  runCanned(line, answers) {
    if (answers) this.autoAnswers.push(...answers);
    this.input.value = '';
    return this.submit(line);
  }
  /* closing the window ends what runs in it and logs out of other machines, as on a real system */
  dispose() {
    this.fit.disconnect();
    this.unlook();
    this.closed = true;
    this.queue.length = 0;
    const p = this.pendingPrompt;
    this.pendingPrompt = null;
    p?.res(null);
    this.abort?.abort();
    if (this.sh.close) return this.sh.close();
    for (const f of this.sh.frames.splice(1))
      if (f.pid) for (const k of ['procs', 'conns', 'sessions']) f.h[k] = f.h[k].filter((q) => q.pid !== f.pid);
  }
}
