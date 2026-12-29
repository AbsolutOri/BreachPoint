export const norm = (p, cwd = '/', home = '/root') => {
  if (p === '~' || p.startsWith('~/')) p = home + p.slice(1);
  if (!p.startsWith('/')) p = cwd + '/' + p;
  const out = [];
  for (const s of p.split('/')) {
    if (!s || s === '.') continue;
    if (s === '..') out.pop();
    else out.push(s);
  }
  return '/' + out.join('/');
};
export const dirname = (p) => p.replace(/\/[^/]*$/, '') || '/';
export const basename = (p) => p.replace(/.*\//, '') || '/';

export class FS {
  constructor(t = Date.now()) {
    this.t = t;
    this.n = new Map([['/', { type: 'd', mode: 0o755, owner: 'root', group: 'root', mtime: t }]]);
  }
  get(p) {
    return this.n.get(p);
  }
  mkdirp(p, o = {}) {
    let cur = '';
    for (const s of p.split('/').filter(Boolean)) {
      cur += '/' + s;
      if (!this.n.has(cur))
        this.n.set(cur, { type: 'd', mode: 0o755, owner: 'root', group: 'root', mtime: this.t, ...o });
    }
    return this.n.get(p);
  }
  put(p, content, o = {}) {
    this.mkdirp(dirname(p));
    const old = this.n.get(p);
    if (old && old.type === 'd') throw new Error('Is a directory');
    const node = old
      ? Object.assign(old, { content, mtime: Date.now() }, o)
      : { type: 'f', mode: 0o644, owner: 'root', group: o.owner || 'root', content, mtime: this.t, ...o };
    this.n.set(p, node);
    return node;
  }
  read(p) {
    return this.n.get(p)?.content ?? '';
  }
  append(p, s) {
    const n = this.n.get(p);
    if (n) {
      n.content += s;
      n.mtime = Date.now();
    } else this.put(p, s);
  }
  list(p) {
    const pre = p === '/' ? '/' : p + '/';
    const out = [];
    for (const k of this.n.keys())
      if (k !== '/' && k.startsWith(pre) && !k.slice(pre.length).includes('/')) out.push(k.slice(pre.length));
    return out.sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
  }
  walk(p) {
    const pre = p === '/' ? '/' : p + '/';
    return [...this.n.keys()].filter((k) => k === p || k.startsWith(pre)).sort();
  }
  rm(p) {
    for (const k of this.walk(p)) if (k !== '/') this.n.delete(k);
  }
  /* write protection: a disk set to read-only, or anything below a folder that is mounted read-only */
  locked(p) {
    const n = this.n.get(p);
    if ((n?.disk || n)?.wp) return true;
    if (this.mounts) for (const [d, m] of this.mounts) if (m.ro && (p === d || p.startsWith(d + '/'))) return true;
    return false;
  }
  can(u, p, m) {
    if (m === 'w' && this.locked(p)) return false;
    if (u.uid === 0) return true;
    const bit = { r: 4, w: 2, x: 1 }[m];
    const test = (n, b) => {
      const cls = n.owner === u.name ? 6 : u.groups.includes(n.group) ? 3 : 0;
      return ((n.mode >> cls) & b) === b;
    };
    let d = dirname(p);
    while (d !== '/') {
      const n = this.n.get(d);
      if (n && !test(n, 1)) return false;
      d = dirname(d);
    }
    const n = this.n.get(p);
    return n ? test(n, bit) : false;
  }
  canCreate(u, p) {
    const n = this.n.get(p);
    return n
      ? this.can(u, p, 'w')
      : !!this.n.get(dirname(p)) && this.can(u, dirname(p), 'w') && this.can(u, dirname(p), 'x');
  }
}
export const modeStr = (n) => {
  const m = n.mode;
  let s = n.type;
  if (s === 'f') s = '-';
  for (let i = 6; i >= 0; i -= 3) {
    const b = (m >> i) & 7;
    s += (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (b & 1 ? 'x' : '-');
  }
  if (m & 0o4000) s = s.slice(0, 3) + (m & 0o100 ? 's' : 'S') + s.slice(4);
  if (m & 0o1000) s = s.slice(0, 9) + (m & 1 ? 't' : 'T');
  return s;
};
