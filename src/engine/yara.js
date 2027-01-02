/* A small YARA: text, hex and regex strings, and the conditions people really use. Works on one string per file,
   one character per byte. */
export class RuleError extends Error {
  constructor(line, msg) {
    super(msg);
    this.line = line;
  }
}

const TOKEN =
  /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|(?<str>"(?:\\.|[^"\\\n])*")|(?<hex>\{[\s0-9a-fA-F?]+\})|(?<re>\/(?:\\.|[^/\\\n])+\/[is]*)|(?<var>[$#@][\w*]*)|(?<num>0x[0-9a-fA-F]+|\d+(?:KB|MB)?)|(?<word>[A-Za-z_]\w*)|(?<op>==|!=|<=|>=|[<>=:(){},*])/gy;

function tokens(src) {
  const T = [];
  let line = 1;
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const at = TOKEN.lastIndex,
      m = TOKEN.exec(src);
    if (!m) throw new RuleError(line, src[at] === '"' ? 'unterminated string' : `unexpected character '${src[at]}'`);
    const k = Object.keys(m.groups).find((g) => m.groups[g] != null);
    if (k) T.push({ k, v: m[0], line });
    line += m[0].split('\n').length - 1;
  }
  T.push({ k: 'end', v: 'end of file', line });
  return T;
}

const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const unquote = (s) =>
  s
    .slice(1, -1)
    .replace(/\\(x[0-9a-fA-F]{2}|.)/g, (_, c) =>
      c[0] === 'x' && c.length === 3
        ? String.fromCharCode(parseInt(c.slice(1), 16))
        : { n: '\n', t: '\t', r: '\r' }[c] || c,
    );

/* the source of one or more rules -> [{ name, strings: [{ id, re }], test }] */
export function parseRules(src) {
  const T = tokens(src);
  let i = 0;
  const peek = () => T[i],
    bad = (t = peek(), want = '') => {
      throw new RuleError(t.line, `syntax error, unexpected ${t.v}${want ? `, expecting ${want}` : ''}`);
    },
    is = (v) => peek().v === v && peek().k !== 'str',
    take = (v) => (is(v) ? T[i++] : null),
    need = (v) => take(v) || bad(peek(), v),
    kind = (k, want) => (peek().k === k ? T[i++] : bad(peek(), want));
  const size = (v) => (/KB$/.test(v) ? parseInt(v) * 1024 : /MB$/.test(v) ? parseInt(v) * 1048576 : Number(v));
  const compare = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b };
  compare['<='] = (a, b) => a <= b;
  compare['>='] = (a, b) => a >= b;

  function rule() {
    while (is('private') || is('global')) i++;
    need('rule');
    const name = kind('word', 'a name for the rule').v,
      strings = [],
      used = new Set();
    if (take(':')) while (peek().k === 'word') i++;
    need('{');
    if (take('meta')) {
      need(':');
      while (peek().k === 'word' && !is('strings') && !is('condition')) {
        i++;
        need('=');
        if (!['str', 'num', 'word'].includes(peek().k)) bad();
        i++;
      }
    }
    if (take('strings')) {
      need(':');
      while (peek().k === 'var') {
        const id = T[i++];
        if (strings.some((s) => s.id === id.v) && id.v !== '$')
          throw new RuleError(id.line, `duplicated string identifier "${id.v}"`);
        need('=');
        const t = T[i++];
        let body,
          flags = 'g';
        if (t.k === 'str') body = literal(unquote(t.v));
        else if (t.k === 'hex')
          body = (t.v.replace(/[{}\s]/g, '').match(/../g) || [])
            .map((h) =>
              h === '??'
                ? '[\\s\\S]'
                : h.includes('?')
                  ? `[${Array.from({ length: 16 }, (_, n) => '\\x' + h.replace('?', n.toString(16))).join('')}]`
                  : '\\x' + h,
            )
            .join('');
        else if (t.k === 're') {
          const end = t.v.lastIndexOf('/');
          body = t.v.slice(1, end);
          flags += t.v.slice(end + 1);
        } else bad(t, 'a text in quotes, bytes in { } or a pattern in / /');
        if (!body) throw new RuleError(t.line, `empty string "${id.v}"`);
        while (peek().k === 'word' && ['nocase', 'ascii', 'wide', 'fullword', 'private'].includes(peek().v)) {
          const mod = T[i++].v;
          if (mod === 'nocase') flags += 'i';
          if (mod === 'fullword') body = `(?<![A-Za-z0-9])(?:${body})(?![A-Za-z0-9])`;
        }
        try {
          strings.push({ id: id.v, line: id.line, re: new RegExp(body, [...new Set(flags)].join('')) });
        } catch {
          throw new RuleError(t.line, `invalid regular expression in "${id.v}"`);
        }
      }
    }
    need('condition');
    need(':');

    const known = (t) => {
      const id = '$' + t.v.slice(1),
        k = strings.findIndex((s) => s.id === id);
      if (k < 0) throw new RuleError(t.line, `undefined string "${id}"`);
      used.add(k);
      return k;
    };
    /* "of them" or "of ($a, $b*)": the numbers of the strings that are meant */
    const group = () => {
      need('of');
      if (take('them')) {
        strings.forEach((_, k) => used.add(k));
        return strings.map((_, k) => k);
      }
      need('(');
      const out = [];
      do {
        const t = kind('var', '$'),
          star = t.v.endsWith('*');
        const hit = strings.flatMap((s, k) => (star && s.id.startsWith(t.v.slice(0, -1)) ? [k] : []));
        if (star && !hit.length) throw new RuleError(t.line, `undefined string "${t.v}"`);
        out.push(...(star ? hit : [known(t)]));
      } while (take(','));
      need(')');
      out.forEach((k) => used.add(k));
      return out;
    };
    const value = () => {
      const t = peek();
      if (t.k === 'num') {
        i++;
        return () => size(t.v);
      }
      if (take('filesize')) return (f) => f.s.length;
      if (t.k === 'var' && t.v[0] === '#') {
        i++;
        const k = known(t);
        return (f) => f.hits(k).length;
      }
      const m = t.v.match(/^uint(8|16|32)(be)?$/);
      if (m) {
        i++;
        need('(');
        const at = value();
        need(')');
        return (f) => {
          const n = m[1] / 8,
            b = [...f.s.slice(at(f), at(f) + n)].map((c) => c.charCodeAt(0) & 255);
          if (b.length < n) return NaN;
          return (m[2] ? b : b.reverse()).reduce((a, x) => a * 256 + x, 0);
        };
      }
      return bad(t);
    };
    const atom = () => {
      const t = peek();
      if (take('not')) {
        const e = atom();
        return (f) => !e(f);
      }
      if (take('(')) {
        const e = either();
        need(')');
        return e;
      }
      if (take('true')) return () => true;
      if (take('false')) return () => false;
      if (is('any') || is('all') || is('none')) {
        const q = T[i++].v,
          g = group();
        return (f) => {
          const n = g.filter((k) => f.hits(k).length).length;
          return q === 'any' ? n > 0 : q === 'all' ? n === g.length : n === 0;
        };
      }
      if (t.k === 'num' && T[i + 1].v === 'of') {
        i++;
        const g = group();
        return (f) => g.filter((k) => f.hits(k).length).length >= size(t.v);
      }
      if (t.k === 'var' && t.v[0] === '$') {
        i++;
        const k = known(t);
        if (take('at')) {
          const at = value();
          return (f) => f.hits(k).includes(at(f));
        }
        return (f) => f.hits(k).length > 0;
      }
      const a = value(),
        op = T[i++];
      if (!compare[op.v]) bad(op, 'a comparison such as ==');
      const b = value();
      return (f) => compare[op.v](a(f), b(f));
    };
    const both = () => {
      let e = atom();
      while (take('and')) {
        const a = e,
          b = atom();
        e = (f) => a(f) && b(f);
      }
      return e;
    };
    function either() {
      let e = both();
      while (take('or')) {
        const a = e,
          b = both();
        e = (f) => a(f) || b(f);
      }
      return e;
    }
    const test = either();
    need('}');
    const idle = strings.find((s, k) => !used.has(k));
    if (idle) throw new RuleError(idle.line, `unreferenced string "${idle.id}"`);
    return { name, strings, test };
  }

  while (peek().k === 'word' && take('import')) kind('str', 'the name of a module');
  const R = [];
  while (peek().k !== 'end') {
    const at = peek().line,
      r = rule();
    if (R.some((q) => q.name === r.name)) throw new RuleError(at, `duplicated identifier "${r.name}"`);
    R.push(r);
  }
  if (!R.length) throw new RuleError(1, 'there is no rule in this file');
  return R;
}

/* which rules fit this file -> [{ name, hits: [{ at, id, text }] }] */
export function scan(rules, s) {
  return rules.flatMap((r) => {
    const memo = [],
      hits = (k) => (memo[k] ??= [...s.matchAll(r.strings[k].re)].map((m) => m.index));
    if (!r.test({ s, hits })) return [];
    return [
      {
        name: r.name,
        hits: r.strings.flatMap((q) =>
          [...s.matchAll(q.re)].map((m) => ({ at: m.index, id: q.id, text: m[0].slice(0, 60) })),
        ),
      },
    ];
  });
}
/* does any rule in this source fit? false for a source with mistakes in it */
export function fits(src, s) {
  try {
    return scan(parseRules(src), s).length > 0;
  } catch {
    return false;
  }
}
