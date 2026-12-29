/* A disk image is one string, one character per byte, laid out like ext2. There is no table on the side, so every
   tool sees the same bytes. A deleted file keeps its name and blocks until something else is written over them. */
export const SEC = 512,
  BLK = 1024,
  START = 2048;
const INODES = 128,
  TABLE = 4,
  DATA = 20,
  ISZ = 128,
  ROOT = 2,
  FIRST = 11;

const r16 = (s, o) => s.charCodeAt(o) | (s.charCodeAt(o + 1) << 8);
const r32 = (s, o) => r16(s, o) + r16(s, o + 2) * 65536 || 0;
const text = (s, o, n) => s.slice(o, o + n).replace(/\0[\s\S]*$/, '');
export const splice = (s, at, part) => s.slice(0, at) + part + s.slice(at + part.length);
const str = (b) => {
  let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return s;
};
/* bytes that look like compressed data: no readable words, no file signatures */
export const noise = (n) => {
  const b = new Uint8Array(n);
  for (let i = 0; i < n; i++) b[i] = 128 + Math.floor(Math.random() * 120);
  return str(b);
};

/* ================= building ================= */
/* files: [{ path, c, uid, mode, t: { m, a, c, b }, del, lost, dir }], times in ms. lost: deleted, and its inode forgot the blocks.
   opts: { label, bare: no partition table, blocks, t } */
export function buildDisk(files, { label = 'DATA', bare = false, blocks = 1024, t = Date.now(), serial = 0 } = {}) {
  const base = bare ? 0 : START * SEC,
    b = new Uint8Array(base + blocks * BLK),
    w16 = (o, v) => {
      b[o] = v & 255;
      b[o + 1] = (v >> 8) & 255;
    },
    w32 = (o, v) => {
      v = Math.floor(v);
      w16(o, v % 65536);
      w16(o + 2, Math.floor(v / 65536));
    },
    puts = (o, s) => {
      for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i);
    };
  const at = (blk) => base + blk * BLK,
    use = (map, i) => {
      b[at(map) + (i >> 3)] |= 1 << (i & 7);
    };
  if (!bare) {
    w32(440, serial || 0x5a17c3d2);
    b[446 + 4] = 0x83;
    w32(446 + 8, START);
    w32(446 + 12, blocks * 2);
    b[510] = 0x55;
    b[511] = 0xaa;
  }
  /* folders are made from the paths */
  const nodes = new Map([
    ['/', { path: '/', dir: true, ino: ROOT, kids: [], uid: 0, mode: 0o755, t: { m: t, a: t, c: t, b: t } }],
  ]);
  let ino = FIRST,
    blk = DATA;
  const parent = (p) => {
    const d = p.replace(/\/[^/]*$/, '') || '/';
    if (!nodes.has(d)) add({ path: d, dir: true });
    return nodes.get(d);
  };
  function add(f) {
    if (nodes.has(f.path)) return Object.assign(nodes.get(f.path), f, { kids: nodes.get(f.path).kids });
    const up = parent(f.path),
      n = { uid: up.uid, mode: f.dir ? 0o755 : 0o644, kids: [], ...f, ino: ino++ };
    n.t = { m: t, ...f.t };
    n.t.a ??= n.t.m;
    n.t.b ??= n.t.m;
    n.t.c ??= Math.max(n.t.m, n.t.b);
    up.kids.push(n);
    nodes.set(f.path, n);
    return n;
  }
  files.forEach(add);
  if (ino > INODES) throw new Error('disk: too many files');
  for (const n of nodes.values()) {
    if (n.dir) {
      let s = '';
      for (const k of n.kids) {
        const name = k.path.split('/').pop();
        s +=
          String.fromCharCode(
            k.ino & 255,
            k.ino >> 8,
            0,
            0,
            8 + name.length,
            0,
            name.length,
            (k.dir ? 2 : 1) | (k.del ? 128 : 0),
          ) + name;
      }
      n.c = s + '\0'.repeat(8);
    }
    const need = Math.ceil(n.c.length / BLK),
      o = at(TABLE) + (n.ino - 1) * ISZ,
      T = (v) => (v ? v / 1000 : 0);
    n.blk = blk;
    puts(at(blk), n.c);
    if (blk + need > blocks) throw new Error('disk: full');
    w16(o, (n.dir ? 0x4000 : 0x8000) | n.mode);
    w16(o + 2, n.uid);
    w32(o + 4, n.lost ? 0 : n.c.length);
    w32(o + 8, T(n.t.a));
    w32(o + 12, T(n.del || n.t.c));
    w32(o + 16, T(n.t.m));
    w32(o + 20, T(n.del));
    w16(o + 24, n.uid);
    w16(o + 26, n.del ? 0 : n.dir ? 2 : 1);
    w32(o + 36, T(n.t.b));
    if (!n.lost) {
      w32(o + 40, blk);
      w32(o + 44, need);
    }
    if (!n.del) {
      use(3, n.ino);
      for (let i = 0; i < need; i++) use(2, blk + i);
    }
    blk += need;
  }
  for (let i = 0; i < DATA; i++) use(2, i);
  for (let i = 1; i < FIRST; i++) use(3, i);
  const s = at(1);
  w32(s, INODES);
  w32(s + 4, blocks);
  w32(s + 0x2c, t / 1000);
  w32(s + 0x30, t / 1000);
  w16(s + 0x34, 3);
  w16(s + 0x38, 0xef53);
  puts(s + 0x78, label.slice(0, 16));
  return str(b);
}

/* ================= reading ================= */
const TYPES = { 0x83: 'Linux (0x83)', 0x07: 'NTFS / exFAT (0x07)', 0x0c: 'Win95 FAT32 (0x0c)' };
export function partitions(s) {
  if (s.length < SEC || r16(s, 510) !== 0xaa55) return null;
  const P = [];
  for (let i = 0; i < 4; i++) {
    const o = 446 + i * 16,
      type = s.charCodeAt(o + 4);
    if (type)
      P.push({
        slot: i,
        type,
        name: TYPES[type] || `0x${type.toString(16)}`,
        start: r32(s, o + 8),
        count: r32(s, o + 12),
      });
  }
  return P;
}
/* the file system that starts at this sector, or null */
export function openFs(s, sector = 0) {
  const base = sector * SEC,
    sb = base + BLK;
  if (r16(s, sb + 0x38) !== 0xef53) return null;
  const blocks = r32(s, sb + 4),
    used = (map, i) => !!(s.charCodeAt(base + map * BLK + (i >> 3)) & (1 << (i & 7)));
  const inode = (i) => {
    if (!(i >= 1 && i <= INODES)) return null;
    const o = base + TABLE * BLK + (i - 1) * ISZ,
      mode = r16(s, o);
    return {
      ino: i,
      dir: (mode & 0xf000) === 0x4000,
      none: !mode,
      mode: mode & 0o7777,
      uid: r16(s, o + 2),
      size: r32(s, o + 4),
      a: r32(s, o + 8),
      c: r32(s, o + 12),
      m: r32(s, o + 16),
      d: r32(s, o + 20),
      gid: r16(s, o + 24),
      links: r16(s, o + 26),
      b: r32(s, o + 36),
      blk: r32(s, o + 40),
      n: r32(s, o + 44),
      used: used(3, i),
    };
  };
  const read = (i) => {
    const n = inode(i);
    return n && n.n ? s.slice(base + n.blk * BLK, base + n.blk * BLK + n.size) : '';
  };
  const dir = (i) => {
    const n = inode(i),
      d = read(i),
      E = [];
    if (!n?.dir) return E;
    for (let o = 0; r32(d, o);) {
      const len = d.charCodeAt(o + 6),
        ty = d.charCodeAt(o + 7);
      E.push({ ino: r32(d, o), name: d.slice(o + 8, o + 8 + len), dir: (ty & 127) === 2, del: ty > 127 });
      o += r16(d, o + 4);
    }
    return E;
  };
  const walk = (i = ROOT, at = '', depth = 0) =>
    dir(i).flatMap((e) => {
      const p = `${at}/${e.name}`,
        me = { ...e, path: p, depth };
      return e.dir ? [me, ...walk(e.ino, p, depth + 1)] : [me];
    });
  const free = () => Array.from({ length: blocks - DATA }, (_, i) => i + DATA).filter((i) => !used(2, i));
  return {
    base,
    blocks,
    label: text(s, sb + 0x78, 16),
    mtime: r32(s, sb + 0x2c),
    wtime: r32(s, sb + 0x30),
    mounts: r16(s, sb + 0x34),
    inodes: INODES,
    inode,
    read,
    dir,
    walk,
    free,
    block: (i) => s.slice(base + i * BLK, base + (i + 1) * BLK),
    at: (i) => base + i * BLK,
    find: (p) => walk().find((e) => e.path === p),
  };
}
/* what mounting for writing does to a disk before you have touched a single file */
export function touchFs(s, sector, now = Date.now()) {
  const o = sector * SEC + BLK,
    v = Math.floor(now / 1000),
    u = (n) => String.fromCharCode(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255),
    k = r16(s, o + 0x34) + 1;
  return splice(s, o + 0x2c, u(v) + u(v) + String.fromCharCode(k & 255, k >> 8));
}

/* ================= files with a signature ================= */
/* a photo: real start and end marks, with its details where a camera would put them */
export const jpeg = (meta, size = 9000) =>
  `\xff\xd8\xff\xe1Exif\0\0${Object.entries(meta)
    .map(([k, v]) => `${k}\x01${v}\0`)
    .join('')}\0${noise(size)}\xff\xd9`;
export const exifOf = (s) => {
  const m = s.match(/^\xff\xd8\xff\xe1Exif\0\0([\s\S]*?)\0\0/);
  return m
    ? m[1]
        .split('\0')
        .filter(Boolean)
        .map((l) => l.split('\x01'))
    : null;
};
export const pdf = (body, meta = {}) =>
  `%PDF-1.7\n1 0 obj\n<< ${Object.entries(meta)
    .map(([k, v]) => `/${k} (${v})`)
    .join(
      ' ',
    )} >>\nendobj\n2 0 obj\nstream\n${body.replace(/\n*$/, '\n')}endstream\nendobj\n${noise(700)}\ntrailer\n%%EOF\n`;
let CRC;
const crc32 = (s) => {
  CRC ??= Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  let c = 0xffffffff;
  for (let i = 0; i < s.length; i++) c = CRC[(c ^ s.charCodeAt(i)) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const u16 = (n) => String.fromCharCode(n & 255, (n >> 8) & 255),
  u32 = (n) => u16(n & 65535) + u16(n >>> 16);
/* a real zip archive, stored without compression */
export function zip(files) {
  let out = '',
    dir = '',
    n = 0;
  for (const [name, c] of Object.entries(files)) {
    const h =
      u16(0) +
      u16(0) +
      u16(0) +
      u16(0x5c9b) +
      u32(crc32(c)) +
      u32(c.length) +
      u32(c.length) +
      u16(name.length) +
      u16(0);
    dir += 'PK\x01\x02' + u16(20) + u16(20) + h + u16(0) + u16(0) + u16(0) + u32(0) + u32(out.length) + name;
    out += 'PK\x03\x04' + u16(20) + h + name + c;
    n++;
  }
  return out + dir + 'PK\x05\x06' + u16(0) + u16(0) + u16(n) + u16(n) + u32(dir.length) + u32(out.length) + u16(0);
}
export function unzip(s) {
  const from = s.indexOf('PK\x03\x04');
  if (from < 0) return null;
  const F = [];
  let o = from;
  while (s.startsWith('PK\x03\x04', o)) {
    const size = r32(s, o + 18),
      nl = r16(s, o + 26),
      x = r16(s, o + 28),
      at = o + 30 + nl + x;
    F.push({ name: s.slice(o + 30, o + 30 + nl), c: s.slice(at, at + size) });
    o = at + size;
  }
  return { from, files: F };
}
/* files found by their first and last bytes, wherever they are */
export function carve(s, kinds) {
  const K = {
      jpg: [/\xff\xd8\xff[\s\S]*?\xff\xd9/g],
      pdf: [/%PDF-[\s\S]*?%%EOF\n?/g],
      zip: [/PK\x03\x04[\s\S]*?PK\x05\x06[\s\S]{18}/g],
    },
    R = [];
  for (const k of kinds?.length ? kinds : Object.keys(K))
    for (const re of K[k] || []) for (const m of s.matchAll(re)) R.push({ kind: k, at: m.index, c: m[0] });
  return R.sort((a, b) => a.at - b.at);
}
export function describe(s) {
  if (s.startsWith('\xff\xd8\xff')) return `JPEG image data${exifOf(s) ? ', Exif standard' : ''}`;
  if (s.startsWith('\x89PNG')) return 'PNG image data';
  if (s.startsWith('%PDF-')) return `PDF document, version ${s.slice(5, 8)}`;
  if (s.startsWith('PK\x03\x04')) return 'Zip archive data, at least v2.0 to extract, compression method=store';
  if (s.startsWith('EMiL')) return 'LiME memory dump, 64-bit';
  const P = partitions(s);
  if (P)
    return `DOS/MBR boot sector; ${P.map((p) => `partition ${p.slot + 1} : ID=0x${p.type.toString(16)}, start sector ${p.start}, ${p.count} sectors`).join('; ')}`;
  const f = s.length > 3000 && openFs(s);
  if (f) return `Linux rev 1.0 ext2 filesystem data, volume name "${f.label}"`;
  return /\0|[\x80-\xff]{4}/.test(s) ? 'data' : null;
}

/* ================= memory images ================= */
/* procs: [{ pid, ppid, name, cmd, t, mem }], net: [{ pid, proto, local, peer, state }]
   Stored with the top bit set, so "strings" shows what programs kept in memory and not this table. */
const flip = (s) => Array.from(s, (c) => String.fromCharCode(c.charCodeAt(0) ^ 128)).join('');
export function buildMemory(m) {
  const { procs, net = [], os } = m,
    body = procs.map((p) => noise(300) + '\0' + (p.cmd || '') + '\0' + (p.mem || '') + '\0');
  return `EMiL${flip(JSON.stringify({ os, net, procs: procs.map(({ mem, ...p }, i) => ({ ...p, at: body.slice(0, i).join('').length, len: body[i].length })) }))}\0\0\0\0${body.join('')}${noise(4000)}`;
}
export function readMemory(s) {
  if (!s.startsWith('EMiL')) return null;
  const e = s.indexOf('\0\0\0\0');
  try {
    const m = JSON.parse(flip(s.slice(4, e)));
    return { ...m, dump: (p) => s.slice(e + 4 + p.at, e + 4 + p.at + p.len) };
  } catch {
    return null;
  }
}
