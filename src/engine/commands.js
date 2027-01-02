import { ShErr } from './shell.js';
import { modeStr, norm, dirname, basename } from './fs.js';
import {
  c,
  DESKTOP,
  pad,
  lpad,
  md5,
  sha1,
  sha256,
  sha512,
  b64e,
  b64d,
  lsDate,
  syslogDate,
  hms,
  isIp,
  net24,
  inCidr,
  rand,
  enc,
  strip,
} from './util.js';
import { MAN } from './man.js';
import { installNet } from './netcmds.js';
import { cidr } from './net.js';
import { installPurple } from './purple.js';
import { installMail } from './mail.js';
import { installScript } from './scriptcmds.js';
import { installWifi, WIFI_BIN } from './wifi.js';
import { installForensics, FORENSIC_BIN, isBinary } from './forensics.js';
import { installMalware, MALWARE_BIN } from './malware.js';
import { describe } from './disk.js';

export const COMMANDS = {};
const def = (names, run, o = {}) =>
  names.split(' ').forEach((n) => {
    COMMANDS[n] = { run, ...o };
  });
const E = (m, code) => new ShErr(m, code);
/* getopt: `val` lists flags that take a value */
function opt(args, val = '') {
  const V = new Set(val.split(' ')),
    f = {},
    _ = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') {
      _.push(...args.slice(i + 1));
      break;
    }
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      f[k] = v ?? (V.has(k) ? args[++i] : true);
    } else if (a.length > 1 && a[0] === '-') {
      if (V.has(a.slice(1))) {
        f[a.slice(1)] = args[++i];
        continue;
      }
      for (let j = 1; j < a.length; j++) {
        if (V.has(a[j])) {
          f[a[j]] = a.slice(j + 1) || args[++i];
          break;
        }
        f[a[j]] = true;
      }
    } else _.push(a);
  }
  return { f, _ };
}
const lines = (s) => {
  const a = s.split('\n');
  if (a[a.length - 1] === '') a.pop();
  return a;
};
const bre = (s) => s.replace(/\\([|+?(){}])|([|+?(){}])/g, (_, a, b) => (a ? a : '\\' + b));
const rx = (s, fl) => {
  try {
    return new RegExp(
      s
        .replace(/\[\[:digit:\]\]/g, '\\d')
        .replace(/\[\[:space:\]\]/g, '\\s')
        .replace(/\[\[:alpha:\]\]/g, '[A-Za-z]'),
      fl,
    );
  } catch {
    throw E(`invalid regular expression: ${s}`);
  }
};

/* ================= shell builtins ================= */
def(
  'cd',
  (x) => {
    const p = x.args[0] === '-' ? x.sh.f.old || x.sh.f.cwd : x.path(x.args[0] || '~'),
      n = x.fs.get(p);
    if (!n) throw E(`bash: cd: ${x.args[0] || p}: No such file or directory`);
    if (n.type !== 'd') throw E(`bash: cd: ${x.args[0]}: Not a directory`);
    if (!x.fs.can(x.u, p, 'x')) throw E(`bash: cd: ${x.args[0] || p}: Permission denied`);
    x.sh.f.old = x.sh.f.cwd;
    x.sh.f.cwd = p;
    if (x.args[0] === '-') x.out(p + '\n');
  },
  { builtin: 1 },
);
def('pwd', (x) => x.out(x.sh.f.cwd + '\n'), { builtin: 1 });
def(
  'echo',
  (x) => {
    let a = x.args,
      n = false,
      e = false;
    while (/^-[ne]+$/.test(a[0] || '')) {
      n ||= a[0].includes('n');
      e ||= a[0].includes('e');
      a = a.slice(1);
    }
    let s = a.join(' ');
    if (e) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    x.out(s + (n ? '' : '\n'));
  },
  { builtin: 1 },
);
def(
  'printf',
  (x) => {
    let [fmt, ...a] = x.args;
    if (fmt == null) throw E('printf: usage: printf format [arguments]');
    fmt = fmt.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    let i = 0;
    const once = () =>
      fmt.replace(/%%|%(-?)(0?)(\d*)[.\d]*([sdxi])/g, (m, left, zero, wide, k) => {
        if (m === '%%') return '%';
        const v = a[i++] ?? '',
          t = k === 's' ? v : k === 'x' ? (parseInt(v) || 0).toString(16) : String(parseInt(v) || 0);
        return left ? t.padEnd(+wide) : t.padStart(+wide, zero ? '0' : ' ');
      });
    /* the format is used again until every word is printed */
    do {
      const at = i;
      x.out(once());
      if (i === at) break;
    } while (i < a.length);
  },
  { builtin: 1 },
);
def(
  'export',
  (x) => {
    for (const a of x.args) {
      const [k, v] = a.split(/=(.*)/s);
      x.sh.set(k, v ?? x.sh.f.env[k] ?? '');
    }
  },
  { builtin: 1 },
);
def(
  'env',
  (x) =>
    x.out(
      Object.entries(x.sh.f.env)
        .map((e) => e.join('='))
        .join('\n') + '\n',
    ),
  { builtin: 1 },
);
def('history', (x) => x.out(x.sh.hist.map((l, i) => `${lpad(i + 1, 5)}  ${l}`).join('\n') + '\n'), { builtin: 1 });
def(
  'exit logout',
  (x) => {
    if (x.sh.f.file || x.sh.f.inner) x.jump('exit', x.args[0] == null ? x.sh.last : +x.args[0] & 255);
    if (x.sh.frames.length > 1) {
      const f = x.sh.frames.pop();
      if (f.pid) {
        f.h.procs = f.h.procs.filter((p) => p.pid !== f.pid);
        f.h.conns = f.h.conns.filter((k) => k.pid !== f.pid);
        f.h.sessions = f.h.sessions.filter((k) => k.pid !== f.pid);
      }
      if (f.via === 'ssh') x.out(`logout\nConnection to ${f.h.name} closed.\n`);
    } else x.out(c.dim('This is your base shell. Close the window to end it.\n'));
  },
  { builtin: 1 },
);
def('clear', (x) => x.io.clear?.(), { builtin: 1 });
def('true', () => 0, { builtin: 1 });
def('false', () => 1, { builtin: 1 });
def(
  'type which',
  (x) => {
    let r = 0;
    for (const a of x.args) {
      if (COMMANDS[a]?.builtin) x.out(`${a}: shell builtin\n`);
      else if (x.fs.get('/usr/bin/' + a)) x.out(`/usr/bin/${a}\n`);
      else {
        x.err(`${a} not found\n`);
        r = 1;
      }
    }
    return r;
  },
  { builtin: 1 },
);
def(
  'for while until if case function',
  (x) => {
    throw E(`${x.name}: this word starts a block. man ${x.name} shows its parts`, 2);
  },
  { builtin: 1 },
);
def(
  'help',
  (x) => {
    const g = {};
    for (const [k, v] of Object.entries(MAN))
      if (COMMANDS[k] && (COMMANDS[k].builtin || x.fs.get('/usr/bin/' + k))) (g[v.g] ??= []).push(k);
    x.out('Commands on this machine. ' + c.dim('Use "man <command>" for usage and examples.') + '\n\n');
    for (const [k, v] of Object.entries(g)) x.out(`${c.blue(pad(k, 14))}${v.sort().join('  ')}\n`);
  },
  { builtin: 1 },
);
def(
  'man',
  (x) => {
    const m = MAN[x.args[0]];
    if (!m) throw E(x.args[0] ? `No manual entry for ${x.args[0]}` : 'What manual page do you want? Try: man nmap', 16);
    x.out(
      `${c.bold('NAME')}\n    ${x.args[0]} - ${m.d}\n\n${c.bold('USAGE')}\n    ${m.u}\n\n${m.o ? `${c.bold('OPTIONS')}\n${m.o.map((l) => '    ' + l).join('\n')}\n\n` : ''}${c.bold('EXAMPLES')}\n${m.e.map((l) => '    ' + c.cyan(l)).join('\n')}\n`,
    );
  },
  { builtin: 1 },
);

/* ================= files ================= */
def('ls', (x) => {
  const { f, _ } = opt(x.args);
  let rc = 0,
    list = _.length ? _ : ['.'];
  if (f.R)
    list = list.flatMap((a) => {
      const p = x.path(a);
      return x.fs.get(p)?.type === 'd'
        ? x.fs
            .walk(p)
            .filter((q) => x.fs.get(q).type === 'd' && (f.a || f.A || !/\/\./.test(q.slice(p.length))))
            .map((q) => a.replace(/(.)\/$/, '$1') + q.slice(p === '/' ? 0 : p.length))
        : [a];
    });
  const multi = list.length > 1;
  for (const a of list) {
    const p = x.path(a),
      n = x.fs.get(p);
    if (!n) {
      x.err(`ls: cannot access '${a}': No such file or directory\n`);
      rc = 2;
      continue;
    }
    let rows;
    if (n.type === 'd' && !f.d) {
      if (!x.fs.can(x.u, p, 'r')) {
        x.err(`ls: cannot open directory '${a}': Permission denied\n`);
        rc = 2;
        continue;
      }
      rows = x.fs
        .list(p)
        .filter((k) => f.a || f.A || k[0] !== '.')
        .map((k) => [k, x.fs.get((p === '/' ? '' : p) + '/' + k)]);
      if (f.a) rows.unshift(['.', n], ['..', x.fs.get(dirname(p)) || n]);
    } else rows = [[a, n]];
    if (f.t) rows.sort((q, r) => r[1].mtime - q[1].mtime);
    const col = ([k, m]) => (m.type === 'd' ? c.blue(k) : m.mode & 0o4000 ? c.red(k) : m.mode & 0o111 ? c.green(k) : k);
    if (multi && n.type === 'd') x.out(`${a === list[0] ? '' : '\n'}${a}:\n`);
    if (f.l) {
      if (n.type === 'd' && !f.d) x.out(`total ${rows.length * 4}\n`);
      const w = Math.max(4, ...rows.map((r) => String((r[1].content || '').length).length));
      for (const r of rows)
        x.out(
          `${modeStr(r[1])} 1 ${pad(r[1].owner, 8)} ${pad(r[1].group, 8)} ${lpad(r[1].type === 'd' ? 4096 : r[1].content.length, w)} ${lsDate(r[1].mtime)} ${col(r)}\n`,
        );
    } else if (rows.length) x.out(rows.map(col).join(x.tty && !f[1] ? '  ' : '\n') + '\n');
  }
  return rc;
});
def('cat', (x) => {
  if (!x.args.length) return x.out(x.stdin ?? '');
  const { f, _ } = opt(x.args);
  let rc = 0;
  for (const a of _) {
    try {
      let s = x.read(a);
      if (x.tty && isBinary(s)) {
        x.err(`cat: ${a}: binary data, not shown on screen (try file, strings or xxd)\n`);
        rc = 1;
        continue;
      }
      if (f.n)
        s =
          lines(s)
            .map((l, i) => `${lpad(i + 1, 6)}  ${l}`)
            .join('\n') + '\n';
      x.out(s.endsWith('\n') || !s || !x.tty ? s : s + '\n');
    } catch (e) {
      x.err(e.message + '\n');
      rc = 1;
    }
  }
  return rc;
});
def('less more', (x) => x.out(x.input(x.args)));
def('head', (x) => {
  const { f, _ } = opt(
    x.args.map((a) => a.replace(/^-(\d+)$/, '-n$1')),
    'n',
  );
  x.out(
    lines(x.input(_))
      .slice(0, +(f.n || 10))
      .join('\n') + '\n',
  );
});
def('tail', async (x) => {
  const { f, _ } = opt(
    x.args.map((a) => a.replace(/^-(\d+)$/, '-n$1').replace(/^-(\d+)f$/, '-n$1')),
    'n',
  );
  const n = String(f.n || 10);
  const L = lines(x.input(_));
  const s = n[0] === '+' ? L.slice(+n - 1) : L.slice(-n);
  if (s.length) x.out(s.join('\n') + '\n');
  if ((f.f || f.F) && _.length) {
    const p = x.path(_[0]);
    let at = x.fs.read(p).length;
    for (;;) {
      await x.sleep(300);
      const t = x.fs.read(p);
      if (t.length > at) x.out(t.slice(at));
      at = t.length;
    }
  }
});
def('grep egrep', (x) => {
  const { f, _ } = opt(x.args, 'e A B m');
  let pat = f.e ?? _.shift();
  if (pat == null) throw E('usage: grep [OPTION]... PATTERN [FILE]...', 2);
  if (f.F) pat = pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  else if (!f.E && !f.P && x.name !== 'egrep') pat = bre(pat);
  if (f.w) pat = `\\b(?:${pat})\\b`;
  if (f.x) pat = `^(?:${pat})$`;
  const re = rx(pat, 'g' + (f.i ? 'i' : ''));
  let files = _;
  if (f.r || f.R)
    files = (_.length ? _ : ['.']).flatMap((d) =>
      x.fs.walk(x.path(d)).filter((p) => x.fs.get(p).type === 'f' && x.fs.can(x.u, p, 'r')),
    );
  let hit = 0;
  const multi = (files.length > 1 || f.r) && !f.h;
  const go = (name, text) => {
    const L = lines(text);
    let n = 0,
      until = -1;
    L.forEach((l, i) => {
      re.lastIndex = 0;
      const ok = re.test(l) !== !!f.v;
      if (ok) {
        n++;
        hit++;
        until = i + +(f.A || 0);
      }
      if (f.c || f.l || f.q || (!ok && i > until)) return;
      const pre = (multi ? c.magenta(name) + ':' : '') + (f.n ? c.green(i + 1) + ':' : '');
      if (f.o && !f.v) {
        re.lastIndex = 0;
        for (const m of l.matchAll(re)) x.out(pre + m[0] + '\n');
      } else x.out(pre + (f.v || !x.tty ? l : l.replace(re, (m) => m && c.red(m))) + '\n');
    });
    if (f.c) x.out((multi ? name + ':' : '') + n + '\n');
    if (f.l && n) x.out(name + '\n');
  };
  if (!files.length) go('(stdin)', x.stdin ?? '');
  for (const p of files) {
    try {
      go(p, x.read(p));
    } catch (e) {
      x.err(e.message + '\n');
    }
  }
  return hit ? 0 : 1;
});
def('find', async (x) => {
  const a = [...x.args],
    roots = [];
  while (a.length && a[0][0] !== '-') roots.push(a.shift());
  const T = [];
  let exec = null,
    del = false;
  while (a.length) {
    const k = a.shift();
    if (['-name', '-iname', '-type', '-user', '-perm', '-mmin', '-mtime', '-maxdepth'].includes(k) && !a.length)
      throw E(`find: missing argument to \`${k}'`);
    if (k === '-name' || k === '-iname') {
      const re = new RegExp(
        '^' +
          a
            .shift()
            .replace(/[.+^${}()|[\]\\]/g, '\\$&')
            .replace(/\*/g, '.*')
            .replace(/\?/g, '.') +
          '$',
        k === '-iname' ? 'i' : '',
      );
      T.push((p) => re.test(basename(p)));
    } else if (k === '-type') {
      const t = a.shift();
      T.push((p, n) => n.type === t);
    } else if (k === '-user') {
      const t = a.shift();
      T.push((p, n) => n.owner === t);
    } else if (k === '-perm') {
      const t = a.shift(),
        all = /^[-/]/.test(t),
        s = t.replace(/^[-/]/, '');
      const m = /^[0-7]+$/.test(s) ? parseInt(s, 8) : /u[=+]s/.test(s) ? 0o4000 : /o[=+]w/.test(s) ? 2 : 0;
      T.push((p, n) => (all ? (n.mode & m) === m : n.mode === m));
    } else if (k === '-writable') T.push((p) => x.fs.can(x.u, p, 'w'));
    else if (k === '-readable') T.push((p) => x.fs.can(x.u, p, 'r'));
    else if (k === '-mmin') {
      const t = +a.shift().replace('-', '');
      T.push((p, n) => Date.now() - n.mtime < t * 60000);
    } else if (k === '-mtime') {
      const t = +a.shift().replace('-', '');
      T.push((p, n) => Date.now() - n.mtime < t * 86400000);
    } else if (k === '-delete') del = true;
    else if (k === '-exec') {
      exec = [];
      while (a.length && a[0] !== ';' && a[0] !== '+') exec.push(a.shift());
      a.shift();
    } else if (k === '-quit' || k === '-print' || k === '-ls') continue;
    else if (k === '-maxdepth') a.shift();
    else throw E(`find: unknown predicate \`${k}'`);
  }
  let rc = 0;
  for (const r of roots.length ? roots : ['.']) {
    const base = x.path(r);
    if (!x.fs.get(base)) {
      x.err(`find: '${r}': No such file or directory\n`);
      rc = 1;
      continue;
    }
    const blocked = [];
    for (const p of x.fs.walk(base)) {
      if (blocked.some((b) => p.startsWith(b + '/'))) continue;
      const n = x.fs.get(p);
      if (!n) continue;
      const show = r + p.slice(base.length) || r;
      if (n.type === 'd' && !(x.fs.can(x.u, p, 'r') && x.fs.can(x.u, p, 'x'))) {
        blocked.push(p);
        x.err(`find: '${show.replace('//', '/')}': Permission denied\n`);
      }
      if (!T.every((t) => t(p, n))) continue;
      if (exec) {
        const d = x.sh.frames.length;
        await x.call(
          exec.map((e) => e.replace('{}', p)),
          x.u.suid && exec.includes('-p') ? x.u.suid : x.u,
        );
        if (x.sh.frames.length > d) return 0;
      } else if (del) x.fs.rm(p);
      else x.out(show.replace('//', '/') + '\n');
    }
  }
  return rc;
});
def('wc', (x) => {
  const { f, _ } = opt(x.args),
    s = x.input(_),
    a = [];
  const all = !(f.l || f.w || f.c);
  if (f.l || all) a.push(lines(s).length);
  if (f.w || all) a.push(s.split(/\s+/).filter(Boolean).length);
  if (f.c || all) a.push(s.length);
  x.out(a.join(' ') + (_[0] ? ' ' + _[0] : '') + '\n');
});
def('sort', (x) => {
  const { f, _ } = opt(x.args, 'k t');
  let L = lines(x.input(_));
  const k = f.k ? parseInt(f.k) - 1 : null,
    g = (l) => (k == null ? l.trim() : l.trim().split(f.t || /\s+/)[k] || '');
  L.sort((a, b) =>
    f.n || f.h ? (parseFloat(g(a)) || 0) - (parseFloat(g(b)) || 0) : g(a) < g(b) ? -1 : g(a) > g(b) ? 1 : 0,
  );
  if (f.r) L.reverse();
  if (f.u) L = [...new Set(L)];
  if (L.length) x.out(L.join('\n') + '\n');
});
def('uniq', (x) => {
  const { f, _ } = opt(x.args),
    R = [];
  for (const l of lines(x.input(_))) {
    const z = R[R.length - 1];
    if (z && z[0] === l) z[1]++;
    else R.push([l, 1]);
  }
  const K = f.d ? R.filter((r) => r[1] > 1) : R;
  if (K.length) x.out(K.map((r) => (f.c ? `${lpad(r[1], 7)} ${r[0]}` : r[0])).join('\n') + '\n');
});
def('cut', (x) => {
  const { f, _ } = opt(x.args, 'd f c');
  const sel = (n) =>
    (f.f || f.c || '1').split(',').some((r) => {
      const [a, b] = r.split('-');
      return r.includes('-') ? n >= (+a || 1) && n <= (+b || 1e9) : n === +a;
    });
  x.out(
    lines(x.input(_))
      .map((l) =>
        f.c
          ? [...l].filter((_, i) => sel(i + 1)).join('')
          : l
              .split(f.d || '\t')
              .filter((_, i) => sel(i + 1))
              .join(f.d || '\t'),
      )
      .join('\n') + '\n',
  );
});
def('tr', (x) => {
  const { f, _ } = opt(x.args);
  const ex = (s) =>
    s.replace(/\\n/g, '\n').replace(/(.)-(.)/g, (m, a, b) => {
      let o = '';
      for (let i = a.charCodeAt(0); i <= b.charCodeAt(0); i++) o += String.fromCharCode(i);
      return o;
    });
  const a = ex(_[0] || ''),
    b = ex(_[1] || '');
  x.out(
    [...(x.stdin ?? '')]
      .map((ch) => {
        const i = a.indexOf(ch);
        return i < 0 ? ch : f.d ? '' : (b[Math.min(i, b.length - 1)] ?? ch);
      })
      .join(''),
  );
});
def('awk', (x) => {
  const { f, _ } = opt(x.args, 'F');
  const prog = _.shift();
  if (!prog) throw E("usage: awk [-F sep] 'pattern {action}' [file]", 2);
  const m = prog.trim().match(/^(.*?)\s*(?:\{([\s\S]*)\})?$/s),
    cond = m[1].trim(),
    act = (m[2] ?? 'print').trim();
  const val = (e, F, l) => {
    e = e.trim();
    if (/^".*"$/.test(e)) return e.slice(1, -1).replace(/\\t/g, '\t');
    if (e === '$0') return l;
    if (e === '$NF') return F[F.length - 1] ?? '';
    let k;
    if ((k = e.match(/^\$\(NF-(\d+)\)$/))) return F[F.length - 1 - k[1]] ?? '';
    if ((k = e.match(/^\$(\d+)$/))) return F[k[1] - 1] ?? '';
    if (e === 'NF') return F.length;
    if (/^\d+$/.test(e)) return +e;
    throw E(`awk: unsupported expression: ${e}`);
  };
  for (const l of lines(x.input(_))) {
    const F = f.F ? l.split(f.F) : l.trim().split(/\s+/);
    let ok = true,
      k;
    if (cond) {
      if ((k = cond.match(/^(?:(\$\w+)\s*~\s*)?\/(.*)\/$/))) ok = rx(k[2]).test(k[1] ? val(k[1], F, l) : l);
      else if ((k = cond.match(/^(\S+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/))) {
        const a = val(k[1], F, l),
          b = val(k[3], F, l);
        ok = { '==': a == b, '!=': a != b, '>': +a > +b, '<': +a < +b, '>=': +a >= +b, '<=': +a <= +b }[k[2]];
      } else throw E(`awk: unsupported pattern: ${cond}`);
    }
    if (!ok) continue;
    const p = act.match(/^print\s*(.*?);?$/);
    if (!p) throw E('awk: only the print action is available here');
    if (!p[1]) x.out(l + '\n');
    else
      x.out(
        p[1]
          .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          .map((g) =>
            g
              .trim()
              .split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/)
              .map((e) => val(e, F, l))
              .join(''),
          )
          .join(' ') + '\n',
      );
  }
});
def('sed', (x) => {
  const { f, _ } = opt(x.args, 'e');
  const each = x.args.flatMap((a, i) => (/^-[nrEi]*e$/.test(a) ? [x.args[i + 1]] : []));
  const prog = each.length > 1 ? each.join(';') : (f.e ?? _.shift());
  if (!prog) throw E('usage: sed [-i] SCRIPT [FILE]...');
  const ere = f.E || f.r;
  const S = [];
  for (const part of prog.split(/;(?![^/]*\/[gip]*$)/)) {
    const t = part.trim();
    let k;
    if ((k = t.match(/^(?:\/(.+?)\/)?s(.)((?:\\.|(?!\2).)*)\2((?:\\.|(?!\2).)*)\2([gip]*)$/))) {
      const re = rx(ere ? k[3] : bre(k[3]), (k[5].includes('g') ? 'g' : '') + (k[5].includes('i') ? 'i' : '')),
        to = k[4]
          .replace(/\$/g, '$$$$')
          .replace(/\\(\d)/g, '$$$1')
          .replace(/&/g, '$$&')
          .replace(/\\(.)/g, '$1'),
        g = k[1] && rx(k[1]);
      S.push((l) => (!g || g.test(l) ? l.replace(re, to) : l));
    } else if ((k = t.match(/^\/(.+)\/d$/))) {
      const re = rx(ere ? k[1] : bre(k[1]));
      S.push((l) => (re.test(l) ? null : l));
    } else if ((k = t.match(/^(\d+)(?:,(\d+))?d$/))) S.push((l, i) => (i >= +k[1] && i <= +(k[2] || k[1]) ? null : l));
    else if ((k = t.match(/^(\d+)(?:,(\d+))?p$/)) && f.n)
      S.push((l, i) => (i >= +k[1] && i <= +(k[2] || k[1]) ? l : null));
    else if ((k = t.match(/^\/(.+)\/p$/)) && f.n) {
      const re = rx(ere ? k[1] : bre(k[1]));
      S.push((l) => (re.test(l) ? l : null));
    } else throw E(`sed: unsupported expression: ${t}`);
  }
  const go = (s) =>
    lines(s)
      .map((l, i) => S.reduce((a, g) => (a === null ? null : g(a, i + 1)), l))
      .filter((l) => l !== null)
      .join('\n') + '\n';
  if (f.i) for (const p of _) x.write(p, go(x.read(p)));
  else x.out(go(x.input(_)));
});
def('tee', (x) => {
  const { f, _ } = opt(x.args);
  for (const p of _) x.write(p, (f.a && x.fs.get(x.path(p)) ? x.read(p) : '') + (x.stdin ?? ''));
  x.out(x.stdin ?? '');
});
def('mkdir', (x) => {
  const { _ } = opt(x.args);
  for (const a of _) {
    const p = x.path(a);
    if (x.fs.get(p)) throw E(`mkdir: cannot create directory '${a}': File exists`);
    if (!x.fs.canCreate(x.u, p) && !x.args.includes('-p'))
      throw E(`mkdir: cannot create directory '${a}': Permission denied`);
    x.fs.mkdirp(p, { owner: x.u.name, group: x.u.name, mtime: Date.now() });
  }
});
def('touch', (x) => {
  for (const a of x.args) x.write(a, x.fs.read(x.path(a)));
});
def('rm rmdir', (x) => {
  const { f, _ } = opt(x.args);
  for (const a of _) {
    const p = x.path(a),
      n = x.fs.get(p);
    if (!n) {
      if (f.f) continue;
      throw E(`rm: cannot remove '${a}': No such file or directory`);
    }
    if (n.type === 'd' && !f.r && !f.R && x.name === 'rm') throw E(`rm: cannot remove '${a}': Is a directory`);
    if (!x.fs.can(x.u, dirname(p), 'w')) throw E(`rm: cannot remove '${a}': Permission denied`);
    if (['/', '/usr', '/bin', '/etc', '/usr/bin'].includes(p)) throw E('rm: refusing to remove a system directory');
    x.fs.rm(p);
    x.w.emit('fs', { host: x.h.name, path: p, rm: true });
  }
});
const copy = (x, move) => {
  const { _ } = opt(x.args);
  if (_.length < 2) throw E(`${x.name}: missing file operand`);
  const dst = _.pop(),
    D = x.path(dst);
  for (const a of _) {
    const s = x.path(a),
      n = x.fs.get(s);
    if (!n) throw E(`${x.name}: cannot stat '${a}': No such file or directory`);
    const to = x.fs.get(D)?.type === 'd' ? (D === '/' ? '' : D) + '/' + basename(s) : D;
    if (!x.fs.can(x.u, s, 'r')) throw E(`${x.name}: cannot open '${a}' for reading: Permission denied`);
    if (n.type === 'd' && !move && !/r|R|a/.test(x.args.join('').match(/-\w+/)?.[0] || ''))
      throw E(`cp: -r not specified; omitting directory '${a}'`);
    if (!x.fs.canCreate(x.u, to)) throw E(`${x.name}: cannot create regular file '${to}': Permission denied`);
    for (const p of x.fs.walk(s)) {
      const m = x.fs.get(p),
        t = to + p.slice(s.length);
      if (m.type === 'd') x.fs.mkdirp(t, { owner: x.u.name });
      else
        x.fs.put(
          t,
          m.content,
          move ? { ...m, mtime: m.mtime } : { mode: m.mode & 0o777, owner: x.u.name, group: x.u.name },
        );
    }
    if (move) x.fs.rm(s);
    x.w.emit('fs', { host: x.h.name, path: to });
  }
};
def('cp', (x) => copy(x, false));
def('mv', (x) => copy(x, true));
def('chmod', (x) => {
  const { _ } = { _: x.args.filter((a) => a !== '-R') };
  const [m, ...F] = _;
  if (!F.length) throw E('chmod: missing operand');
  for (const a of F) {
    const p = x.path(a),
      n = x.fs.get(p);
    if (!n) throw E(`chmod: cannot access '${a}': No such file or directory`);
    if (x.u.uid !== 0 && n.owner !== x.u.name)
      throw E(`chmod: changing permissions of '${a}': Operation not permitted`);
    for (const q of x.args.includes('-R') ? x.fs.walk(p) : [p]) {
      const g = x.fs.get(q);
      if (/^[0-7]{3,4}$/.test(m)) g.mode = parseInt(m, 8);
      else
        for (const part of m.split(',')) {
          const k = part.match(/^([ugoa]*)([+\-=])([rwxst]*)$/);
          if (!k) throw E(`chmod: invalid mode: '${m}'`);
          const who = k[1] && !k[1].includes('a') ? k[1] : 'ugo';
          let b = 0;
          for (const w of who) {
            const s = { u: 6, g: 3, o: 0 }[w];
            for (const r of k[3]) {
              if (r === 's') b |= w === 'u' ? 0o4000 : w === 'g' ? 0o2000 : 0;
              else if (r === 't') b |= 0o1000;
              else b |= { r: 4, w: 2, x: 1 }[r] << s;
            }
          }
          if (k[2] === '+') g.mode |= b;
          else if (k[2] === '-') g.mode &= ~b;
          else {
            for (const w of who) g.mode &= ~(7 << { u: 6, g: 3, o: 0 }[w]);
            g.mode |= b;
          }
        }
    }
    x.w.emit('fs', { host: x.h.name, path: p });
  }
});
def('chown', (x) => {
  x.root();
  const [o, ...F] = x.args.filter((a) => a !== '-R');
  if (!F.length) throw E('chown: missing operand. usage: chown USER[:GROUP] FILE');
  const [u, g] = o.split(':');
  for (const a of F)
    for (const q of x.fs.walk(x.path(a))) {
      const n = x.fs.get(q);
      if (u) n.owner = u;
      if (g) n.group = g;
      x.w.emit('fs', { host: x.h.name, path: q });
    }
});
def('stat', (x) => {
  for (const a of x.args) {
    const p = x.path(a),
      n = x.fs.get(p);
    if (!n) throw E(`stat: cannot statx '${a}': No such file or directory`);
    x.out(
      `  File: ${a}\n  Size: ${(n.content || '').length}\nAccess: (${n.mode.toString(8).padStart(4, '0')}/${modeStr(n)})  Uid: (${n.owner})  Gid: (${n.group})\nModify: ${new Date(n.mtime).toISOString()}\n`,
    );
  }
});
def('file', (x) => {
  for (const a of x.args) {
    const n = x.fs.get(x.path(a));
    if (!n) {
      x.out(`${a}: cannot open (No such file or directory)\n`);
      continue;
    }
    const s = n.content || '';
    x.out(
      `${a}: ${n.type === 'd' ? 'directory' : s.startsWith('\x7fELF') ? 'ELF 64-bit LSB pie executable, x86-64, dynamically linked, stripped' : s.startsWith('MZ') ? 'PE32+ executable (GUI) x86-64, for MS Windows' : s.startsWith('#!') ? `${s.split('\n')[0].slice(2).trim()} script, ASCII text executable` : /PRIVATE KEY/.test(s) ? 'OpenSSH private key' : s.startsWith('PK') ? 'Zip archive data' : describe(s) || (s ? 'ASCII text' : 'empty')}\n`,
    );
  }
});
def('strings', (x) => {
  const { f, _ } = opt(x.args, 'n t'),
    s = x.input(_),
    hits = [...s.matchAll(new RegExp(`[\\x20-\\x7e]{${Math.max(1, +f.n || 4)},}`, 'g'))];
  x.out(hits.map((m) => (f.t ? `${lpad(m.index.toString(f.t === 'x' ? 16 : 10), 7)} ` : '') + m[0]).join('\n') + '\n');
});
def('xxd hexdump', (x) => {
  const { f, _ } = opt(x.args, 'l s'),
    from = +(f.s || 0);
  if (f.r)
    return x.out(
      (x.input(_).replace(/\s/g, '').match(/../g) || []).map((h) => String.fromCharCode(parseInt(h, 16))).join(''),
    );
  const s = x
    .input(_)
    .slice(from)
    .slice(0, +(f.l || 512));
  if (f.p) return x.out([...s].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, '0')).join('') + '\n');
  for (let i = 0; i < s.length; i += 16) {
    const k = s.slice(i, i + 16);
    x.out(
      `${(from + i).toString(16).padStart(8, '0')}: ${pad(
        [...k]
          .map((ch) => (ch.charCodeAt(0) & 255).toString(16).padStart(2, '0'))
          .join('')
          .replace(/(.{4})/g, '$1 '),
        40,
      )} ${k.replace(/[^\x20-\x7e]/g, '.')}\n`,
    );
  }
});
def('diff', (x) => {
  const F = x.args.filter((q) => q[0] !== '-');
  if (F.length < 2) throw E('diff: missing operand. usage: diff FILE1 FILE2');
  const [a, b] = F.map((p) => lines(x.read(p)));
  const A = new Set(a),
    B = new Set(b);
  let d = 0;
  a.forEach((l, i) => {
    if (!B.has(l)) {
      d = 1;
      x.out(c.red(`${i + 1}< ${l}\n`));
    }
  });
  b.forEach((l, i) => {
    if (!A.has(l)) {
      d = 1;
      x.out(c.green(`${i + 1}> ${l}\n`));
    }
  });
  return d;
});
def('nano vim vi edit', async (x) => {
  const a = x.args.find((q) => q[0] !== '-');
  if (!a) throw E(`${x.name}: give a file name, for example: ${x.name} notes.txt`);
  const p = x.path(a),
    n = x.fs.get(p);
  if (n?.type === 'd') throw E(`${a} is a directory`);
  if (n && !x.fs.can(x.u, p, 'r')) throw E(`${x.name}: ${a}: Permission denied`);
  if (n && isBinary(n.content)) throw E(`${x.name}: ${a} is binary data, not text`);
  if (!x.io.edit) throw E(`${x.name}: needs an interactive terminal`);
  x.io.edit({ host: x.h, path: p, user: x.u, fs: x.fs });
  x.out(
    c.dim(
      `Opened ${p} in the editor window.${x.fs.canCreate(x.u, p) ? '' : ' Read-only for you: use sudo to change it.'}\n`,
    ),
  );
});

/* ================= encoding, hashing, crypto ================= */
def('base64', (x) => {
  const { f, _ } = opt(x.args, 'w');
  const s = x.input(_);
  try {
    x.out(f.d || f.decode ? b64d(s) : b64e(s) + '\n');
  } catch {
    throw E('base64: invalid input');
  }
});
const HF = { md5sum: md5, sha1sum: sha1, sha256sum: sha256, sha512sum: sha512 };
for (const k in HF)
  def(k, (x) => {
    const { f, _ } = opt(x.args);
    if (f.c) {
      let bad = 0,
        gone = 0;
      for (const l of lines(x.input(_))) {
        const [h, p] = l.split(/\s+\*?/);
        if (!p) {
          gone++;
          x.err(`${k}: this line has no checksum and file name: ${l.slice(0, 40)}\n`);
          continue;
        }
        let ok = false;
        try {
          ok = HF[k](x.read(p)) === h;
        } catch (e) {
          if (!e?.message) throw e;
          gone++;
          x.err(`${k}: ${e.message.replace(/^[^:]*: /, '')}\n`);
          x.out(`${p}: ${c.red('FAILED')} open or read\n`);
          continue;
        }
        if (!ok) bad++;
        x.out(`${p}: ${ok ? c.green('OK') : c.red('FAILED')}\n`);
      }
      if (bad) x.err(`${k}: WARNING: ${bad} computed checksum(s) did NOT match\n`);
      if (gone) x.err(`${k}: WARNING: ${gone} listed file${gone > 1 ? 's' : ''} could not be read\n`);
      return bad || gone ? 1 : 0;
    }
    if (!_.length) return x.out(`${HF[k](x.stdin ?? '')}  -\n`);
    for (const p of _) x.out(`${HF[k](x.read(p))}  ${p}\n`);
  });
def('hashid', (x) => {
  const h = (x.args[0] || x.stdin || '').trim();
  const t = h.startsWith('$sim$')
    ? ['Lab shadow hash (salted SHA-256, john format: simshadow)']
    : /^\$2[aby]\$/.test(h)
      ? ['bcrypt']
      : /^[a-f0-9]{32}$/i.test(h)
        ? ['MD5', 'NTLM', 'MD4']
        : /^[a-f0-9]{40}$/i.test(h)
          ? ['SHA-1']
          : /^[a-f0-9]{64}$/i.test(h)
            ? ['SHA-256']
            : /^[a-f0-9]{128}$/i.test(h)
              ? ['SHA-512']
              : null;
  x.out(t ? `Analyzing '${h}'\n${t.map((q) => `[+] ${q}`).join('\n')}\n` : 'Unknown hash format\n');
});
def('openssl', async (x) => {
  const [sub, ...r] = x.args;
  const V = 'in out pass iter';
  const f = {};
  const _ = [];
  for (let i = 0; i < r.length; i++) {
    const k = r[i].replace(/^-/, '');
    if (r[i][0] === '-' && V.split(' ').includes(k)) f[k] = r[++i];
    else if (r[i][0] === '-') f[k] = true;
    else _.push(r[i]);
  }
  if (sub === 'rand') {
    const n = +(_[0] || 16);
    if (!(Number.isInteger(n) && n > 0 && n <= 65536)) throw E('openssl: rand gives 1 to 65536 bytes here');
    const b = crypto.getRandomValues(new Uint8Array(n));
    return x.out(
      (f.base64 ? btoa(String.fromCharCode(...b)) : [...b].map((q) => q.toString(16).padStart(2, '0')).join('')) + '\n',
    );
  }
  if (sub === 'dgst') return x.out(`SHA2-256(${_[0] || 'stdin'})= ${sha256(x.input(_))}\n`);
  if (sub === 'enc') {
    if (!f['aes-256-cbc']) throw E('openssl: this lab supports the -aes-256-cbc cipher');
    const pw = String(f.pass || '').replace(/^pass:/, '') || (await x.prompt('enter AES-256-CBC password:', true));
    if (!pw) throw E('openssl: no password given');
    const src = f.in ? x.read(f.in) : (x.stdin ?? ''),
      iter = +(f.iter || 10000);
    const kd = async (salt) => {
      const k = await crypto.subtle.importKey('raw', enc(pw), 'PBKDF2', false, ['deriveBits']);
      const b = new Uint8Array(
        await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, k, 384),
      );
      return [
        await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-CBC', false, ['encrypt', 'decrypt']),
        b.slice(32),
      ];
    };
    let o;
    if (f.d) {
      try {
        const raw = Uint8Array.from(atob(src.replace(/\s/g, '')), (q) => q.charCodeAt(0));
        const [k, iv] = await kd(raw.slice(8, 16));
        o = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, k, raw.slice(16)));
      } catch {
        throw E('bad decrypt (wrong password, or the file is not base64: add -a)');
      }
    } else {
      const salt = crypto.getRandomValues(new Uint8Array(8)),
        [k, iv] = await kd(salt),
        ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k, enc(src)));
      o =
        btoa(String.fromCharCode(...enc('Salted__'), ...salt, ...ct))
          .replace(/(.{64})/g, '$1\n')
          .trim() + '\n';
      if (!f.a) x.err(c.dim('note: output is base64 (-a) in this lab\n'));
    }
    if (f.out) x.write(f.out, o);
    else x.out(o);
    return 0;
  }
  throw E('usage: openssl enc|dgst|rand ...');
});
const wl = (x, p) => lines(x.read(p)).filter(Boolean);
async function crack(x, hashes, words, fn) {
  const found = [];
  let n = 0;
  for (const w of words) {
    if (++n % 200 === 0) await x.sleep(120);
    for (const h of hashes)
      if (!h.pw && fn(w, h)) {
        h.pw = w;
        found.push(h);
        x.out(`${c.yellow(pad(w, 20))} (${h.user || '?'})\n`);
      }
    if (hashes.every((h) => h.pw)) break;
  }
  return { found, n };
}
def('john', async (x) => {
  const { f, _ } = opt(x.args);
  if (!_.length) throw E('usage: john --wordlist=FILE [--format=raw-md5|raw-sha256|simshadow] HASHFILE');
  const pot = (x.h.pot ??= {});
  const H = lines(x.read(_[0]))
    .filter(Boolean)
    .map((l) => {
      const p = l.split(':');
      const h = p.length > 1 ? p[1].replace(/^!/, '') : p[0];
      return { user: p.length > 1 ? p[0] : '', h: h.trim() };
    })
    .filter((h) => h.h && h.h !== '*' && h.h.length > 20);
  if (f.show) {
    const K = H.filter((h) => pot[h.h]);
    K.forEach((h) => x.out(`${h.user || '?'}:${pot[h.h]}\n`));
    return x.out(`\n${K.length} password hash${K.length === 1 ? '' : 'es'} cracked, ${H.length - K.length} left\n`);
  }
  if (!H.length) throw E('No password hashes loaded (see FAQ)');
  const h0 = H[0].h,
    kind =
      f.format ||
      (h0.startsWith('$sim$') ? 'simshadow' : { 32: 'raw-md5', 40: 'raw-sha1', 64: 'raw-sha256' }[h0.length]);
  const fn = {
    'raw-md5': (w, h) => md5(w) === h.h,
    'raw-sha1': (w, h) => sha1(w) === h.h,
    'raw-sha256': (w, h) => sha256(w) === h.h,
    simshadow: (w, h) => {
      const [, , s, d] = h.h.split('$');
      return sha256(s + w) === d;
    },
  }[String(kind).toLowerCase()];
  if (!kind) throw E('No password hashes loaded (see FAQ)');
  if (!fn) throw E(`Unknown ciphertext format name requested: ${kind}`);
  x.out(`Loaded ${H.length} password hash${H.length > 1 ? 'es' : ''} (${kind})\n`);
  await x.sleep(500);
  const t = f.wordlist;
  if (!t || t === true) x.out(c.dim('No --wordlist given, using /usr/share/wordlists/common.txt\n'));
  const { found, n } = await crack(x, H, wl(x, t && t !== true ? t : '/usr/share/wordlists/common.txt'), fn);
  found.forEach((h) => (pot[h.h] = h.pw));
  x.out(`${found.length}g ${n} words tried. Session completed.\n`);
  x.w.emit('cracked', { users: found.map((h) => h.user), pws: found.map((h) => h.pw) });
});
def('hashcat', async (x) => {
  const { f, _ } = opt(x.args, 'm a o');
  const fn = { 0: md5, 100: sha1, 1400: sha256 }[f.m ?? 0];
  if (!fn) throw E('hashcat: this lab supports -m 0 (MD5), 100 (SHA1) and 1400 (SHA2-256)');
  if (_.length < 2) throw E('usage: hashcat -m MODE -a 0 HASHFILE WORDLIST');
  const H = lines(x.read(_[0]))
    .filter(Boolean)
    .map((l) => {
      const p = l.split(':');
      return { user: p[1] ? p[0] : '', h: p[1] || p[0] };
    });
  x.out('hashcat (v6.2.6) starting\n');
  const { found, n } = await crack(x, H, wl(x, _[1]), (w, h) => fn(w) === h.h);
  x.out(
    `\nStatus...........: ${found.length === H.length ? 'Cracked' : 'Exhausted'}\nRecovered........: ${found.length}/${H.length}\nProgress.........: ${n}\n`,
  );
  x.w.emit('cracked', { users: found.map((h) => h.user), pws: found.map((h) => h.pw) });
});

/* ================= identity ================= */
def('whoami', (x) => x.out(x.u.name + '\n'));
def('id', (x) => {
  const u = x.args[0] ? x.h.users[x.args[0]] : x.u;
  if (!u) throw E(`id: '${x.args[0]}': no such user`);
  x.out(
    `uid=${u.uid}(${u.name}) gid=${u.uid}(${u.name}) groups=${u.groups.map((g) => `${g === u.name ? u.uid : g === 'sudo' ? 27 : g === 'adm' ? 4 : 990}(${g})`).join(',')}\n`,
  );
});
def('groups', (x) => x.out(x.u.groups.join(' ') + '\n'));
def('hostname', (x) => x.out(x.args.includes('-I') ? x.h.ips.join(' ') + '\n' : x.h.name + '\n'));
def('uname', (x) =>
  x.out(x.args[0] === '-a' ? `Linux ${x.h.name} 6.1.0-28-amd64 #1 SMP x86_64 GNU/Linux\n` : 'Linux\n'),
);
def('date', (x) => {
  const d = new Date(),
    f = x.args.find((a) => a[0] === '+');
  const two = (n) => String(n).padStart(2, '0');
  const P = {
    Y: d.getFullYear(),
    m: two(d.getMonth() + 1),
    d: two(d.getDate()),
    H: two(d.getHours()),
    M: two(d.getMinutes()),
    S: two(d.getSeconds()),
    s: Math.floor(d / 1000),
  };
  P.F = `${P.Y}-${P.m}-${P.d}`;
  P.T = `${P.H}:${P.M}:${P.S}`;
  x.out((f ? f.slice(1).replace(/%([YmdHMSsFT])/g, (_, k) => P[k]) : d.toString()) + '\n');
});
def('uptime', (x) =>
  x.out(
    ` ${hms(Date.now())} up 9 days,  2:14,  ${x.h.sessions.length + 1} users,  load average: ${(x.h.procs.reduce((a, p) => a + p.cpu, 0) / 100 + 0.08).toFixed(2)}, 0.10, 0.09\n`,
  ),
);
def('w who', (x) => {
  x.out('USER     TTY      FROM             LOGIN@\n');
  x.h.sessions
    .filter((s) => x.h.procs.some((p) => p.pid === s.pid))
    .forEach((s, i) => x.out(`${pad(s.user, 8)} pts/${i}    ${pad(s.src, 16)} ${hms(s.t).slice(0, 5)}\n`));
});
def('last', (x) => {
  [...x.h.sessions]
    .reverse()
    .forEach((s, i) =>
      x.out(
        `${pad(s.user, 8)} pts/${i}    ${pad(s.src, 16)} ${lsDate(s.t)}${x.h.procs.some((p) => p.pid === s.pid) ? '   still logged in' : ''}\n`,
      ),
    );
});
export function sudoRules(h, u) {
  const R = [];
  for (const l of lines(h.fs.read('/etc/sudoers'))) {
    const m = l.match(/^(%?[\w-]+)\s+ALL=\(([^)]+)\)\s*(NOPASSWD:)?\s*(.+)$/);
    if (m && (m[1] === u.name || (m[1][0] === '%' && u.groups.includes(m[1].slice(1)))))
      R.push({ as: m[2], np: !!m[3], cmds: m[4].split(',').map((s) => s.trim()) });
  }
  return R;
}
async function askPw(x, u, t) {
  for (let i = 0; i < 3; i++) {
    const p = await x.prompt(t, true);
    if (p == null) return false;
    if (u.pass && p === u.pass) return true;
    await x.sleep(400);
    x.err('Sorry, try again.\n');
  }
  return false;
}
def('sudo', async (x) => {
  let a = [...x.args],
    as = 'root';
  const R = sudoRules(x.h, x.u);
  const list = a[0] === '-l';
  while (a[0]?.[0] === '-' && !list) {
    const k = a.shift();
    if (k === '-u') as = a.shift();
    else if (k === '-i' || k === '-s') a = ['bash'];
  }
  if (!list && !a.length) throw E('usage: sudo command');
  const root = x.u.uid === 0;
  const tgt = x.h.users[as];
  if (!tgt) throw E(`sudo: unknown user ${as}`);
  const full = (n) => (n.includes('/') ? x.path(n) : n === 'bash' || n === 'sh' ? '/bin/' + n : '/usr/bin/' + n);
  let ok = root ? { np: true } : null;
  if (list) {
    if (!R.length) throw E(`Sorry, user ${x.u.name} may not run sudo on ${x.h.name}.`);
    if (!root && !R.some((r) => r.np) && !(await askPw(x, x.u, `[sudo] password for ${x.u.name}: `))) return 1;
    x.out(`User ${x.u.name} may run the following commands on ${x.h.name}:\n`);
    R.forEach((r) => x.out(`    (${r.as}) ${r.np ? 'NOPASSWD: ' : ''}${r.cmds.join(', ')}\n`));
    return 0;
  }
  const want = full(a[0]);
  if (!ok)
    for (const r of R)
      if (
        r.cmds.some(
          (q) =>
            q === 'ALL' || (q.split(' ')[0] === want && (!q.includes(' ') || q === [want, ...a.slice(1)].join(' '))),
        )
      )
        if (!ok || r.np) ok = r;
  if (!ok) {
    x.w.log(x.h, 'auth', `sudo: ${x.u.name} : command not allowed ; USER=root ; COMMAND=${want}`, {
      user: x.u.name,
      type: 'sudo_fail',
      sev: 'med',
    });
    throw E(
      R.length
        ? `Sorry, user ${x.u.name} is not allowed to execute '${want} ${a.slice(1).join(' ')}' as root on ${x.h.name}.`
        : `${x.u.name} is not in the sudoers file.`,
    );
  }
  if (!ok.np && !x.sh.f.sudoOk) {
    if (!(await askPw(x, x.u, `[sudo] password for ${x.u.name}: `))) return 1;
    x.sh.f.sudoOk = true;
  }
  if (x.h.name !== 'tayri')
    x.w.log(
      x.h,
      'auth',
      `sudo: ${x.u.name} : TTY=pts/0 ; PWD=${x.sh.f.cwd} ; USER=${as} ; COMMAND=${want} ${a.slice(1).join(' ')}`.trim(),
      { user: x.u.name, type: 'sudo', sev: 'info' },
    );
  return x.call(a, tgt);
});
def('su', async (x) => {
  const n = x.args.filter((a) => a !== '-')[0] || 'root',
    u = x.h.users[n];
  if (!u) throw E(`su: user ${n} does not exist`);
  if (
    x.u.uid !== 0 &&
    !(await (async () => {
      const p = await x.prompt('Password: ', true);
      return p != null && u.pass === p && !u.locked;
    })())
  ) {
    x.w.log(x.h, 'auth', `su: FAILED SU (to ${n}) ${x.u.name} on pts/0`, {
      user: x.u.name,
      type: 'su_fail',
      sev: 'med',
    });
    throw E('su: Authentication failure');
  }
  x.w.log(x.h, 'auth', `su: (to ${n}) ${x.u.name} on pts/0`, { user: x.u.name, type: 'su' });
  x.sh.push(x.h, n, { pid: x.sh.f.pid });
  x.w.emit('priv', { host: x.h.name, user: n });
});
def('bash sh dash', async (x) => {
  const A = [...x.args],
    o = {};
  let p = false,
    fromPipe = false;
  while (/^-[a-z]+$/.test(A[0] || '') && A[0] !== '-c') {
    const k = A.shift();
    if (k.includes('p')) p = true;
    if (k.includes('s')) fromPipe = true;
    if (k.includes('x')) o.trace = true;
    if (k.includes('e')) o.strict = true;
    if (k.includes('n')) o.check = true;
  }
  let u = x.u;
  if (x.u.suid) u = p ? x.u.suid : x.h.users[x.u.name];
  if (A[0] === '-c') {
    const f = { ...x.sh.f, env: { ...x.sh.f.env }, u, inner: true, args: A.slice(3), ...o };
    x.sh.frames.push(f);
    try {
      return await x.sh.exec(A[1] || '', { ...x.io, out: x.out, err: x.err, nested: true });
    } catch (e) {
      if (e?.kind !== 'exit') throw e;
      return e.n;
    } finally {
      const k = x.sh.frames.indexOf(f);
      if (k >= 0) x.sh.frames.splice(k, 1);
    }
  }
  if (A[0] && !fromPipe) return x.sh.script(x.read(A[0]), A.slice(1), { ...x, stdin: x.stdin ?? null }, u, A[0], o);
  const piped = x.stdin || (fromPipe && x.sh.rest(x.io));
  if (piped) return x.sh.script(piped, A, { ...x, stdin: null }, u, x.name, o);
  if (x.sh.quiet) return 0;
  x.sh.push(x.h, u.name, { cwd: x.sh.f.cwd, pid: x.sh.f.pid });
  if (u.uid === 0 && x.sh.frames.slice(0, -1).every((f) => f.h !== x.h || f.u.uid !== 0) && x.h.name !== 'tayri') {
    x.w.log(x.h, 'proc', `audit: uid change ${x.sh.frames.at(-2).u.uid} -> 0 exe=/bin/${x.name}`, {
      type: 'privesc',
      sev: 'high',
      user: x.sh.frames.at(-2).u.name,
    });
    x.w.emit('priv', { host: x.h.name, user: 'root' });
  }
});
def('passwd', async (x) => {
  const n = x.args.find((a) => a[0] !== '-') || x.u.name,
    u = x.h.users[n];
  if (!u) throw E(`passwd: user '${n}' does not exist`);
  if (n !== x.u.name && x.u.uid !== 0) throw E('passwd: You may not view or modify password information for ' + n);
  if (x.args.includes('-l')) {
    x.root();
    u.locked = true;
    x.h.syncUsers();
    x.out('passwd: password expiry information changed.\n');
    x.w.emit('user', { host: x.h.name, user: n });
    return;
  }
  const a = await x.prompt('New password: ', true);
  if (a == null) return 1;
  if (a.length < 8) throw E('BAD PASSWORD: The password is shorter than 8 characters');
  if (x.h.w.data.words?.has(a)) throw E('BAD PASSWORD: it is in a common password list');
  if ((await x.prompt('Retype new password: ', true)) !== a) throw E('Sorry, passwords do not match.');
  u.pass = a;
  x.h.syncUsers();
  x.out('passwd: password updated successfully\n');
  x.w.log(x.h, 'auth', `passwd: password changed for ${n}`, { user: n, type: 'passwd' });
  x.w.emit('user', { host: x.h.name, user: n, pass: true });
});
/* the user name can come before or after the options, and some options take a word of their own */
const who = (x) => {
  const n = opt(x.args, 'aG c d e f g G k K p s u l home shell uid gid groups comment gecos ingroup')._[0];
  if (!n) throw E(`usage: ${x.name} [options] NAME`);
  return n;
};
def('usermod', (x) => {
  x.root();
  const n = who(x),
    u = x.h.users[n];
  if (!u) throw E(`usermod: user '${n}' does not exist`);
  if (x.args.includes('-L')) u.locked = true;
  if (x.args.includes('-U')) u.locked = false;
  const s = x.args.indexOf('-s');
  if (s >= 0 && x.args[s + 1]) {
    u.shell = x.args[s + 1];
    u.nologin = /nologin|false/.test(u.shell);
  }
  x.h.syncUsers();
  x.w.log(x.h, 'auth', `usermod: change user '${n}'`, { user: n, type: 'usermod' });
  x.w.emit('user', { host: x.h.name, user: n });
});
def('userdel deluser', (x) => {
  x.root();
  const n = x.args.find((a) => a[0] !== '-');
  if (!n) throw E(`usage: ${x.name} [-r] NAME`);
  if (!x.h.users[n]) throw E(`userdel: user '${n}' does not exist`);
  if (n === 'root') throw E('userdel: refusing to delete root');
  if (x.args.includes('-r')) x.fs.rm(x.h.users[n].home);
  delete x.h.users[n];
  x.h.procs.filter((p) => p.user === n).forEach((p) => x.h.kill(p.pid));
  x.h.syncUsers();
  x.w.log(x.h, 'auth', `userdel: delete user '${n}'`, { user: n, type: 'userdel' });
  x.w.emit('user', { host: x.h.name, user: n, gone: true });
});
def('useradd adduser', (x) => {
  x.root();
  const n = who(x);
  if (!/^[a-z_][a-z0-9_-]*$/i.test(n)) throw E(`useradd: invalid user name '${n}'`);
  if (x.h.users[n]) throw E(`useradd: user '${n}' already exists`);
  x.h.addUser(n);
  x.w.log(x.h, 'auth', `useradd: new user: name=${n}`, { user: n, type: 'useradd', sev: 'med' });
});

/* ================= processes and services ================= */
def('ps', (x) => {
  const full = x.args.join('').match(/a|e/);
  x.out(full ? 'USER         PID %CPU %MEM COMMAND\n' : '  PID CMD\n');
  x.h.procs
    .filter((p) => full || p.user === x.u.name)
    .sort((a, b) => a.pid - b.pid)
    .forEach((p) =>
      x.out(
        full
          ? `${pad(p.user, 10)} ${lpad(p.pid, 5)} ${lpad((+p.cpu).toFixed(1), 4)} ${lpad((+p.mem).toFixed(1), 4)} ${p.cmd}\n`
          : `${lpad(p.pid, 5)} ${p.cmd}\n`,
      ),
    );
});
def('top', (x) => {
  x.out(`top - ${hms(Date.now())}  Tasks: ${x.h.procs.length} total\n\n  PID USER      %CPU %MEM COMMAND\n`);
  [...x.h.procs]
    .sort((a, b) => b.cpu - a.cpu)
    .slice(0, 12)
    .forEach((p) =>
      x.out(
        `${lpad(p.pid, 5)} ${pad(p.user, 9)} ${lpad((+p.cpu).toFixed(1), 4)} ${lpad((+p.mem).toFixed(1), 4)} ${p.cmd}\n`,
      ),
    );
});
const kill1 = (x, p) => {
  if (x.u.uid !== 0 && p.user !== x.u.name) throw E(`${x.name}: (${p.pid}) - Operation not permitted`);
  if (p.pid === 1) throw E('kill: refusing to stop init');
  x.h.kill(p.pid);
  x.h.sessions = x.h.sessions.filter((s) => s.pid !== p.pid);
};
def('kill', (x) => {
  const ids = x.args.filter((a) => /^\d+$/.test(a));
  if (!ids.length) throw E('usage: kill [-9] PID');
  for (const i of ids) {
    const p = x.h.procs.find((q) => q.pid === +i);
    if (!p) throw E(`kill: (${i}) - No such process`);
    kill1(x, p);
  }
});
def('pkill killall', (x) => {
  const { f, _ } = opt(x.args, 'u');
  const M = x.h.procs.filter(
    (p) =>
      (f.u ? p.user === f.u : true) &&
      (_.length ? (f.f || x.name === 'killall' ? p.cmd : p.cmd.split(' ')[0]).includes(_[0]) : !!f.u) &&
      p.pid !== 1,
  );
  if (!M.length) return 1;
  M.forEach((p) => kill1(x, p));
});
def('ss netstat', (x) => {
  const all = x.args.join(''),
    L = /l/.test(all),
    prog = /p/.test(all);
  x.out(
    `${pad('State', 10)} ${pad('Local Address:Port', 24)} ${pad('Peer Address:Port', 24)}${prog ? 'Process' : ''}\n`,
  );
  if (L || /a/.test(all))
    for (const s of Object.values(x.h.svc))
      if (s.active && s.port)
        x.out(
          `${pad('LISTEN', 10)} ${pad(`${s.bind}:${s.port}`, 24)} ${pad('0.0.0.0:*', 24)}${prog ? `users:(("${s.product.toLowerCase()}",pid=${s.pid}))` : ''}\n`,
        );
  if (!L)
    for (const k of x.h.conns)
      x.out(
        `${pad('ESTAB', 10)} ${pad(k.local, 24)} ${pad(k.peer, 24)}${prog ? `users:(("${k.prog}",pid=${k.pid}))` : ''}\n`,
      );
  for (const [k] of x.w.listeners)
    if (L && x.h.ips.includes(k.split(':')[0]))
      x.out(
        `${pad('LISTEN', 10)} ${pad('0.0.0.0:' + k.split(':')[1], 24)} ${pad('0.0.0.0:*', 24)}${prog ? 'users:(("nc"))' : ''}\n`,
      );
});
const svcName = (h, n = '') => {
  n = n.replace(/\.service$/, '');
  return n === 'sshd' ? 'ssh' : n;
};
def('systemctl', (x) => {
  const [act, ...r] = x.args.filter((a) => !a.startsWith('--')),
    n = svcName(x.h, r[0]);
  if (!act || /^list-unit/.test(act) || (act === 'status' && !r[0])) {
    for (const [k, s] of Object.entries(x.h.svc))
      x.out(
        `${s.active ? c.green('●') : c.dim('○')} ${pad(k + '.service', 26)} ${pad(s.active ? 'active' : 'inactive', 9)} ${s.product} ${s.version}\n`,
      );
    return;
  }
  if (act === 'daemon-reload') return;
  const s = x.h.svc[n];
  if (!s) throw E(`Unit ${n}.service could not be found.`, 5);
  if (act === 'status' || act === 'is-active') {
    if (act === 'is-active') return x.out(s.active ? 'active\n' : 'inactive\n');
    x.out(
      `${s.active ? c.green('●') : c.dim('○')} ${n}.service - ${s.product}\n     Loaded: loaded (/lib/systemd/system/${n}.service; ${s.enabled ? 'enabled' : 'disabled'})\n     Active: ${s.active ? c.green('active (running)') : c.red('inactive (dead)')}\n${s.active ? `   Main PID: ${s.pid}\n` : ''}`,
    );
    return s.active ? 0 : 3;
  }
  x.root();
  if (['start', 'restart', 'reload'].includes(act)) {
    const why = s.check?.(); // settings the program refuses to start with
    if (why) {
      x.h.stopSvc(n);
      throw E(`Job for ${n}.service failed because the control process exited with error code.\n${why}`);
    }
    if (n === 'ssh' && !/^\s*Port \d+/im.test(x.fs.read('/etc/ssh/sshd_config')))
      x.err(c.dim('note: no Port line in sshd_config, using 22\n'));
    x.h.startSvc(n);
  } else if (act === 'stop') x.h.stopSvc(n);
  else if (act === 'enable' || act === 'disable') {
    s.enabled = act === 'enable';
    if (x.args.includes('--now')) s.enabled ? x.h.startSvc(n) : x.h.stopSvc(n);
    x.out(`${s.enabled ? 'Created' : 'Removed'} symlink /etc/systemd/system/multi-user.target.wants/${n}.service\n`);
  } else throw E(`Unknown command verb ${act}.`);
  x.w.log(x.h, 'sys', `systemd[1]: ${act} ${n}.service`, { type: 'svc' });
});
def('service', (x) => {
  if (!x.args[0]) throw E('usage: service NAME status|start|stop|restart');
  return x.call(['systemctl', x.args[1] || 'status', x.args[0]]);
});
def('journalctl', (x) => {
  const { f, _ } = opt(x.args, 'u n');
  const S = f.u ? { ssh: 'auth', sshd: 'auth', nginx: 'web', fail2ban: 'sys' }[f.u] || 'sys' : null;
  if (x.u.uid !== 0 && !x.u.groups.includes('adm'))
    throw E('Hint: You are currently not seeing messages from other users and the system. Use sudo.');
  void _;
  const L = x.w.events.filter((e) => e.host === x.h.name && (!S || e.source === S)).slice(-(+f.n || 200));
  x.out(L.map((e) => (e.source === 'web' ? e.msg : `${syslogDate(e.t)} ${e.host} ${e.msg}`)).join('\n') + '\n');
});
def('crontab', (x) => {
  const { f } = opt(x.args, 'u');
  const n = f.u || x.u.name;
  if (f.u && x.u.uid !== 0) throw E('must be privileged to use -u');
  const p = '/var/spool/cron/' + n;
  if (f.r) {
    x.fs.rm(p);
    x.w.emit('fs', { host: x.h.name, path: p, rm: true });
    return;
  }
  if (f.e) {
    x.io.edit?.({ host: x.h, path: p, user: x.h.users.root, fs: x.fs });
    return;
  }
  if (!x.fs.get(p)) throw E(`no crontab for ${n}`);
  x.out(x.fs.read(p));
});
def('df', (x) => x.out('Filesystem     Size  Used Avail Use% Mounted on\n/dev/vda1       40G   11G   27G  29% /\n'));
def('free', (x) =>
  x.out('               total        used        free\nMem:            3915        1204        2711\n'),
);

/* ================= firewall ================= */
def('ufw', (x) => {
  x.root();
  const F = x.h.fw,
    a = [...x.args].filter((q) => q !== '--force'),
    done = (m) => {
      x.out(m + '\n');
      x.w.emit('fw', { host: x.h.name });
    };
  const NAMES = { ssh: 22, http: 80, https: 443, openssh: 22, '80,443': 80 };
  /* several ports in one go: ufw allow 22,443/tcp */
  const many = a.findIndex((q) => /^\d+(,\d+)+(\/tcp|\/udp)?$/.test(q));
  if (many > 0 && ['allow', 'deny', 'reject', 'limit'].includes(a[0]))
    return Promise.all(
      a[many]
        .replace(/\/\w+$/, '')
        .split(',')
        .map((p) => x.call(['ufw', ...a.map((q, i) => (i === many ? p : q))])),
    ).then(() => 0);
  const rule = (act, r) => {
    r = r.filter((q) => q !== 'in' && q !== 'comment' && q !== 'proto' && q !== 'tcp');
    let from = 'any',
      port = 'any';
    for (let i = 0; i < r.length; i++) {
      if (r[i] === 'from') {
        from = r[++i];
        if (from !== 'any' && !isIp((from || '').split('/')[0])) throw E('ERROR: Bad source address');
      } else if (r[i] === 'to') {
        if (r[i + 1] === 'any') i++;
      } else if (r[i] === 'port') {
        port = r[++i];
        if (!port) throw E('ERROR: Wrong number of arguments. A port number comes after "port".');
      } else {
        const t = r[i].toLowerCase().replace(/\/(tcp|udp)$/, '');
        port = NAMES[t] || t;
      }
    }
    if (port !== 'any' && !/^\d+$/.test(port)) throw E(`ERROR: Could not find a profile matching '${port}'`);
    return { act: act === 'limit' ? 'allow' : act, port: String(port), from, limit: act === 'limit' };
  };
  const show = (r) =>
    `${pad(r.port === 'any' ? 'Anywhere' : r.port, 26)} ${pad(r.limit ? 'LIMIT IN' : r.act.toUpperCase() + ' IN', 12)} ${r.from === 'any' ? 'Anywhere' : r.from}`;
  const route = (act, r) => {
    const q = { act, from: 'any', to: 'any', port: 'any' };
    for (let i = 0; i < r.length; i++) {
      if (r[i] === 'from' || r[i] === 'to') {
        const k = r[i],
          v = r[++i];
        if (v !== 'any' && !cidr(v || '')) throw E(`ERROR: Bad ${k === 'from' ? 'source' : 'destination'} address`);
        q[k] = v;
      } else if (r[i] === 'port') {
        q.port = r[++i];
        if (!/^\d+$/.test(q.port || '')) throw E('ERROR: Bad port');
      } else if (r[i] === 'proto') i++;
      else throw E(`ERROR: route rules look like: ufw route allow from NETWORK to ADDRESS port PORT`);
    }
    return q;
  };
  const showR = (r) =>
    `${pad(`${r.to === 'any' ? 'Anywhere' : r.to}${r.port === 'any' ? '' : ' ' + r.port}`, 26)} ${pad(r.act.toUpperCase() + ' FWD', 12)} ${r.from === 'any' ? 'Anywhere' : r.from}`;
  const same = (p, q) => ['act', 'from', 'to', 'port'].every((k) => p[k] === q[k]);
  switch (a[0]) {
    case 'route': {
      let v = a[1],
        r = a.slice(2),
        at = null;
      const drop = v === 'delete';
      if (v === 'insert') {
        at = +r[0] - 1;
        v = r[1];
        r = r.slice(2);
      } else if (drop) {
        v = r[0];
        r = r.slice(1);
      }
      if (!['allow', 'deny', 'reject'].includes(v))
        throw E('usage: ufw route allow|deny from NETWORK to ADDRESS port PORT');
      const q = route(v, r);
      if (drop) {
        const i = F.froutes.findIndex((z) => same(z, q));
        if (i < 0) throw E('Could not delete non-existent rule');
        F.froutes.splice(i, 1);
        return done('Rule deleted');
      }
      if (F.froutes.some((z) => same(z, q))) return done('Skipping adding existing rule');
      F.froutes.splice(at ?? F.froutes.length, 0, q);
      return done('Rule added' + (F.on ? '' : ' (firewall is inactive: run "ufw enable")'));
    }
    case 'enable':
      if (
        x.sh.f.via === 'ssh' &&
        !F.rules.some((r) => r.act === 'allow' && (r.port === '22' || r.port === 'any')) &&
        F.def === 'deny'
      )
        x.err(c.yellow('Warning: no rule allows SSH. New SSH connections will be refused.\n'));
      if (!F.touched) F.def = 'deny';
      F.on = true;
      return done('Firewall is active and enabled on system startup');
    case 'disable':
      F.on = false;
      return done('Firewall stopped and disabled on system startup');
    case 'reload':
      return done('Firewall reloaded');
    case 'reset':
      F.rules = [];
      F.froutes = [];
      F.on = false;
      return done('Resetting all rules to installed defaults.');
    case 'default':
      if (a[2] === 'routed') {
        F.rdef = a[1] === 'allow' ? 'allow' : 'deny';
        return done(`Default routed policy changed to '${F.rdef}'\n(be sure to update your rules accordingly)`);
      }
      if (a[2] && a[2] !== 'incoming') return done(`Default ${a[2]} policy changed to '${a[1]}'`);
      F.def = a[1] === 'allow' ? 'allow' : 'deny';
      F.touched = true;
      return done(`Default incoming policy changed to '${F.def}'\n(be sure to update your rules accordingly)`);
    case 'status':
    case undefined:
      x.out(`Status: ${F.on ? c.green('active') : 'inactive'}\n`);
      if (F.on) {
        x.out(
          `Default: ${F.def} (incoming), allow (outgoing)${x.h.forward ? `, ${F.rdef} (routed)` : ''}\n\n     To                         Action       From\n     --                         ------       ----\n`,
        );
        F.rules.forEach((r, i) => x.out(`[${lpad(i + 1, 2)}] ${show(r)}\n`));
        F.froutes.forEach((r, i) => x.out(`[${lpad(F.rules.length + i + 1, 2)}] ${showR(r)}\n`));
      }
      if (F.bans.size) x.out(`\nBanned by fail2ban: ${[...F.bans].join(', ')}\n`);
      return 0;
    case 'delete': {
      const i = +a[1];
      if (i > F.rules.length && F.froutes[i - 1 - F.rules.length]) {
        F.froutes.splice(i - 1 - F.rules.length, 1);
      } else if (i) {
        if (!F.rules[i - 1]) throw E('ERROR: Could not delete non-existent rule');
        F.rules.splice(i - 1, 1);
      } else {
        const r = rule(a[1], a.slice(2));
        const k = F.rules.findIndex((q) => q.act === r.act && q.port === r.port && q.from === r.from);
        if (k < 0) throw E('Could not delete non-existent rule');
        F.rules.splice(k, 1);
      }
      return done('Rule deleted');
    }
    case 'insert':
    case 'prepend': {
      const ins = a[0] === 'insert',
        r = ins ? rule(a[2], a.slice(3)) : rule(a[1], a.slice(2));
      F.rules.splice(ins ? +a[1] - 1 : 0, 0, r);
      return done('Rule inserted' + (F.on ? '' : ' (firewall is inactive: run "ufw enable")'));
    }
    case 'allow':
    case 'deny':
    case 'reject':
    case 'limit': {
      const r = rule(a[0], a.slice(1));
      const i = F.rules.findIndex(
        (q) => q.act !== r.act && q.from === 'any' && (q.port === r.port || r.port === 'any'),
      );
      F.rules.push(r);
      done('Rule added' + (F.on ? '' : ' (firewall is inactive: run "ufw enable")'));
      if (i >= 0 && r.from !== 'any')
        x.out(
          c.yellow(
            `note: rule ${i + 1} matches first, so this new rule has no effect on port ${F.rules[i].port}.\n      Rules are read top to bottom. Use: ufw insert 1 ${a.join(' ')}\n`,
          ),
        );
      return 0;
    }
    default:
      throw E('usage: ufw enable|disable|status|default|allow|deny|insert|delete');
  }
});
def('fail2ban-client', (x) => {
  x.root();
  if (!x.h.svc.fail2ban?.active) throw E('ERROR  Failed to access socket path: Is fail2ban running?');
  if (x.args[0] === 'set' && x.args.includes('unbanip')) {
    x.h.fw.bans.delete(x.args.at(-1));
    x.w.emit('fw', {});
    return x.out('1\n');
  }
  if (x.args[0] === 'set' && x.args.includes('banip')) {
    x.h.fw.bans.add(x.args.at(-1));
    x.w.emit('fw', { host: x.h.name });
    return x.out('1\n');
  }
  x.out(
    `Status for the jail: sshd\n|- Currently failed: ${Object.values(x.h.fails).flat().length}\n\`- Banned IP list: ${[...x.h.fw.bans].join(' ')}\n`,
  );
});

/* ================= network ================= */
installNet({ def, opt, E });
installForensics({ def, opt, E });
installPurple({ def, E });
installMail({ def, E });
installMalware({ def, opt, E });
installScript({ def, opt, E });
installWifi({ def, opt, E, wl });
def('whois', (x) => {
  const r = x.w.whois?.[x.args[0]];
  if (!r) throw E(`No match for "${x.args[0] || ''}".`);
  x.out(r + '\n');
});
const PORTN = {
  21: 'ftp',
  22: 'ssh',
  25: 'smtp',
  53: 'domain',
  80: 'http',
  443: 'https',
  445: 'microsoft-ds',
  3306: 'mysql',
  5432: 'postgresql',
  6379: 'redis',
  8080: 'http-proxy',
  8443: 'https-alt',
  31337: 'Elite',
};
const COMMON = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 993, 3306, 3389, 5432, 6379, 8000, 8080, 8443];
def('nmap', async (x) => {
  const { f, _ } = opt(
    x.args.flatMap((a) =>
      /^-T\d$/.test(a)
        ? ['--T=' + a[2]]
        : /^-(sS|sT|sV|sC|sn|sP|Pn|sU)$/.test(a)
          ? ['--' + (a === '-sP' ? 'sn' : a.slice(1))]
          : a === '-p-'
            ? ['--p=1-65535']
            : /^-p.+/.test(a)
              ? ['--p=' + a.slice(2)]
              : a === '-p'
                ? ['-p']
                : /^-oN$/.test(a)
                  ? ['--oN']
                  : [a],
    ),
    'p oN top-ports script',
  );
  if (!_.length) throw E('usage: nmap [-sV] [-sS] [-p ports] [-T0-5] target');
  if (f.sS && x.u.uid !== 0) throw E('You requested a scan type which requires root privileges. (try sudo)\nQUITTING!');
  const T = +(f.T ?? 3);
  let ports = COMMON;
  if (f.p) {
    ports = null;
    const R = String(f.p)
      .split(',')
      .map((r) => {
        const [a, b] = r.split('-').map(Number);
        return [a, b || a];
      });
    if (R.some((r) => !r[0])) throw E('nmap: bad port specification');
    ports = (n) => R.some((r) => n >= r[0] && n <= r[1]);
    ports.count = R.reduce((a, r) => a + r[1] - r[0] + 1, 0);
    ports.list = R.flatMap((r) =>
      r[1] - r[0] < 40 ? Array.from({ length: r[1] - r[0] + 1 }, (_, i) => r[0] + i) : [],
    );
  }
  /* 10.10.10.*, 10.10.10.1-254 and 10.10.10.0/24 all mean many addresses */
  const span = (t) => {
    const q = t.split('.');
    if (q.length !== 4 || !/[*-]/.test(t) || !q.every((o) => /^(\*|\d+(-\d+)?)$/.test(o))) return null;
    const R = q.map((o) => (o === '*' ? [0, 255] : o.includes('-') ? o.split('-').map(Number) : [+o, +o]));
    return {
      n: R.reduce((k, [lo, hi]) => k * (hi - lo + 1), 1),
      has: (ip) => ip.split('.').every((o, i) => +o >= R[i][0] && +o <= R[i][1]),
    };
  };
  const wide = _.map(span).filter(Boolean),
    sweep = wide.length > 0 || _.join().includes('/');
  const tgt = [];
  for (const t of _) {
    const sp = span(t);
    if (sp) {
      for (const h of Object.values(x.w.hosts)) for (const i of h.ips) if (sp.has(i)) tgt.push([i, i]);
      continue;
    }
    if (t.includes('/')) {
      for (const h of Object.values(x.w.hosts)) for (const i of h.ips) if (inCidr(i, t)) tgt.push([i, i]);
    } else {
      const ip = x.w.resolve(t, x.h);
      if (!ip) x.out(`Failed to resolve "${t}".\n`);
      else tgt.push([t, ip]);
    }
  }
  let all = '';
  const out = (s) => {
    all += strip(s);
    x.out(s);
  };
  out(`Starting Nmap 7.95 ( https://nmap.org ) at ${lsDate(Date.now())}\n`);
  let up = 0;
  const t0 = Date.now();
  const noise = f.sn
    ? 1
    : { 0: 0.2, 1: 0.4, 2: 1, 3: 4, 4: 8, 5: 14 }[T] *
      (f.sV || f.A ? 1.5 : 1) *
      (f.sS ? 0.6 : 1) *
      (ports.count > 1000 ? 2 : 1);
  for (const [name, ip] of tgt) {
    await x.sleep({ 0: 6000, 1: 4000, 2: 2500, 3: 900, 4: 400, 5: 200 }[T]);
    const h = ip === '127.0.0.1' ? x.h : x.w.byIp(ip),
      src = x.h.ips.find((i) => x.w.routable(i, ip));
    if (!h || h.down || h.isolated || (!src && h !== x.h)) {
      if (!sweep) out(`Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn\n`);
      continue;
    }
    up++;
    out(`Nmap scan report for ${name}${name !== ip ? ` (${ip})` : ''}\nHost is up (0.00${rand(21, 89)}s latency).\n`);
    if (f.sn) {
      out('\n');
      continue;
    }
    const cand =
      typeof ports === 'function'
        ? [
            ...new Set([
              ...ports.list,
              ...Object.values(h.svc)
                .map((s) => s.port)
                .filter((p) => p && ports(p)),
            ]),
          ].sort((a, b) => a - b)
        : [...ports, ...(f.p ? [] : [])];
    const n = typeof ports === 'function' ? ports.count : 1000;
    const list = [],
      shy = [];
    let filt = 0;
    const quiet = x.w.reach(x.h, ip, 1).state === 'filtered';
    for (const p of cand) {
      const r = x.w.reach(x.h, ip, p);
      if (r.state === 'open') list.push([p, 'open', r.svc]);
      else if (r.state === 'filtered') {
        filt++;
        if (typeof ports === 'function' && n < 20) list.push([p, 'filtered']);
        else if (!quiet) shy.push([p, 'filtered']);
      } else if (typeof ports === 'function' && n < 20) list.push([p, 'closed']);
    }
    if (shy.length) {
      list.push(...shy);
      list.sort((a, b) => a[0] - b[0]);
    }
    const hidden = n - list.length;
    if (hidden > 0)
      out(`Not shown: ${hidden} ${quiet ? 'filtered' : 'closed'} tcp ports (${quiet ? 'no-response' : 'reset'})\n`);
    if (list.length) {
      out(`${pad('PORT', 10)}${pad('STATE', 9)}${pad('SERVICE', 14)}${f.sV || f.A ? 'VERSION' : ''}\n`);
      for (const [p, st, s] of list)
        out(
          `${pad(p + '/tcp', 10)}${(st === 'open' ? c.green : c.dim)(pad(st, 9))}${pad(PORTN[p] || 'unknown', 14)}${(f.sV || f.A) && s ? `${s.product} ${s.version}` : ''}\n`,
        );
    }
    if (f.O || f.A) out(`OS details: ${h.os}\n`);
    out('\n');
    if (h !== x.h) {
      x.w.log(h, 'fw', `kernel: [UFW AUDIT] IN=eth0 SRC=${src} DST=${ip} PROTO=TCP SYN probes=${n}`, {
        ip: src,
        type: 'scan',
        sev: noise > 3 ? 'med' : 'low',
        noise,
      });
      for (const p of cand.slice(0, 12))
        x.w.pkt({ src, dst: ip, proto: 'TCP', sport: 51234, dport: p, info: `51234 → ${p} [SYN]`, data: '' });
    }
  }
  out(
    `Nmap done: ${wide.length ? wide.reduce((k, q) => k + q.n, 0) : sweep ? 256 : tgt.length} IP address${tgt.length === 1 ? '' : 'es'} (${up} host${up === 1 ? '' : 's'} up) scanned in ${((Date.now() - t0) / 1000 + 0.2).toFixed(2)} seconds\n`,
  );
  if (f.oN && f.oN !== true) x.write(f.oN, all);
});
def('curl wget', async (x) => {
  const { f, _ } = opt(x.args, 'X request d data data-urlencode H header b cookie o A user-agent c m u');
  const url = _[0];
  if (!url) throw E('curl: no URL specified');
  let body = f.d ?? f.data ?? '';
  const H = { 'User-Agent': f.A || f['user-agent'] || 'curl/8.9.1' };
  const D = [];
  x.args.forEach((a, i) => {
    if (a === '--data-urlencode') {
      const [k, v] = x.args[i + 1].split(/=(.*)/s);
      D.push(`${k}=${encodeURIComponent(v ?? '')}`);
    }
    if (a === '-H') {
      const [k, v] = x.args[i + 1].split(/:\s*/);
      H[k] = v;
    }
    if (a === '-d' || a === '--data') D.push(x.args[i + 1]);
  });
  if (D.length) body = D.join('&');
  let u = url;
  if (f.G) {
    u += (u.includes('?') ? '&' : '?') + body;
    body = '';
  }
  const cookies = Object.fromEntries(
    (f.b || f.cookie || '')
      .split(/;\s*/)
      .filter(Boolean)
      .map((k) => k.split(/=(.*)/s)),
  );
  let method = f.X || f.request || (body ? 'POST' : f.I ? 'HEAD' : 'GET'),
    r;
  for (let i = 0; i < 4; i++) {
    await x.sleep(120);
    r = await x.w.http(x.h, { url: u, method, body, headers: H, cookies });
    if (f.L && r.headers?.Location) {
      u = new URL(r.headers.Location, /^http/.test(u) ? u : 'http://' + u).href;
      method = 'GET';
      body = '';
      continue;
    }
    break;
  }
  if (!r.status) throw E(`curl: (7) ${r.err}`, 7);
  if (f.i || f.I || f.v)
    x.out(
      `HTTP/1.1 ${r.status}\n${Object.entries(r.headers)
        .map(([k, v]) => `${c.blue(k)}: ${v}`)
        .join('\n')}\n\n`,
    );
  if (f.I) return;
  const o =
    f.o ||
    (f.O && basename(u)) ||
    (x.name === 'wget' && (u.replace(/^\w+:\/\//, '').match(/\/([^/]+)$/)?.[1] || 'index.html'));
  if (o) {
    x.write(o, r.body || '');
    x.out(`saved ${o} (${(r.body || '').length} bytes)\n`);
  } else x.out((r.body || '') + (r.body?.endsWith('\n') ? '' : '\n'));
});
def('gobuster', async (x) => {
  const { f, _ } = opt(x.args, 'u w x t b');
  if (_[0] !== 'dir' || !f.u || !f.w) throw E('usage: gobuster dir -u URL -w WORDLIST [-x php,txt]');
  const W = wl(x, f.w),
    base = f.u.replace(/\/$/, '');
  x.out(
    `===============================================================\nGobuster v3.6\n[+] Url:       ${base}\n[+] Wordlist:  ${f.w} (${W.length} words)\n===============================================================\n`,
  );
  for (const w of W)
    for (const e of ['', ...(f.x ? f.x.split(',').map((q) => '.' + q) : [])]) {
      await x.sleep(45);
      const r = await x.w.http(x.h, { url: `${base}/${w}${e}`, headers: { 'User-Agent': 'gobuster/3.6' } });
      if (!r.status) throw E(`Error: ${r.err}`);
      if (r.status !== 404)
        x.out(
          `${pad('/' + w + e, 24)} (Status: ${(r.status < 300 ? c.green : c.yellow)(r.status)}) [Size: ${(r.body || '').length}]${r.headers.Location ? ` [--> ${r.headers.Location}]` : ''}\n`,
        );
    }
  x.out('===============================================================\nFinished\n');
});
def('hydra', async (x) => {
  const { f, _ } = opt(x.args, 'l L p P t s');
  let [t, proto] = _;
  const m = (t || '').match(/^(\w+):\/\/(.+)$/);
  if (m) {
    proto = m[1];
    t = m[2];
  }
  if (!t || !(f.l || f.L) || !(f.p || f.P)) throw E('usage: hydra -l USER -P WORDLIST ssh://TARGET');
  if (proto && proto !== 'ssh') throw E('hydra: this lab supports the ssh module');
  const ip = x.w.resolve(t, x.h);
  if (!ip) throw E(`hydra: could not resolve ${t}`);
  const U = f.L ? wl(x, f.L) : [f.l],
    P = f.P ? wl(x, f.P) : [f.p];
  x.out(
    `Hydra v9.5 - for legal purposes only\n[DATA] attacking ssh://${t}:22/ (${U.length} user(s), ${P.length} password(s))\n`,
  );
  let got = 0,
    n = 0;
  outer: for (const u of U)
    for (const p of P) {
      await x.sleep(110);
      const r = x.w.reach(x.h, ip, 22);
      if (r.state !== 'open') {
        x.out(
          c.red(
            `[ERROR] could not connect to ssh://${ip}:22 - ${r.state === 'filtered' ? 'Timeout: the target stopped answering you' : 'Connection refused'}\n`,
          ),
        );
        return 255;
      }
      if (++n % 25 === 0) x.out(c.dim(`[STATUS] ${n} tries done\n`));
      const a = r.host.sshAuth(u, { pass: p }, r.src);
      if (a.reason === 'method') {
        x.out(c.red('[ERROR] target ssh://' + ip + ':22/ does not support password authentication.\n'));
        return 255;
      }
      if (a.ok) {
        r.host.procs = r.host.procs.filter((q) => q.pid !== a.pid);
        r.host.conns = r.host.conns.filter((q) => q.pid !== a.pid);
        got++;
        x.out(`[22][ssh] host: ${c.green(t)}   login: ${c.green(u)}   password: ${c.green(p)}\n`);
        if (!f.L) break outer;
        break;
      }
    }
  x.out(`1 of 1 target completed, ${got} valid password${got === 1 ? '' : 's'} found\n`);
  return got ? 0 : 1;
});
def('ssh', async (x) => {
  /* everything from the second word on belongs to the far side, options included */
  let cut = 0;
  for (let n = 0; cut < x.args.length; cut++) {
    const a = x.args[cut];
    if (/^-[iplo]$/.test(a)) cut++;
    else if (a[0] !== '-' && ++n === 2) break;
  }
  const { f, _ } = opt(x.args.slice(0, cut), 'i p l o');
  const t = _[0],
    r = x.args.slice(cut);
  if (!t) throw E('usage: ssh [-i key] user@host [command]');
  const [un, hn] = t.includes('@') ? t.split('@') : [f.l || x.sh.f.u.name, t];
  const ip = x.w.resolve(hn, x.h);
  if (!ip) throw E(`ssh: Could not resolve hostname ${hn}: Name or service not known`, 255);
  await x.sleep(300);
  const z = x.w.reach(x.h, ip, +(f.p || 22));
  if (z.state !== 'open') {
    if (z.state !== 'closed') await x.sleep(900);
    throw E(
      `ssh: connect to host ${hn} port ${f.p || 22}: ${z.state === 'closed' ? 'Connection refused' : z.state === 'filtered' ? 'Connection timed out' : 'No route to host'}`,
      255,
    );
  }
  let res = null;
  const kp = f.i ? x.path(f.i) : x.sh.f.u.home + '/.ssh/id_ed25519',
    kn = x.fs.get(kp);
  if (f.i && !kn) x.err(`Warning: Identity file ${f.i} not accessible: No such file or directory.\n`);
  if (kn) {
    if (!x.fs.can(x.u, kp, 'r')) x.err(`Load key "${f.i}": Permission denied\n`);
    else if (kn.mode & 0o077)
      x.err(
        c.red(
          `@@@ WARNING: UNPROTECTED PRIVATE KEY FILE! @@@\nPermissions 0${(kn.mode & 0o777).toString(8)} for '${kp}' are too open. This private key will be ignored.\n`,
        ),
      );
    else {
      const id = kn.content.match(/^KEY-[\w-]+$/m)?.[0];
      if (id) {
        const a = z.host.sshAuth(un, { key: id }, z.src);
        if (a.ok) res = a;
      }
    }
  }
  if (!res) {
    if (z.host.sshConf?.passwordauthentication === 'no') throw E(`${un}@${hn}: Permission denied (publickey).`, 255);
    for (let i = 0; i < 3 && !res; i++) {
      const p = await x.prompt(`${un}@${hn}'s password: `, true);
      if (p == null) return 255;
      await x.sleep(300);
      const a = z.host.sshAuth(un, { pass: p }, z.src);
      if (a.ok) res = a;
      else
        x.err(
          i < 2 ? 'Permission denied, please try again.\n' : `${un}@${hn}: Permission denied (publickey,password).\n`,
        );
    }
    if (!res) return 255;
  }
  if (r.length) {
    const q = await x.w.run(z.host, un, r.join(' '), { input: x.stdin });
    z.host.procs = z.host.procs.filter((p) => p.pid !== res.pid);
    z.host.conns = z.host.conns.filter((p) => p.pid !== res.pid);
    x.out(q.out);
    return q.code;
  }
  if (x.sh.quiet) return 0;
  x.out(`${c.dim(`Linux ${z.host.name} 6.1.0-28-amd64 x86_64`)}\n${z.host.motd ? z.host.motd + '\n' : ''}`);
  x.sh.push(z.host, un, { via: 'ssh', pid: res.pid });
});
def('scp', async (x) => {
  const { f, _ } = opt(x.args, 'i P');
  if (_.length < 2) throw E('usage: scp [-i key] user@host:/remote/file localfile (or the other way round)');
  const [a, b] = _,
    rem = a.includes(':') ? a : b,
    [who, rp] = rem.split(/:(.*)/);
  if (!rem.includes(':')) throw E('scp: one of the two needs a machine in front, as in user@host:/path/file');
  if (!who.includes('@')) throw E(`scp: write the user as well: USER@${who}:${rp}`);
  const [un, hn] = who.split('@');
  const o = { v: '' };
  const sub = { ...x, out: (s) => (o.v += s) };
  const path = rp || '.';
  const ip = x.w.resolve(hn, x.h),
    z = ip && x.w.reach(x.h, ip, 22);
  if (!z || z.state !== 'open') throw E(`scp: could not connect to ${hn}`);
  if (a.includes(':')) {
    const cmd = [...(f.i ? ['-i', f.i] : []), who, `cat ${path}`];
    const rc = await COMMANDS.ssh.run({ ...sub, args: cmd });
    const u = z.host.users[un],
      p = u && norm(path, u.home, u.home),
      s = p && z.host.fs.read(p);
    if (rc === 1 && s && isBinary(s) && z.host.fs.can(u, p, 'r'))
      o.v = s; // cat does not print these
    else if (rc) throw E(o.v.trim() || 'scp: failed');
    const l = x.path(b),
      d = x.fs.get(l)?.type === 'd' ? b.replace(/\/$/, '') + '/' + basename(path) : b;
    x.write(d, o.v);
  } else {
    const s = x.read(a);
    const rc = await COMMANDS.ssh.run({ ...sub, args: [...(f.i ? ['-i', f.i] : []), who, 'pwd'] });
    if (rc) throw E('scp: failed');
    const u = z.host.users[un];
    const p = norm(path, u.home, u.home),
      q = z.host.fs.get(p)?.type === 'd' ? p + '/' + basename(a) : p;
    if (!z.host.fs.canCreate(u, q)) throw E(`scp: ${path}: Permission denied`);
    z.host.fs.put(q, s, { owner: un });
    o.v = s;
    o.name = basename(a);
  }
  x.out(`${pad(o.name || basename(path), 30)} 100%  ${(o.v || '').length || ''} bytes\n`);
  x.w.emit('scp', { path, host: hn });
});
def('nc ncat netcat', async (x) => {
  const { f, _ } = opt(x.args, 'p e w');
  if (f.l) {
    const port = +(f.p || _[0]);
    if (!port) throw E('usage: nc -lvnp PORT');
    if (port < 1024 && x.u.uid !== 0) throw E('nc: Permission denied (ports below 1024 need root)');
    const K = x.h.ips.map((i) => `${i}:${port}`);
    if (K.some((k) => x.w.listeners.has(k))) throw E('nc: Address already in use');
    let got = null;
    const L = { accept: (g) => (got = g) };
    K.forEach((k) => x.w.listeners.set(k, L));
    x.out(`listening on [any] ${port} ...\n`);
    x.w.emit('listen', { port });
    try {
      while (!got) await x.sleep(150);
    } finally {
      K.forEach((k) => x.w.listeners.delete(k));
    }
    x.out(`connect to [${x.h.ips[0]}] from (UNKNOWN) [${got.src}] 40822\n`);
    x.sh.push(got.h, got.user, { cwd: got.cwd, via: 'nc', pid: got.pid });
    return 0;
  }
  const [t, p] = _,
    ip = t && x.w.resolve(t, x.h);
  if (!ip || !p) throw E('usage: nc [-zv] host port   or   nc -lvnp port');
  if (f.e) return x.sh.reverse(t, +p, x);
  const r = x.w.knock(x.h, ip, +p);
  if (r.state !== 'open') {
    if (r.state !== 'closed') await x.sleep(800);
    throw E(
      `${t} [${ip}] ${p} : ${r.state === 'closed' ? 'Connection refused' : r.state === 'filtered' ? 'Connection timed out' : 'No route to host'}`,
    );
  }
  x.out(f.z || f.v ? `${t} [${ip}] ${p} (${PORTN[p] || '?'}) open\n` : '');
  if (!f.z)
    x.out(
      r.svc.banner ||
        (r.svc.name === 'ssh' ? `SSH-2.0-OpenSSH_${r.svc.version} Debian\n` : `${r.svc.product} ${r.svc.version}\n`),
    );
});
def('python3 python', async (x) => {
  if (x.args.join(' ').startsWith('-m http.server')) {
    const port = +(x.args[2] || 8000);
    if (!(Number.isInteger(port) && port > 0 && port < 65536))
      throw E(`python3: ${x.args[2]} is not a port number. usage: python3 -m http.server PORT`);
    const K = x.h.ips.map((i) => `${i}:${port}`);
    const L = { http: (q) => x.out(`${q.from} - - [${hms(Date.now())}] "${q.method} ${q.path} HTTP/1.1" 200 -\n`) };
    K.forEach((k) => x.w.listeners.set(k, L));
    x.out(`Serving HTTP on 0.0.0.0 port ${port} (http://0.0.0.0:${port}/) ...\n`);
    x.w.emit('listen', { port, http: true });
    try {
      for (;;) await x.sleep(300);
    } finally {
      K.forEach((k) => x.w.listeners.delete(k));
    }
  }
  const m = x.args.join(' ').match(/pty\.spawn/);
  if (m) return 0;
  throw E('python3: only "python3 -m http.server PORT" is available in this lab');
});
def(
  'submit',
  (x) => {
    const v = x.args[0];
    if (!v) throw E('usage: submit FLAG{...}');
    const r = { v, ok: false, msg: 'That flag is not valid.' };
    x.w.emit('flag', r);
    x.out((r.ok ? c.green : c.red)(r.msg) + '\n');
    return r.ok ? 0 : 1;
  },
  { builtin: 1 },
);
def('isolate', (x) => {
  x.root();
  const [n, off] = x.args,
    h = x.w.hosts[n];
  if (!h) throw E(`usage: isolate HOST [off]. Hosts: ${Object.keys(x.w.hosts).join(', ')}`);
  h.isolated = off !== 'off';
  x.w.log(h, 'sys', `edr: host network isolation ${h.isolated ? 'ON' : 'OFF'}`, { type: 'isolate', sev: 'low' });
  x.w.emit('fw', { host: n });
  x.w.emit('isolate', { host: n, on: h.isolated });
  x.out(`${n}: network isolation ${h.isolated ? c.yellow('ON') : c.green('OFF')}\n`);
});
/* the screen and keyboard of a server, for when the network way in is shut */
def('console', (x) => {
  const h = x.w.hosts[x.args[0]],
    servers = Object.values(x.w.hosts).filter((s) => s.kind !== 'you');
  if (!servers.includes(h)) throw E(`usage: console HOST. Hosts: ${servers.map((s) => s.name).join(', ')}`);
  h.down = false;
  x.w.log(h, 'auth', 'login[711]: ROOT LOGIN on tty1', { user: 'root', type: 'console', sev: 'low' });
  x.out(`You are at the screen of ${h.name}. Type exit to go back.\n`);
  x.sh.push(h, 'root');
});
def('newip', async (x) => {
  if (x.w.newIp) return x.w.newIp(x); // a match has its own rules for this
  if (!x.h.ips.length) throw E('newip: this machine has no address on the lab network');
  x.out('Switching to another lab address...\n');
  await x.sleep(4000);
  const last = +x.h.ips[0].split('.')[3];
  x.h.nics[0].addrs[0].ip = `10.10.14.${last > 225 ? 9 : last + rand(3, 20)}`;
  x.h.syncNics();
  x.out(`eth0 is now ${c.cyan(x.h.ips[0])}\n`);
  x.w.emit('hosts');
});
def('neofetch fastfetch', (x) => {
  const art = [
    '                   -.',
    '                  .o+.',
    '                 `ooo/',
    '                `+oooo:',
    '               `+oooooo:',
    '               -+oooooo+:',
    '             `/:-:++oooo+:',
    '            `/++++/+++++++:',
    '           `/++++++++++++++:',
    '          `/+++ooooooooooooo/`',
    '         ./ooosssso++osssssso+`',
    '        .oossssso-````/ossssss+`',
    '       -osssssso.      :ssssssso.',
    '      :osssssss/        osssso+++.',
    '     /ossssssss/        +ssssooo/-',
    '   `/ossssso+/:-        -:/+osssso+-',
    '  `+sso+:-`                 `.-/+oso:',
    ' `++:.                           `-/+/',
    ' .`                                 `/',
  ];
  const h = x.h,
    up = '1 hour, ' + (12 + ((h.name.length * 7) % 48)) + ' mins';
  const info = [
    `${c.accent(c.bold('root'))}@${c.accent(c.bold(h.name))}`,
    c.accent('-----------------'),
    `${c.accent('OS')}: ${h.os}`,
    `${c.accent('Kernel')}: 6.13.8-zen1-1-zen`,
    `${c.accent('Uptime')}: ${up}`,
    `${c.accent('Packages')}: 383 (pacman)`,
    `${c.accent('Shell')}: bash 5.2.37`,
    `${c.accent('WM')}: Breachpoint (tiling)`,
    `${c.accent('Theme')}: ${DESKTOP.theme}`,
    `${c.accent('Terminal')}: breach-term`,
    `${c.accent('CPU')}: AMD Ryzen 5 7500F (sim)`,
    `${c.accent('Memory')}: 333MiB / 3869MiB`,
    `${c.accent('Local IP')}: ${h.ips[0] || 'not connected'}`,
    '',
    `${c.accent('Scope')}: TAyriBox lab network only`,
    [c.dim, c.red, c.green, c.yellow, c.blue, c.magenta, c.cyan, c.bold].map((f) => f('\u2588\u2588\u2588')).join(''),
  ];
  const n = Math.max(art.length, info.length);
  for (let k = 0; k < n; k++) x.out(c.accent(pad(art[k] || '', 38)) + '  ' + (info[k] || '') + '\n');
});

export { FORENSIC_BIN };
export const OFFENSIVE_BIN = ['nmap', 'gobuster', 'hydra', 'john', 'hashcat', 'whois', 'hashid', 'newip'];
export const BASE_BIN = Object.keys(COMMANDS).filter(
  (k) =>
    !COMMANDS[k].builtin &&
    ![
      ...OFFENSIVE_BIN,
      ...FORENSIC_BIN,
      ...MALWARE_BIN,
      ...WIFI_BIN,
      'volatility3',
      'bash',
      'sh',
      'dash',
      'isolate',
      'console',
    ].includes(k),
);
