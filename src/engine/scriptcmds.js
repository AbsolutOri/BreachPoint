/* The commands that scripts are made of. The language itself is in syntax.js and shell.js. */
export function installScript({ def, opt, E }) {
  const B = { builtin: 1 };
  const level = (x) => {
    const n = x.args[0] == null ? 1 : +x.args[0];
    if (!(n >= 1)) throw E(`${x.name}: ${x.args[0]}: loop count out of range`);
    return n;
  };
  def('break', (x) => x.jump('break', level(x)), B);
  def('continue', (x) => x.jump('continue', level(x)), B);
  def('return', (x) => x.jump('return', x.args[0] == null ? x.sh.last : +x.args[0] & 255), B);
  def(':', () => 0, B);
  def(
    'test [',
    (x) => {
      const a = [...x.args];
      if (x.name === '[' && a.pop() !== ']') throw E("[: missing `]'", 2);
      try {
        return x.sh.holds(a) ? 0 : 1;
      } catch (e) {
        e.message = `${x.sh.who}: ${e.message}`;
        throw e;
      }
    },
    B,
  );
  def(
    'shift',
    (x) => {
      const a = x.sh.f.args || [],
        n = +(x.args[0] ?? 1);
      if (n > a.length) return 1;
      x.sh.f.args = a.slice(n);
    },
    B,
  );
  def(
    'local',
    (x) => {
      const { kept, env } = x.sh.f;
      if (!kept) throw E('local: can only be used in a function');
      for (const a of x.args) {
        const [k, v] = a.split(/=(.*)/s);
        if (!kept.has(k)) kept.set(k, env[k]);
        x.sh.set(k, v ?? '');
      }
    },
    B,
  );
  def(
    'unset',
    (x) => {
      for (const k of x.args) {
        delete x.sh.f.env[k];
        if (x.sh.f.funcs) delete x.sh.f.funcs[k];
      }
    },
    B,
  );
  def(
    'set',
    (x) => {
      const f = x.sh.f;
      for (const [i, a] of x.args.entries()) {
        if (a === '--') {
          f.args = x.args.slice(i + 1);
          break;
        }
        const on = a[0] === '-';
        if (!/^[-+]\w+$/.test(a)) continue;
        /* -e would end your login at the first mistake, so it counts in scripts only */
        if (a.includes('e') && f.file) f.strict = on;
        if (a.includes('x')) f.trace = on;
      }
    },
    B,
  );
  def(
    'read',
    async (x) => {
      const { f, _ } = opt(x.args, 'p t n d');
      let line;
      const from = x.stdin != null ? { s: x.stdin } : x.io.input;
      if (from) {
        if (!from.s) return 1;
        const e = from.s.indexOf('\n');
        line = e < 0 ? from.s : from.s.slice(0, e);
        from.s = e < 0 ? '' : from.s.slice(e + 1);
      } else line = await x.prompt(typeof f.p === 'string' ? f.p : '', !!f.s);
      if (line == null) return 1;
      const names = _.length ? _ : ['REPLY'],
        ifs = x.sh.f.env.IFS ?? ' \t\n',
        soft = !ifs.trim();
      if (!ifs) {
        x.sh.set(names[0], line);
        return 0;
      }
      if (soft) line = line.trim();
      names.forEach((n, i) => {
        if (i === names.length - 1) return x.sh.set(n, line);
        let e = [...line].findIndex((ch) => ifs.includes(ch));
        if (e < 0) e = line.length;
        x.sh.set(n, line.slice(0, e));
        line = line.slice(e + 1);
        if (soft) line = line.trimStart();
      });
    },
    B,
  );
  def(
    'source .',
    (x) => {
      if (!x.args[0]) throw E(`${x.name}: give a file name`);
      return x.sh.exec(x.read(x.args[0]), { ...x.io, out: x.out, err: x.err, nested: true });
    },
    B,
  );
  /* everything here runs in the foreground, so there is never anything to wait for */
  def('wait', () => 0, B);
  def('sleep', async (x) => {
    const m = (x.args[0] || '').match(/^(\d+\.?\d*|\.\d+)([smh]?)$/);
    if (!m) throw E(x.args[0] ? `sleep: invalid time interval '${x.args[0]}'` : 'sleep: missing operand');
    await x.sleep(m[1] * { '': 1, s: 1, m: 60, h: 3600 }[m[2]] * 1000);
    x.sh.steps = 0;
  });
  def('basename', (x) => {
    if (!x.args[0]) throw E('basename: missing operand');
    let n = x.args[0].replace(/\/+$/, '').replace(/.*\//, '') || '/';
    if (x.args[1] && n !== x.args[1] && n.endsWith(x.args[1])) n = n.slice(0, -x.args[1].length);
    x.out(n + '\n');
  });
  def('dirname', (x) => {
    if (!x.args[0]) throw E('dirname: missing operand');
    const p = x.args[0].replace(/\/+$/, '');
    x.out((p.includes('/') ? p.replace(/\/[^/]*$/, '') || '/' : '.') + '\n');
  });
  def('seq', (x) => {
    const wide = x.args[0] === '-w',
      a = x.args.slice(+wide);
    if (!a.length || a.length > 3 || a.some((v) => !/^-?\d+$/.test(v))) throw E('usage: seq FIRST LAST');
    const [from, step, to] = a.length === 1 ? [1, 1, +a[0]] : a.length === 2 ? [+a[0], 1, +a[1]] : a.map(Number);
    if (!step) throw E('seq: the step cannot be 0');
    if (Math.abs((to - from) / step) > 70000) throw E('seq: that is too long for this lab');
    const out = [];
    for (let n = from; step > 0 ? n <= to : n >= to; n += step) out.push(String(n));
    const w = wide ? Math.max(...out.map((s) => s.length)) : 0;
    if (out.length) x.out(out.map((s) => s.padStart(w, '0')).join('\n') + '\n');
  });
}
