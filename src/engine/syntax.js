/* Reads shell text: words with their quotes, then lists, loops, conditions and functions. shell.js runs the result. */
export class ShErr extends Error {
  constructor(m, code = 1) {
    super(m);
    this.code = code;
  }
}
const unclosed = (q) => new ShErr(`unexpected EOF while looking for matching \`${q}'`);

/* `i` is at an opening bracket. Returns the place after its partner, skipping everything in quotes. */
export function closing(s, i, open = '(', close = ')') {
  let d = 0;
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    if (ch === '\\') j++;
    else if (ch === "'" || ch === '"') {
      const q = ch;
      for (j++; j < s.length && s[j] !== q; j++) if (q === '"' && s[j] === '\\') j++;
    } else if (ch === open) d++;
    else if (ch === close && !--d) return j + 1;
  }
  return -1;
}
const end = (s, i, open, close) => {
  const e = closing(s, i, open, close);
  if (e < 0) throw unclosed(close || ')');
  return e;
};
/* the inside of double quotes: only $ and ` keep their meaning, and a \ takes it away */
function double(s, add) {
  let t = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '$' && (s[i + 1] === '(' || s[i + 1] === '{')) {
      const e = s[i + 1] === '(' ? end(s, i + 1) : end(s, i + 1, '{', '}');
      t += s.slice(i, e);
      i = e - 1;
    } else if (s[i] === '\\' && /["\\$`]/.test(s[i + 1] || '')) {
      i++;
      if (s[i] === '$' || s[i] === '`') {
        add(t, 'd');
        t = '';
        add(s[i], 's');
      } else t += s[i];
    } else if (s[i] === '\\' && s[i + 1] === '\n') i++;
    else t += s[i];
  }
  add(t, 'd');
}
/* where the closing " is, with $( ) in between skipped */
function quoteEnd(s, i) {
  for (; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === '"') return i;
    else if (s[i] === '$' && s[i + 1] === '(') i = end(s, i + 1) - 1;
  }
  throw unclosed('"');
}

/* ---- words and operators ---- */
const OPS = /^(2>&1|1?>&2|2>>|2>|1>>|1>|>&|&>|>>|>|<<<|<<-|<<|<|\|\||&&|\||;;|;|&)/;
export function lex(text, toks = []) {
  const s = text.replace(/\r/g, '');
  let i = 0,
    w = null,
    line = 1,
    cond = false; // between [[ and ]]
  const docs = [];
  const push = () => {
    if (!w) return;
    const p = plain({ w });
    if (p === '[[') cond = true;
    if (p === ']]') cond = false;
    toks.push({ w, line });
    w = null;
  };
  const add = (t, q) => {
    w ??= [];
    const l = w[w.length - 1];
    if (l && l.q === q) l.t += t;
    else w.push({ t, q });
  };
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      push();
      i++;
      if (ch !== '\n') continue;
      toks.push({ op: ';', nl: true, line });
      line++;
      /* the lines of a << block follow the line that asked for it */
      for (const d of docs.splice(0)) {
        const body = [];
        for (;;) {
          if (i >= s.length) throw Object.assign(new ShErr(`here-document wants "${d.stop}"`, 2), { incomplete: true });
          const e = (s.indexOf('\n', i) + 1 || s.length + 1) - 1;
          const l = d.tabs ? s.slice(i, e).replace(/^\t+/, '') : s.slice(i, e);
          i = e + 1;
          line++;
          if (l === d.stop) break;
          body.push(l + '\n');
        }
        if (d.raw) d.tok.w.push({ t: body.join(''), q: 's' });
        else double(body.join(''), (t, q) => d.tok.w.push({ t, q }));
      }
      continue;
    }
    if (ch === '#' && !w) {
      while (i < s.length && s[i] !== '\n') i++;
      continue;
    }
    if (ch === "'") {
      const e = s.indexOf("'", i + 1);
      if (e < 0) throw unclosed("'");
      add(s.slice(i + 1, e), 's');
      line += s.slice(i, e).split('\n').length - 1;
      i = e + 1;
      continue;
    }
    if (ch === '"') {
      const e = quoteEnd(s, i + 1);
      double(s.slice(i + 1, e), add);
      line += s.slice(i, e).split('\n').length - 1;
      i = e + 1;
      continue;
    }
    if (ch === '\\') {
      if (s[i + 1] === '\n') {
        i += 2;
        line++;
        continue;
      }
      add(s[i + 1] ?? '', 's');
      i += 2;
      continue;
    }
    if (ch === '$' && (s[i + 1] === '(' || s[i + 1] === '{')) {
      const e = s[i + 1] === '(' ? end(s, i + 1) : end(s, i + 1, '{', '}');
      add(s.slice(i, e), '');
      line += s.slice(i, e).split('\n').length - 1;
      i = e;
      continue;
    }
    if (ch === '`') {
      const e = s.indexOf('`', i + 1);
      add(e < 0 ? ch : s.slice(i, e + 1), '');
      i = e < 0 ? i + 1 : e + 1;
      continue;
    }
    if (!w && s.startsWith('((', i)) {
      const e = end(s, i);
      toks.push({ arith: s.slice(i + 2, e - 2), line });
      i = e;
      continue;
    }
    if (ch === '(' && w && /^\w+\+?=$/.test(w.map((p) => p.t).join('')))
      throw new ShErr(
        'lists in brackets are not part of this shell. Write list="one two three" and loop over $list.',
        2,
      );
    /* the pattern after =~ may hold ( ) and | */
    if (cond && !w && plain(toks[toks.length - 1]) === '=~') {
      const m = s.slice(i).match(/^[^\s"'$\\]+/);
      if (m) {
        add(m[0], '');
        i += m[0].length;
        continue;
      }
    }
    const m = s.slice(i, i + 4).match(OPS);
    if (m && !(/^\d/.test(m[1]) && w)) {
      const op = m[1];
      push();
      i += op.length;
      if (op === '<' && /^\s*<\(/.test(s.slice(i))) {
        const a = s.indexOf('(', i),
          e = end(s, a);
        toks.push({ op: '<<<', line }, { w: [{ t: '$' + s.slice(a, e), q: 'd' }], line });
        i = e;
      } else if (op === '<<' || op === '<<-') {
        const d = s.slice(i).match(/^[ \t]*(["']?)(\w+)\1/);
        if (!d) throw new ShErr("syntax error near unexpected token `newline'", 2);
        const tok = { w: [], line };
        docs.push({ tok, stop: d[2], raw: !!d[1], tabs: op === '<<-' });
        toks.push({ op: '<<', line }, tok);
        i += d[0].length;
      } else toks.push({ op: { '1>': '>', '1>>': '>>', '1>&2': '>&2' }[op] || op, line });
      continue;
    }
    add(ch, '');
    i++;
  }
  push();
  if (docs.length) throw Object.assign(new ShErr(`here-document wants "${docs[0].stop}"`, 2), { incomplete: true });
  return toks;
}
/* the text of a word without any quotes in it, or undefined */
export const plain = (t) => (t?.w?.length === 1 && t.w[0].q === '' ? t.w[0].t : undefined);

/* ---- from words to commands ---- */
const CLOSERS = ['do', 'done', 'then', 'else', 'elif', 'fi', 'esac', '}'];
const NAME = /^[A-Za-z_]\w*$/;
class Reader {
  constructor(toks) {
    this.T = toks;
    this.i = 0;
  }
  get t() {
    return this.T[this.i];
  }
  fail(t = this.t) {
    const line = (t || this.T[this.T.length - 1])?.line;
    if (!t) return Object.assign(new ShErr('syntax error: unexpected end of file', 2), { line, incomplete: true });
    const shown = t.nl ? 'newline' : t.op || (t.arith != null ? '((' : t.w.map((p) => p.t).join(''));
    return Object.assign(new ShErr(`syntax error near unexpected token \`${shown}'`, 2), { line });
  }
  newlines() {
    while (this.t?.op === ';') this.i++;
  }
  expect(word) {
    if (plain(this.t) !== word) throw this.fail();
    this.i++;
  }
  /* commands up to one of the words in `stop`. They go into `out` one by one, so those before a mistake still run. */
  list(stop = [], out = []) {
    let join = ';';
    for (;;) {
      this.newlines();
      if (!this.t) {
        if (stop.length) throw this.fail();
        return out;
      }
      if (stop.includes(plain(this.t) ?? this.t.op)) {
        if (!out.length) throw this.fail();
        return out;
      }
      const line = this.t.line;
      let neg = false;
      while (plain(this.t) === '!') {
        neg = !neg;
        this.i++;
      }
      const pipe = [this.command()];
      while (this.t?.op === '|') {
        this.i++;
        while (this.t?.nl) this.i++;
        if (!this.t) break;
        pipe.push(this.command());
      }
      out.push({ pipe, join, neg, line });
      const op = this.t?.op;
      if (!this.t || op === ';;') join = ';';
      else if (['&&', '||', ';', '&'].includes(op)) {
        join = op === '&' ? ';' : op;
        this.i++;
      } else throw this.fail();
    }
  }
  /* > file, < file and the like, behind a command or a whole loop */
  redirect(cmd) {
    const op = this.t.op;
    this.i++;
    if (op === '2>&1' || op === '>&2') return cmd.redir.push({ op });
    if (!this.t?.w)
      throw Object.assign(new ShErr("syntax error near unexpected token `newline'", 2), { line: this.t?.line });
    cmd.redir.push({ op, w: this.t.w });
    this.i++;
  }
  isRedir() {
    return !!this.t?.op && /[<>]/.test(this.t.op);
  }
  body(from, to) {
    this.newlines();
    this.expect(from);
    const l = this.list([to]);
    this.i++;
    return l;
  }
  command() {
    const t = this.t;
    if (!t) throw this.fail();
    const k = plain(t);
    let cmd = null;
    if (t.arith != null) {
      this.i++;
      cmd = { kind: 'arith', text: t.arith };
    } else if (CLOSERS.includes(k)) throw this.fail();
    else if (k === 'for') cmd = this.forLoop();
    else if (k === 'while' || k === 'until') {
      this.i++;
      const test = this.list(['do']);
      cmd = { kind: 'while', until: k === 'until', test, body: this.body('do', 'done') };
    } else if (k === 'if') cmd = this.condition();
    else if (k === 'case') cmd = this.choice();
    else if (k === '{') cmd = { kind: 'group', body: this.body('{', '}') };
    else if (k === '[[') {
      this.i++;
      const words = [];
      while (this.t && plain(this.t) !== ']]') {
        words.push(this.t);
        this.i++;
      }
      this.expect(']]');
      cmd = { kind: 'cond', parts: words };
    } else if (k === 'function' || /^[\w-]+\(\)\{?$/.test(k || '') || (k && plain(this.T[this.i + 1]) === '()')) {
      if (k === 'function') this.i++;
      const name = (plain(this.t) || '').replace(/\(\)\{?$/, '');
      if (!/^[\w-]+$/.test(name)) throw this.fail();
      const glued = plain(this.t).endsWith('{');
      this.i++;
      if (plain(this.t) === '()') this.i++;
      if (glued) this.T.splice(this.i, 0, { w: [{ t: '{', q: '' }], line: t.line });
      return { kind: 'function', name, body: this.body('{', '}'), redir: [], words: [] };
    }
    if (cmd) {
      Object.assign(cmd, { redir: [], words: [], line: t.line });
      while (this.isRedir()) this.redirect(cmd);
      if (this.t?.w) throw this.fail();
      return cmd;
    }
    cmd = { words: [], redir: [], line: t.line };
    for (;;) {
      if (this.t?.w) {
        cmd.words.push(this.t.w);
        this.i++;
      } else if (this.isRedir()) this.redirect(cmd);
      else break;
    }
    if (!cmd.words.length && !cmd.redir.length) throw this.fail();
    return cmd;
  }
  forLoop() {
    this.i++;
    if (this.t?.arith != null) {
      const parts = this.t.arith.split(';');
      if (parts.length !== 3) throw this.fail();
      this.i++;
      return { kind: 'count', parts, body: this.body('do', 'done') };
    }
    const name = plain(this.t);
    if (!NAME.test(name || '')) throw this.fail();
    this.i++;
    let items = null;
    while (this.t?.nl) this.i++;
    if (plain(this.t) === 'in') {
      this.i++;
      items = [];
      while (this.t?.w) items.push(this.T[this.i++].w);
      if (this.t && this.t.op !== ';') throw this.fail();
    }
    return { kind: 'for', name, items, body: this.body('do', 'done') };
  }
  condition() {
    this.i++;
    const arms = [{ test: this.list(['then']), body: null }];
    this.i++;
    for (;;) {
      arms.at(-1).body = this.list(['elif', 'else', 'fi']);
      const k = plain(this.t);
      this.i++;
      if (k === 'fi') return { kind: 'if', arms };
      if (k === 'else') {
        arms.push({ test: null, body: this.list(['fi']) });
        this.i++;
        return { kind: 'if', arms };
      }
      arms.push({ test: this.list(['then']), body: null });
      this.i++;
    }
  }
  choice() {
    this.i++;
    const subject = this.t?.w;
    if (!subject) throw this.fail();
    this.i++;
    this.newlines();
    this.expect('in');
    const arms = [];
    for (;;) {
      this.newlines();
      if (plain(this.t) === 'esac') {
        this.i++;
        return { kind: 'case', subject, arms };
      }
      const pats = [];
      for (;;) {
        if (!this.t?.w) throw this.fail();
        const w = this.t.w.map((p) => ({ ...p })),
          last = w[w.length - 1];
        if (!pats.length && !w[0].q && w[0].t[0] === '(') w[0].t = w[0].t.slice(1);
        const closes = last.q === '' && last.t.endsWith(')');
        if (closes) last.t = last.t.slice(0, -1);
        pats.push(w);
        this.i++;
        if (closes) break;
        if (this.t?.op !== '|') throw this.fail();
        this.i++;
      }
      this.newlines();
      const body = this.t?.op === ';;' || plain(this.t) === 'esac' ? [] : this.list([';;', 'esac']);
      if (this.t?.op === ';;') this.i++;
      arms.push({ pats, body });
    }
  }
}
/* -> { list, err }: what can be run, and the mistake that stopped the reading */
export function program(text) {
  const toks = [],
    list = [];
  let err = null;
  try {
    lex(text, toks);
  } catch (e) {
    if (!(e instanceof ShErr)) throw e;
    err = e;
  }
  /* a broken quote spoils the line it is on, and everything after it */
  if (err) {
    const from = toks.at(-1)?.line;
    err.line ??= from || 1;
    if (!err.incomplete) while (toks.length && toks.at(-1).line === from && !toks.at(-1).nl) toks.pop();
  }
  try {
    new Reader(toks).list([], list);
  } catch (e) {
    if (!(e instanceof ShErr)) throw e;
    if (!err || !e.incomplete) err = e;
  }
  return { list, err };
}
/* true while a loop, a condition or a << block still waits for its end */
export const unfinished = (text) => !!program(text).err?.incomplete;
/* for the editor: null, or what is wrong and where */
export function mistake(text) {
  const { err } = program(text);
  return err && { line: err.line || 1, text: err.message };
}

/* ---- {1..9} and {a,b} ---- */
export function braces(parts) {
  for (let k = 0; k < parts.length; k++) {
    if (parts[k].q !== '') continue;
    const t = parts[k].t,
      m = [...t.matchAll(/\{([^{}]*)\}/g)].find(
        (x) => t[x.index - 1] !== '$' && /,|^(-?\d+|[a-z])\.\.(-?\d+|[a-z])$/i.test(x[1]),
      );
    if (!m) continue;
    const r = m[1].match(/^(-?\d+|[a-z])\.\.(-?\d+|[a-z])$/i);
    let items;
    if (r) {
      const num = /\d/.test(r[1]) && /\d/.test(r[2]),
        a = num ? +r[1] : r[1].charCodeAt(0),
        b = num ? +r[2] : r[2].charCodeAt(0);
      if (Math.abs(b - a) > 70000) throw new ShErr('that range is too long for this lab');
      const wide = num && /^-?0\d/.test(r[1] + ' ') ? r[1].length : 0;
      items = Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => {
        const n = a < b ? a + i : a - i;
        return num ? String(n).padStart(wide, '0') : String.fromCharCode(n);
      });
    } else items = m[1].split(',');
    return items.flatMap((it) =>
      braces([
        ...parts.slice(0, k),
        { t: t.slice(0, m.index) + it + t.slice(m.index + m[0].length), q: '' },
        ...parts.slice(k + 1),
      ]),
    );
  }
  return [parts];
}

/* ---- patterns with * ? and [ ] ---- */
export const pattern = (p) =>
  p
    .replace(/[.+^${}()|\\]/g, '\\$&')
    .replace(/\[!/g, '[^')
    .replace(/\*/g, '[\\s\\S]*')
    .replace(/\?/g, '[\\s\\S]');
export function like(s, p) {
  try {
    return new RegExp(`^${pattern(p)}$`).test(s);
  } catch {
    return s === p;
  }
}

/* ---- whole numbers: $(( )) and (( )) ---- */
const LEVELS = [
  ['||'],
  ['&&'],
  ['|'],
  ['^'],
  ['&'],
  ['==', '!='],
  ['<=', '>=', '<', '>'],
  ['<<', '>>'],
  ['+', '-'],
  ['*', '/', '%'],
  ['**'],
];
export function arith(text, env) {
  const T = text.match(/\d+|[A-Za-z_]\w*|\+\+|--|\*\*|<<|>>|[-+*/%]=|[=!<>]=|&&|\|\||[-+*/%<>=!()?:&|^~]|\S/g) || [];
  let i = 0;
  const bad = () => new ShErr(`${text.trim()}: syntax error: this is not a calculation`);
  const val = (n) => {
    const v = String(env[n] ?? '').trim();
    return /^[-+]?\d+$/.test(v) ? +v : 0;
  };
  const isName = (t) => /^[A-Za-z_]\w*$/.test(t || '');
  const set = (n, v) => {
    env[n] = String(v);
    return v;
  };
  const atom = () => {
    const t = T[i++];
    if (t === '(') {
      const v = full();
      if (T[i++] !== ')') throw bad();
      return v;
    }
    if (t === '-') return -atom();
    if (t === '+') return atom();
    if (t === '!') return atom() ? 0 : 1;
    if (t === '~') return ~atom();
    if ((t === '++' || t === '--') && isName(T[i])) {
      const n = T[i++];
      return set(n, val(n) + (t === '++' ? 1 : -1));
    }
    if (/^\d+$/.test(t || '')) return +t;
    if (!isName(t)) throw bad();
    if (T[i] === '++' || T[i] === '--') {
      const v = val(t);
      set(t, v + (T[i++] === '++' ? 1 : -1));
      return v;
    }
    return val(t);
  };
  const calc = (op, a, b) => {
    if ((op === '/' || op === '%') && !b) throw new ShErr(`${text.trim()}: division by 0`);
    return {
      '||': () => +!!(a || b),
      '&&': () => +!!(a && b),
      '|': () => a | b,
      '^': () => a ^ b,
      '&': () => a & b,
      '==': () => +(a === b),
      '!=': () => +(a !== b),
      '<=': () => +(a <= b),
      '>=': () => +(a >= b),
      '<': () => +(a < b),
      '>': () => +(a > b),
      '<<': () => a << b,
      '>>': () => a >> b,
      '+': () => a + b,
      '-': () => a - b,
      '*': () => a * b,
      '/': () => Math.trunc(a / b),
      '%': () => a % b,
      '**': () => a ** b,
    }[op]();
  };
  const level = (k) => {
    if (k === LEVELS.length) return atom();
    let a = level(k + 1);
    while (LEVELS[k].includes(T[i])) {
      const op = T[i++];
      a = calc(op, a, level(k + 1));
    }
    return a;
  };
  function full() {
    const op = T[i + 1];
    if (isName(T[i]) && /^[-+*/%]?=$/.test(op || '')) {
      const n = T[i];
      i += 2;
      const v = full();
      return set(n, op === '=' ? v : calc(op[0], val(n), v));
    }
    const a = level(0);
    if (T[i] !== '?') return a;
    i++;
    const yes = full();
    if (T[i++] !== ':') throw bad();
    const no = full();
    return a ? yes : no;
  }
  if (!T.length) return 0;
  const v = full();
  if (i < T.length) throw bad();
  return v || 0;
}
