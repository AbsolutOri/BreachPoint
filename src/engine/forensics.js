import { pad, lpad } from './util.js';
import { basename } from './fs.js';
import { SEC, BLK, partitions, openFs, touchFs, splice, exifOf, unzip, carve, describe, readMemory } from './disk.js';

/* Forensics commands. They only read the bytes of the image (see disk.js). */
export const FORENSIC_BIN = [
  'mmls',
  'fsstat',
  'fls',
  'icat',
  'istat',
  'blkls',
  'mactime',
  'foremost',
  'exiftool',
  'vol',
];

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  p2 = (n) => String(n).padStart(2, '0');
/* seconds since 1970, printed in the machine's own time like every log here */
export const isoTime = (s) => {
  if (!s) return '0000-00-00 00:00:00';
  const d = new Date(s * 1000);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
const longTime = (s) => {
  const d = new Date(s * 1000);
  return `${DAY[d.getDay()]} ${MON[d.getMonth()]} ${p2(d.getDate())} ${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
const rwx = (n) =>
  [6, 3, 0]
    .map((k) => {
      const b = (n.mode >> k) & 7;
      return (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (b & 1 ? 'x' : '-');
    })
    .join('');
const human = (n) =>
  n >= 1048576 ? `${+(n / 1048576).toFixed(1)}M` : n >= 1024 ? `${+(n / 1024).toFixed(1)}K` : `${n}B`;
export const isBinary = (s) => /\0|[\x80-\xff]{6}/.test(s.slice(0, 1600000));

/* plug a disk into a machine: /dev/NAME, and /dev/NAME1 for its first partition */
export function attachDisk(h, name, img, { model = '' } = {}) {
  const o = { mode: 0o660, owner: 'root', group: 'disk', blk: 'disk', model },
    node = h.fs.put(`/dev/${name}`, img, o);
  h.fs.mkdirp('/mnt');
  (partitions(img) || []).forEach((p, i) => {
    const from = p.start * SEC,
      part = { type: 'f', ...o, blk: 'part', disk: node, start: p.start, mtime: node.mtime };
    Object.defineProperty(part, 'content', {
      enumerable: true,
      get: () => node.content.slice(from, from + p.count * SEC),
      set: (v) => {
        node.content = splice(node.content, from, v);
      },
    });
    h.fs.n.set(`/dev/${name}${i + 1}`, part);
  });
  return node;
}

export function installForensics({ def, opt, E }) {
  /* ---- everyday tools ---- */
  def('lsblk', (x) => {
    const D = x.fs
        .list('/dev')
        .map((n) => [n, x.fs.get('/dev/' + n)])
        .filter(([, n]) => n.blk),
      at = (n) =>
        [...(x.fs.mounts || [])]
          .filter(([, m]) => m.src === '/dev/' + n)
          .map(([p]) => p)
          .join(' ');
    const row = (n, size, ro, type, m, model = '') =>
      x.out(`${pad(n, 14)}${lpad(size, 6)}  ${ro}  ${pad(type, 5)} ${pad(m, 12)}${model}\n`.replace(/ +\n$/, '\n'));
    x.out(`${pad('NAME', 14)}${lpad('SIZE', 6)}  RO TYPE  ${pad('MOUNTPOINTS', 12)}MODEL\n`);
    row('nvme0n1', '476.9G', 0, 'disk', '');
    row('└─nvme0n1p1', '476.9G', 0, 'part', '/');
    D.forEach(([n, v]) =>
      row(
        v.blk === 'part' ? '└─' + n : n,
        human(v.content.length),
        (v.disk || v).wp ? 1 : 0,
        v.blk,
        at(n),
        v.blk === 'disk' ? v.model : '',
      ),
    );
  });
  def('blockdev', (x) => {
    const dev = x.args.find((a) => a[0] !== '-'),
      n = dev && x.fs.get(x.path(dev));
    if (!dev || !x.args.some((a) => a.startsWith('--'))) throw E('usage: blockdev --setro | --setrw | --getro DEVICE');
    if (!n) throw E(`blockdev: cannot open ${dev}: No such file or directory`);
    if (!n.blk) throw E(`blockdev: ${dev}: not a block device`);
    if (x.u.uid !== 0) throw E(`blockdev: cannot open ${dev}: Permission denied`);
    const d = n.disk || n;
    for (const a of x.args) {
      if (a === '--setro') d.wp = true;
      else if (a === '--setrw') d.wp = false;
      else if (a === '--getro') x.out(`${d.wp ? 1 : 0}\n`);
      else if (a.startsWith('--')) throw E(`blockdev: unknown option '${a}'`);
    }
    x.w.emit('fs', { host: x.h.name, path: x.path(dev) });
  });
  const units = (v) => {
    const m = String(v).match(/^(\d+)([kKmMgG]?)B?$/);
    if (!m) throw E(`dd: invalid number: '${v}'`);
    return m[1] * ({ k: 1024, m: 1048576, g: 1073741824 }[m[2].toLowerCase()] || 1);
  };
  def('dd', async (x) => {
    const o = {};
    for (const a of x.args) {
      const [k, v] = a.split(/=(.*)/s);
      if (
        v == null ||
        !['if', 'of', 'bs', 'count', 'skip', 'seek', 'conv', 'status', 'iflag', 'oflag', 'ibs', 'obs'].includes(k)
      )
        throw E(`dd: unrecognized operand '${a}'`);
      o[k] = v;
    }
    const bs = units(o.bs ?? 512),
      skip = units(o.skip ?? 0) * bs,
      max = o.count != null ? units(o.count) * bs : Infinity,
      dst = o.of && x.path(o.of),
      dn = dst && x.fs.get(dst),
      dev = dn?.blk && dn;
    if (!bs) throw E("dd: invalid number: '0'");
    let s;
    if (/^\/dev\/(zero|urandom)$/.test(o.if || '')) s = '\0'.repeat(Math.min(max, dev ? dev.content.length : 1 << 24));
    else s = (o.if ? x.read(o.if) : (x.stdin ?? '')).slice(skip, skip + max);
    if (dn && (dn.disk || dn).wp) throw E(`dd: failed to open '${o.of}': Read-only file system`);
    const seek = units(o.seek ?? 0) * bs;
    if (o.of) {
      if (dev) {
        x.write(o.of, splice(dev.content, seek, s).slice(0, dev.content.length));
      } else x.write(o.of, seek ? splice((dn?.content || '').padEnd(seek, '\0'), seek, s) : s);
    } else x.out(s);
    await x.sleep(400);
    const full = Math.floor(s.length / bs),
      rest = s.length % bs ? 1 : 0;
    if (o.status !== 'none')
      x.err(
        `${full}+${rest} records in\n${full}+${rest} records out\n${s.length} bytes${s.length >= 1000 ? ` (${s.length >= 1e6 ? (s.length / 1e6).toFixed(1) + ' MB, ' + (s.length / 1048576).toFixed(1) + ' MiB' : (s.length / 1000).toFixed(1) + ' kB'})` : ''} copied, 0.4 s, ${(s.length / 4e5).toFixed(1)} MB/s\n`,
      );
  });
  def('mount', (x) => {
    const M = (x.fs.mounts ??= new Map()),
      { f, _ } = opt(x.args, 'o t');
    if (!_.length) {
      x.out('/dev/nvme0n1p1 on / type ext4 (rw,relatime)\n');
      for (const [p, m] of M) x.out(`${m.src} on ${p} type ext2 (${m.ro ? 'ro' : 'rw'},relatime)\n`);
      return;
    }
    if (x.u.uid !== 0) throw E('mount: only root can do that. Use sudo.');
    if (_.length < 2) throw E('usage: mount [-o ro,loop,offset=BYTES] SOURCE FOLDER');
    const [src, dir] = _,
      sp = x.path(src),
      dp = x.path(dir),
      n = x.fs.get(sp),
      O = String(f.o || '').split(','),
      D = x.fs.get(dp);
    if (f.r) O.push('ro');
    if (!n) throw E(`mount: ${dir}: special device ${src} does not exist.`);
    if (n.type === 'd') throw E(`mount: ${dir}: ${src} is a folder, not a disk or an image.`);
    if (D?.type !== 'd') throw E(`mount: ${dir}: mount point does not exist.`);
    if (M.has(dp)) throw E(`mount: ${dir}: something is already mounted there. umount it first.`);
    const off = units(O.find((a) => a.startsWith('offset='))?.slice(7) ?? 0) / SEC,
      v = Number.isInteger(off) && openFs(n.content, off);
    if (!v)
      throw E(
        `mount: ${dir}: wrong fs type, bad option, bad superblock on ${src}.${partitions(n.content) && !off ? '\n       This is a whole disk. The file system starts at its partition: use offset=BYTES.' : ''}`,
        32,
      );
    const wp = (n.disk || n).wp,
      ro = O.includes('ro') || wp;
    if (wp && !O.includes('ro')) x.err(`mount: ${dir}: WARNING: source write-protected, mounted read-only.\n`);
    if (!ro) {
      n.content = touchFs(n.content, off);
      x.w.emit('fs', { host: x.h.name, path: sp });
    }
    const who = (u) => Object.values(x.h.users).find((k) => k.uid === u)?.name || (u ? String(u) : 'root');
    for (const e of v.walk())
      if (!e.del) {
        const i = v.inode(e.ino),
          t = dp + e.path;
        if (e.dir) x.fs.mkdirp(t, { owner: who(i.uid), group: who(i.gid), mode: i.mode, mtime: i.m * 1000 });
        else x.fs.put(t, v.read(e.ino), { owner: who(i.uid), group: who(i.gid), mode: i.mode, mtime: i.m * 1000 });
      }
    M.set(dp, { src: sp, ro, off });
    x.w.emit('fs', { host: x.h.name, path: dp });
  });
  def('umount', (x) => {
    if (x.u.uid !== 0) throw E('umount: only root can do that. Use sudo.');
    const a = x.args.find((q) => q[0] !== '-'),
      M = x.fs.mounts || new Map(),
      p = a && x.path(a),
      dir = M.has(p) ? p : [...M].find(([, m]) => m.src === p)?.[0];
    if (!dir) throw E(a ? `umount: ${a}: not mounted.` : 'usage: umount FOLDER');
    if (x.sh.f.cwd === dir || x.sh.f.cwd.startsWith(dir + '/')) throw E(`umount: ${a}: target is busy.`);
    M.delete(dir);
    for (const k of x.fs.walk(dir)) if (k !== dir) x.fs.n.delete(k);
    x.w.emit('fs', { host: x.h.name, path: dir });
  });
  def('cmp', (x) => {
    const [a, b] = x.args.filter((q) => q[0] !== '-'),
      quiet = x.args.includes('-s');
    if (!b) throw E('cmp: missing operand. usage: cmp FILE1 FILE2');
    const A = x.read(a),
      B = x.read(b);
    if (A === B) return 0;
    if (quiet) return 1;
    const n = Math.min(A.length, B.length);
    let i = 0;
    while (i < n && A[i] === B[i]) i++;
    if (i === n) x.err(`cmp: EOF on ${A.length < B.length ? a : b} after byte ${n}\n`);
    else x.out(`${a} ${b} differ: byte ${i + 1}, line ${A.slice(0, i).split('\n').length}\n`);
    return 1;
  });
  def('unzip', (x) => {
    const { f, _ } = opt(x.args, 'd'),
      a = _[0];
    if (!a) throw E('usage: unzip [-l] FILE.zip [-d FOLDER]');
    const z = unzip(x.read(a));
    x.out(`Archive:  ${a}\n`);
    if (!z) throw E('  End-of-central-directory signature not found. This is not a zip archive.', 9);
    if (z.from)
      x.err(
        `warning [${a}]:  ${z.from} extra bytes at beginning or within zipfile\n  (attempting to process anyway)\n`,
      );
    if (f.l) {
      x.out(
        `  Length  Name\n---------  ----\n${z.files.map((q) => `${lpad(q.c.length, 9)}  ${q.name}\n`).join('')}---------  ----\n${lpad(
          z.files.reduce((s, q) => s + q.c.length, 0),
          9,
        )}  ${z.files.length} file${z.files.length === 1 ? '' : 's'}\n`,
      );
      return;
    }
    const to = f.d || '.';
    for (const q of z.files) {
      const p = (to === '.' ? '' : to.replace(/\/$/, '') + '/') + q.name,
        dir = x.path(p).replace(/\/[^/]*$/, '');
      if (!x.fs.get(dir)) {
        if (!x.fs.canCreate(x.u, x.fs.get(x.path(to)) ? dir : x.path(to)))
          throw E(`checkdir: cannot create extraction directory: ${to}\n          Permission denied`);
        x.fs.mkdirp(dir, { owner: x.u.name, group: x.u.name });
      }
      x.write(p, q.c);
      x.out(` extracting: ${p}\n`);
    }
  });
  def('iconv', (x) => {
    const { f, _ } = opt(x.args, 'f t'),
      s = x.input(_),
      from = String(f.f || 'utf-8').toLowerCase();
    const r = /utf-?16/.test(from) ? s.replace(/([\s\S])\0/g, '$1') : s;
    x.out(x.tty && r && !r.endsWith('\n') ? r + '\n' : r);
  });

  /* ---- The Sleuth Kit ---- */
  const image = (x, val = 'o') => {
    const { f, _ } = opt(x.args, val),
      a = _[0];
    if (!a)
      throw E(
        `usage: ${{ fls: 'fls [-r] [-d] [-p] [-m /] -o SECTOR IMAGE [INODE]', icat: 'icat -o SECTOR IMAGE INODE', istat: 'istat -o SECTOR IMAGE INODE' }[x.name] || x.name + ' -o SECTOR IMAGE'}`,
      );
    const s = x.read(a),
      o = +(f.o || 0),
      v = openFs(s, o);
    if (!v)
      throw E(
        partitions(s) && !f.o
          ? 'Cannot determine file system type (this is a whole disk, and no partition was given with -o)'
          : `Cannot determine file system type${f.o ? ` (nothing starts at sector ${f.o})` : ''}`,
      );
    return { v, f, rest: _.slice(1), s, a };
  };
  const ino = (v, q, what) => {
    if (q == null) throw E(`usage: ${what} -o SECTOR IMAGE INODE`);
    const n = /^\d+$/.test(q) && v.inode(+q);
    if (!n || n.none) throw E(`${what}: Metadata address ${q} is not in use on this image. fls lists the numbers.`);
    return n;
  };
  def('mmls', (x) => {
    const a = x.args.find((q) => q[0] !== '-');
    if (!a) throw E('usage: mmls IMAGE');
    const s = x.read(a),
      P = partitions(s);
    if (!P) throw E('Cannot determine partition type');
    const n10 = (n) => String(n).padStart(10, '0');
    let i = 0,
      pos = 0;
    const row = (slot, st, end, d) =>
      x.out(
        `${String(i++).padStart(3, '0')}:  ${pad(slot, 9)} ${n10(st)}   ${n10(end)}   ${n10(end - st + 1)}   ${d}\n`,
      );
    x.out(
      'DOS Partition Table\nOffset Sector: 0\nUnits are in 512-byte sectors\n\n      Slot      Start        End          Length       Description\n',
    );
    row('Meta', 0, 0, 'Primary Table (#0)');
    for (const p of P) {
      if (p.start > pos) row('-------', pos, p.start - 1, 'Unallocated');
      row(`000:${String(p.slot).padStart(3, '0')}`, p.start, p.start + p.count - 1, p.name);
      pos = p.start + p.count;
    }
    const all = s.length / SEC;
    if (all > pos) row('-------', pos, all - 1, 'Unallocated');
  });
  def('fsstat', (x) => {
    const { v } = image(x);
    x.out(
      `FILE SYSTEM INFORMATION\n--------------------------------------------\nFile System Type: Ext2\nVolume Name: ${v.label}\n\nLast Written at: ${isoTime(v.wtime)}\nLast Mounted at: ${isoTime(v.mtime)}\nMounted ${v.mounts} times\n\nCONTENT INFORMATION\n--------------------------------------------\nBlock Range: 0 - ${v.blocks - 1}\nBlock Size: ${BLK}\nFree Blocks: ${v.free().length}\nInode Range: 1 - ${v.inodes}\nRoot Directory: 2\n`,
    );
  });
  def('fls', (x) => {
    const { v, f, rest } = image(x, 'o m f i z s'),
      at = rest[0] ? +rest[0] : 2;
    if (!v.inode(at)?.dir) throw E(`fls: ${rest[0]} is not a folder`);
    const deep = f.r,
      L = deep ? v.walk(at) : v.dir(at).map((e) => ({ ...e, path: '/' + e.name, depth: 0 }));
    for (const e of L) {
      if (f.d && !e.del) continue;
      if (f.D && !e.dir) continue;
      if (f.F && e.dir) continue;
      const n = v.inode(e.ino),
        ty = e.dir ? 'd' : 'r',
        re = e.del && n.used;
      if (f.m) {
        const pre = f.m === true ? '' : String(f.m).replace(/\/$/, '');
        x.out(
          `0|${pre}${e.path}${e.del ? ` (deleted${re ? '-realloc' : ''})` : ''}|${e.ino}|${ty}/${ty}${rwx(n)}|${n.uid}|${n.gid}|${n.size}|${n.a}|${n.m}|${n.c}|${n.b}\n`,
        );
        continue;
      }
      x.out(
        `${f.p || !e.depth ? '' : '+'.repeat(e.depth) + ' '}${ty}/${ty} ${e.del ? '* ' : ''}${e.ino}${re ? '(realloc)' : ''}:\t${f.p ? e.path.slice(1) : e.name}\n`,
      );
    }
  });
  def('icat', (x) => {
    const { v, rest } = image(x),
      n = ino(v, rest[0], 'icat'),
      s = v.read(n.ino);
    if (n.dir) throw E(`icat: ${n.ino} is a folder. fls lists it.`);
    if (!s && n.d) x.err(`icat: inode ${n.ino} no longer knows where its data was (0 blocks)\n`);
    if (x.tty && isBinary(s))
      throw E(`icat: this is binary data (${human(s.length)}), not shown on screen. Send it to a file with >`);
    x.out(s);
  });
  def('istat', (x) => {
    const { v, rest } = image(x),
      n = ino(v, rest[0], 'istat');
    x.out(
      `inode: ${n.ino}\n${n.used ? 'Allocated' : 'Not Allocated'}\nuid / gid: ${n.uid} / ${n.gid}\nmode: ${n.dir ? 'd' : 'r'}/${n.dir ? 'd' : 'r'}${rwx(n)}\nsize: ${n.size}\nnum of links: ${n.links}\n\nInode Times:\nAccessed:\t${isoTime(n.a)}\nFile Modified:\t${isoTime(n.m)}\nInode Modified:\t${isoTime(n.c)}\nFile Created:\t${isoTime(n.b)}\n${n.d ? `Deleted:\t${isoTime(n.d)}\n` : ''}\nDirect Blocks:\n${
        n.n
          ? Array.from({ length: n.n }, (_, i) => n.blk + i)
              .join(' ')
              .replace(/((?:\S+ ){8})/g, '$1\n')
          : '(none: the list was cleared)'
      }\n`,
    );
  });
  def('blkls', (x) => {
    const { v } = image(x),
      s = v
        .free()
        .map((i) => v.block(i))
        .join('');
    if (x.tty)
      throw E(
        `blkls: ${human(s.length)} of unallocated data, not shown on screen. Send it to a file with > or into strings with |`,
      );
    x.out(s);
  });
  def('mactime', (x) => {
    const { f, _ } = opt(x.args, 'b z');
    const s = f.b ? x.read(f.b) : x.stdin;
    if (s == null) throw E('usage: mactime -b BODYFILE [DATE]   for example: mactime -b body.txt 2026-12-27');
    const [from, to] = (_[0] || '')
      .split('..')
      .map((d) => (d ? new Date(d.length === 10 ? d + 'T00:00:00' : d).getTime() / 1000 : null));
    if (Number.isNaN(from) || Number.isNaN(to)) throw E(`mactime: invalid date: ${_[0]}`);
    const R = new Map();
    let ok = 0;
    for (const l of s.split('\n')) {
      const q = l.split('|');
      if (q.length !== 11) continue;
      ok++;
      const [, name, i, mode, u, g, size, a, m, ch, b] = q;
      [
        [m, 'm', 0],
        [a, 'a', 1],
        [ch, 'c', 2],
        [b, 'b', 3],
      ].forEach(([t, k, at]) => {
        if (!+t || (from && +t < from) || (to && +t > to)) return;
        const key = `${String(t).padStart(11, '0')}|${name}`;
        const r = R.get(key) || { t: +t, f: ['.', '.', '.', '.'], mode, u, g, size, i, name };
        r.f[at] = k;
        R.set(key, r);
      });
    }
    if (!ok) throw E('mactime: this is not a body file. Make one with: fls -r -m / -o SECTOR IMAGE > body.txt');
    for (const [, r] of [...R].sort((p, q) => (p[0] < q[0] ? -1 : 1)))
      x.out(
        `${longTime(r.t)} ${lpad(r.size, 8)} ${r.f.join('')} ${r.mode} ${pad(r.u, 5)} ${pad(r.g, 5)} ${pad(r.i, 5)} ${r.name}\n`,
      );
  });

  /* ---- carving, photos, memory ---- */
  def('foremost', async (x) => {
    const { f, _ } = opt(x.args, 'i o t'),
      a = f.i || _[0];
    if (!a) throw E('usage: foremost [-t jpg,pdf,zip] -i IMAGE -o FOLDER');
    const s = x.read(a),
      out = f.o || 'output',
      d = x.path(out);
    if (x.fs.get(d) && x.fs.list(d).length)
      throw E(`ERROR: ${out} is not empty\n        Please specify another directory or run with -T.`);
    if (!x.fs.canCreate(x.u, d)) throw E(`foremost: ${out}: Permission denied`);
    x.out(`Processing: ${a}\n|`);
    await x.sleep(700);
    const types =
        f.t && f.t !== 'all'
          ? String(f.t)
              .split(',')
              .map((t) => (t === 'jpeg' ? 'jpg' : t))
          : null,
      F = carve(s, types),
      own = { owner: x.u.name, group: x.u.name };
    x.fs.mkdirp(d, own);
    let log = `Foremost version 1.5.7\nFile: ${a}\nLength: ${human(s.length)}\n\nNum\t Name (bs=512)\t   Size\t File Offset\n\n`;
    F.forEach((q, i) => {
      const name = `${String(Math.floor(q.at / SEC)).padStart(8, '0')}.${q.kind}`;
      x.fs.mkdirp(`${d}/${q.kind}`, own);
      x.fs.put(`${d}/${q.kind}/${name}`, q.c, { ...own, mtime: Date.now() });
      log += `${i}:\t${name}\t ${lpad(human(q.c.length), 6)}\t ${lpad(q.at, 10)}\n`;
    });
    log += `\n${F.length} FILES EXTRACTED\n`;
    x.fs.put(`${d}/audit.txt`, log, { ...own, mtime: Date.now() });
    x.out(`*|\n${F.length} file${F.length === 1 ? '' : 's'} extracted to ${out}\n`);
    x.w.emit('fs', { host: x.h.name, path: d });
    return F.length ? 0 : 1;
  });
  def('exiftool', (x) => {
    const F = x.args.filter((a) => a[0] !== '-'),
      want = x.args.filter((a) => /^-[A-Za-z]/.test(a)).map((a) => a.slice(1).toLowerCase());
    if (!F.length) throw E('usage: exiftool [-TAG] FILE...');
    let n = 0,
      bad = 0;
    for (const a of F) {
      let s;
      try {
        s = x.read(a);
      } catch {
        x.err(`Error: File not found - ${a}\n`);
        bad++;
        continue;
      }
      n++;
      const kind = describe(s) || (s ? 'ASCII text' : 'empty'),
        meta =
          exifOf(s) ||
          (s.startsWith('%PDF-')
            ? [...s.slice(0, 600).matchAll(/\/([A-Z]\w+) \(([^)]*)\)/g)].map((m) => [
                m[1].replace(/([a-z])([A-Z])/g, '$1 $2'),
                m[2],
              ])
            : []),
        ty = s.startsWith('\xff\xd8')
          ? ['JPEG', 'image/jpeg']
          : s.startsWith('%PDF')
            ? ['PDF', 'application/pdf']
            : s.startsWith('PK')
              ? ['ZIP', 'application/zip']
              : /^ASCII/.test(kind)
                ? ['TXT', 'text/plain']
                : ['unknown', 'application/octet-stream'];
      const nd = x.fs.get(x.path(a)),
        R = [
          ['File Name', basename(a)],
          ['File Size', s.length >= 1000 ? `${(s.length / 1000).toFixed(1)} kB` : `${s.length} bytes`],
          ['File Modification Date/Time', isoTime(nd.mtime / 1000).replaceAll('-', ':')],
          ['File Type', ty[0]],
          ['MIME Type', ty[1]],
          ...meta,
        ].filter(
          ([k]) =>
            !want.length ||
            want.some((w) => {
              const t = k.toLowerCase().replace(/\W/g, '');
              return w.endsWith('*') ? t.startsWith(w.slice(0, -1)) : t === w;
            }),
        );
      if (F.length > 1) x.out(`======== ${a}\n`);
      R.forEach(([k, v]) => x.out(`${pad(k, 32)}: ${v}\n`));
    }
    if (F.length > 1) x.out(`${lpad(n, 5)} image files read\n`);
    return bad ? 1 : 0;
  });
  const PLUG = {
    info: ['Variable\tValue', (m) => Object.entries(m.os).map((e) => e.join('\t'))],
    pslist: [
      'PID\tPPID\tImageFileName\tCreateTime',
      (m, P) => P.map((p) => `${p.pid}\t${p.ppid}\t${pad(p.name, 14)}\t${isoTime(p.t)}`),
    ],
    pstree: [
      'PID\tPPID\tImageFileName\tCreateTime',
      (m, P) => {
        const out = [],
          go = (p, d) => {
            out.push(`${d ? '*'.repeat(d) + ' ' : ''}${p.pid}\t${p.ppid}\t${pad(p.name, 14)}\t${isoTime(p.t)}`);
            m.procs.filter((q) => q.ppid === p.pid && q !== p).forEach((q) => go(q, d + 1));
          };
        P.filter((p) => P.length < m.procs.length || !m.procs.some((q) => q.pid === p.ppid)).forEach((p) => go(p, 0));
        return out;
      },
    ],
    cmdline: ['PID\tProcess\tArgs', (m, P) => P.map((p) => `${p.pid}\t${pad(p.name, 14)}\t${p.cmd || '-'}`)],
    netscan: [
      'Proto\tLocalAddr\tForeignAddr\tState\tPID\tOwner',
      (m, P) =>
        m.net
          .filter((n) => P.some((p) => p.pid === n.pid))
          .map(
            (n) =>
              `${n.proto || 'TCPv4'}\t${pad(n.local, 20)}\t${pad(n.peer, 20)}\t${pad(n.state, 11)}\t${n.pid}\t${m.procs.find((p) => p.pid === n.pid)?.name}`,
          ),
    ],
    memmap: null,
  };
  def('vol volatility3', async (x) => {
    const { f, _ } = opt(x.args, 'f o pid'),
      name = (_[0] || '')
        .replace(/^windows\./, '')
        .toLowerCase()
        .replace(/\.(\w+)$/, '');
    if (!f.f) throw E('usage: vol -f MEMORY-IMAGE PLUGIN   for example: vol -f ws12.mem windows.pslist');
    const m = readMemory(x.read(f.f));
    if (!m) throw E(`Unsatisfied requirement: ${f.f} is not a memory image`);
    if (!Object.hasOwn(PLUG, name))
      throw E(
        `vol: error: argument PLUGIN: invalid choice ${_[0] || '(none)'} (choose from ${Object.keys(PLUG)
          .map((k) => 'windows.' + k)
          .join(', ')})`,
      );
    const pid = f.pid && f.pid !== true ? String(f.pid).split(',').map(Number) : null,
      P = pid ? m.procs.filter((p) => pid.includes(p.pid)) : m.procs;
    x.err('Volatility 3 Framework 2.7.0\n');
    await x.sleep(500);
    if (name === 'memmap') {
      if (!pid || !f.dump) throw E('usage: vol -f MEMORY-IMAGE -o FOLDER windows.memmap --pid NUMBER --dump');
      if (!P.length) throw E(`No process with the number ${f.pid} in this image`);
      const dir = f.o || '.';
      if (x.fs.get(x.path(dir))?.type !== 'd') throw E(`vol: error: ${dir}: No such file or directory`);
      for (const p of P) {
        const n = `${dir === '.' ? '' : dir.replace(/\/$/, '') + '/'}pid.${p.pid}.dmp`;
        x.write(n, m.dump(p));
        x.out(`${p.pid}\t${p.name}\t${n}\t${human(p.len)}\n`);
      }
      return 0;
    }
    const [head, fn] = PLUG[name];
    x.out(`\n${head}\n\n${fn(m, P).join('\n')}\n`);
  });
}
