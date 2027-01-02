import { FS } from './fs.js';
import { md5, sha256, syslogDate, clfDate, isIp, net24, inCidr, rand } from './util.js';
import { Shell } from './shell.js';
import { cidr, macOf } from './net.js';
import { BASE_BIN, OFFENSIVE_BIN } from './commands.js';

/* World: one self-contained simulated network. Nothing in here can open a real socket. */
export class World {
  constructor({ speed = 1 } = {}) {
    this.speed = speed;
    this.hosts = {};
    this.dns = {};
    this.events = [];
    this.packets = [];
    this.seq = 0;
    this.subs = new Set();
    this.listeners = new Map();
    this.timers = new Set();
    this.evid = 0;
    this.paused = false;
    this.dead = false;
    this.mail = [];
    this.alerts = [];
    this.rules = [];
    this.data = {};
    this.routes = {
      '10.10.14': ['10.10.10'],
      '10.10.10': ['10.10.14', '203.0.113', '198.51.100'],
      '203.0.113': ['10.10.10'],
      '198.51.100': ['10.10.10'],
      '10.10.20': ['203.0.113', '198.51.100'],
    };
  }
  /* ---- events ---- */
  on(fn) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  emit(type, data = {}) {
    if (this.dead) return data;
    const e = { type, ...data };
    for (const f of [...this.subs]) f(e);
    return e;
  }
  dispose() {
    this.dead = true;
    this.timers.forEach(clearTimeout);
    this.subs.clear();
  }
  every(ms, fn) {
    let id;
    const go = () => {
      this.timers.delete(id);
      if (this.dead) return;
      id = setTimeout(
        async () => {
          try {
            if (!this.paused && !this.dead) await fn();
          } catch (e) {
            if (e?.name !== 'AbortError') console.error(e);
          }
          go();
        },
        ms * this.speed || 20,
      );
      this.timers.add(id);
    };
    go();
    return () => {
      clearTimeout(id);
    };
  }
  after(ms, fn) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      if (!this.dead) fn();
    }, ms * this.speed);
    this.timers.add(id);
  }
  async sleep(ms, signal) {
    let left = signal?.hurry ? 1 : ms * this.speed; // hurry: an attack that is played back
    do {
      const step = Math.min(left, 200);
      await new Promise((r) => setTimeout(r, step));
      if (!this.paused) left -= step;
      if (signal?.aborted || this.dead) throw new DOMException('interrupted', 'AbortError');
    } while (left > 0);
  }
  /* ---- hosts ---- */
  addHost(def) {
    const h = new Host(this, def);
    this.hosts[h.name] = h;
    for (const n of [h.name, ...(def.dns || [])]) this.dns[n] = h.nics[0].addrs[0].ip;
    this.emit('hosts');
    return h;
  }
  removeHost(name) {
    const h = this.hosts[name];
    if (!h) return;
    delete this.hosts[name];
    for (const k in this.dns) if (h.ips.includes(this.dns[k])) delete this.dns[k];
    this.emit('hosts');
  }
  byIp(ip) {
    return Object.values(this.hosts).find((h) => h.ips.includes(ip));
  }
  resolve(name, from) {
    if (!name) return null;
    if (name === 'localhost') return '127.0.0.1';
    if (isIp(name)) return name;
    const e = from?.fs
      .read('/etc/hosts')
      .split('\n')
      .map((l) => l.trim().split(/\s+/))
      .find((a) => a.slice(1).includes(name));
    if (e) return e[0];
    if (this.strictDns && from && !this.nameservers(from).some((s) => this.dnsUp(from, s))) return null;
    let n = name;
    for (let i = 0; i < 6; i++) {
      const cn = this.zone?.[n]?.find((r) => r[0] === 'CNAME');
      if (!cn) break;
      n = cn[1];
    }
    return this.dns[n] || this.zone?.[n]?.find((r) => r[0] === 'A')?.[1] || null;
  }
  nameservers(h) {
    return [...h.fs.read('/etc/resolv.conf').matchAll(/^\s*nameserver\s+(\S+)/gm)].map((m) => m[1]);
  }
  dnsUp(h, ip) {
    return !this.strictDns || this.reach(h, ip, 53).state === 'open';
  }
  srcIp(h, dst) {
    return h.ips.find((i) => net24(i) === net24(dst)) || h.ips[0];
  }
  routable(a, b) {
    if (!a || !b) return false;
    if (this.routed) {
      const h = this.byIp(a);
      if (h) return a === b || this.trip(h, b, null).ok;
    }
    return a === b || net24(a) === net24(b) || !!this.routes[net24(a)]?.includes(net24(b));
  }
  /* ---- routed worlds (w.routed = true): packets walk from router to router ---- */
  route(h, dst) {
    let best = null;
    const take = (r) => {
      if (!best || r.plen > best.plen) best = r;
    };
    const linked = (ip) => {
      for (const n of h.nics)
        if (n.up)
          for (const a of n.addrs) if (cidr(`${ip}/${a.plen}`).net === cidr(`${a.ip}/${a.plen}`).net) return { n, a };
      return null;
    };
    for (const n of h.nics)
      if (n.up)
        for (const a of n.addrs)
          if (inCidr(dst, `${a.ip}/${a.plen}`)) take({ plen: a.plen, via: null, dev: n.dev, src: a.ip, seg: n.seg });
    for (const r of h.rt)
      if (inCidr(dst, r.dst)) {
        const l = r.via ? linked(r.via) : null;
        if (l) take({ plen: cidr(r.dst).plen, via: r.via, dev: l.n.dev, src: l.a.ip, seg: l.n.seg });
      }
    return best;
  }
  nicOn(ip, seg) {
    for (const h of Object.values(this.hosts))
      if (!h.down)
        for (const n of h.nics) if (n.up && n.seg === seg && n.addrs.some((a) => a.ip === ip)) return { h, n };
    return null;
  }
  byMac(mac, seg) {
    for (const h of Object.values(this.hosts))
      if (!h.down) for (const n of h.nics) if (n.up && n.seg === seg && n.mac === mac) return { h, n };
    return null;
  }
  /* which card answers for this next hop? ARP spoofing changes the answer. */
  neighbour(h, ip, seg) {
    const e = h.arp[ip];
    if (e?.perm) return this.byMac(e.mac, seg);
    const real = this.nicOn(ip, seg),
      s = this.spoof;
    if (
      s &&
      s.seg === seg &&
      s.ips.includes(ip) &&
      this.hosts[s.by] &&
      !this.hosts[s.by].down &&
      !this.hosts[s.by].isolated &&
      h.name !== s.by
    )
      return { h: this.hosts[s.by], n: this.hosts[s.by].nics.find((n) => n.seg === seg) };
    return real;
  }
  walk(from, dst, port, reply) {
    const hops = [];
    let cur = from,
      src = null;
    if (from.ips.includes(dst)) return { ok: true, hops, src: dst, host: from };
    for (let i = 0; i < 30; i++) {
      const r = this.route(cur, dst);
      if (!r) return { ok: false, why: 'noroute', at: cur, hops, src };
      src ??= r.src;
      const nh = r.via || dst,
        m = this.neighbour(cur, nh, r.seg);
      if (!cur.arp[nh]?.perm) cur.arp[nh] = { mac: m?.n.mac || null, dev: r.dev };
      if (!m) return { ok: false, why: 'hostdown', at: cur, hops, src };
      const n = m.h;
      hops.push({ host: n, ip: n.ips.includes(nh) ? nh : m.n.addrs[0]?.ip });
      if (n.ips.includes(dst)) return { ok: true, hops, src, host: n };
      if (!n.forward || n.isolated) return { ok: false, why: 'noforward', at: n, hops, src };
      if (!reply && port != null && !n.forwards(src, dst, port))
        return { ok: false, why: 'filtered', at: n, hops, src };
      cur = n;
    }
    return { ok: false, why: 'loop', at: cur, hops, src };
  }
  /* there and back again: an answer needs a route home too */
  trip(from, dst, port) {
    const p = this.walk(from, dst, port);
    if (!p.ok || p.host === from) return p;
    if (p.host.isolated || from.isolated) return { ...p, ok: false, why: 'isolated' };
    const b = this.walk(p.host, p.src, port, true);
    return b.ok ? p : { ...p, ok: false, why: 'noreturn', at: b.at, back: b };
  }
  learn(h, ip) {
    if (this.routed) {
      this.walk(h, ip, null);
      return;
    }
    const near = h.ips.some((i) => net24(i) === net24(ip));
    const o = near && this.byIp(ip);
    if (o) h.arp[ip] ??= { mac: o.nics.find((n) => n.addrs.some((a) => a.ip === ip))?.mac, dev: 'eth0' };
  }
  /* reach(), with the packets it would put on the wire */
  knock(from, dst, port) {
    const r = this.reach(from, dst, port);
    if (r.src === '127.0.0.1' || !r.src || r.state === 'unreachable') return r;
    const sport = rand(40000, 60000),
      seq = rand(1e5, 9e8),
      C = { src: r.src, dst, sport, dport: port, proto: 'TCP' },
      S = { src: dst, dst: r.src, sport: port, dport: sport, proto: 'TCP' };
    this.pkt({ ...C, flags: 'S', seq });
    if (r.state === 'open') {
      this.pkt({ ...S, flags: 'S.', seq: seq + 5077, ack: seq + 1 });
      this.pkt({ ...C, flags: '.', ack: 1 });
    } else if (r.state === 'closed') this.pkt({ ...S, flags: 'R.', ack: seq + 1 });
    else {
      this.pkt({ ...C, flags: 'S', seq });
      this.pkt({ ...C, flags: 'S', seq });
    }
    return { ...r, sport };
  }
  /* from: Host or raw IP string */
  reach(from, dst, port) {
    let src = typeof from === 'string' ? from : null;
    if (dst === '127.0.0.1' && !src) {
      const s = from.svcOn(port);
      return { state: s ? 'open' : 'closed', host: from, svc: s, src: '127.0.0.1' };
    }
    const h = this.byIp(dst);
    if (this.routed && typeof from !== 'string') {
      if (h === from) {
        const s = h.svcOn(port);
        return { state: s ? 'open' : 'closed', host: h, svc: s, src: dst };
      }
      const t = this.trip(from, dst, port);
      if (!t.ok)
        return {
          state: t.why === 'filtered' ? 'filtered' : 'unreachable',
          host: t.why === 'filtered' ? h : null,
          src: t.src,
        };
      if (!h.fwAllows(t.src, port)) return { state: 'filtered', host: h, src: t.src };
      const s = h.svcOn(port);
      return { state: s && s.bind !== '127.0.0.1' ? 'open' : 'closed', host: h, svc: s, src: t.src };
    }
    if (!src) src = from.ips.find((i) => this.routable(i, dst));
    if (!h || h.down || !src || !this.routable(src, dst) || from.isolated)
      return { state: 'unreachable', host: null, src };
    if (h === from) {
      const s = h.svcOn(port);
      return { state: s ? 'open' : 'closed', host: h, svc: s, src };
    }
    if (!h.fwAllows(src, port)) return { state: 'filtered', host: h, src };
    const s = h.svcOn(port);
    return { state: s && s.bind !== '127.0.0.1' ? 'open' : 'closed', host: h, svc: s, src };
  }
  /* ---- telemetry ---- */
  log(host, src, msg, meta = {}) {
    const t = meta.t || Date.now();
    const file =
      {
        auth: '/var/log/auth.log',
        web: '/var/log/nginx/access.log',
        fw: '/var/log/ufw.log',
        sys: '/var/log/syslog',
        proc: '/var/log/audit.log',
        mail: '/var/log/mail.log',
      }[src] || '/var/log/syslog';
    const line = src === 'web' ? msg : `${syslogDate(t)} ${host.name} ${msg}`;
    host.fs.append(file, line + '\n');
    const ev = { id: ++this.evid, t, host: host.name, source: src, msg, sev: 'info', ...meta };
    this.events.push(ev);
    if (this.events.length > 6000) this.events.splice(0, 1000);
    this.emit('log', { ev });
    return ev;
  }
  pkt(p) {
    this.packets.push({ no: ++this.seq, t: Date.now(), ...p });
    if (this.packets.length > 3000) this.packets.shift();
    this.emit('pkt');
  }
  /* ---- http ---- */
  async http(from, { url, method = 'GET', headers = {}, body = '', cookies = {} }) {
    let u;
    try {
      u = new URL(/^\w+:\/\//.test(url) ? url : 'http://' + url);
    } catch {
      return { status: 0, err: `Could not parse the address: ${url}` };
    }
    const srcH = typeof from === 'string' ? null : from;
    const ip = this.resolve(u.hostname, srcH);
    if (!ip) return { status: 0, err: `Could not resolve host: ${u.hostname}` };
    const port = +u.port || (u.protocol === 'https:' ? 443 : 80);
    let page;
    try {
      page = decodeURIComponent(u.pathname);
    } catch {
      page = u.pathname;
    } // a stray % is sent as it is
    const r = this.reach(from, ip, port);
    const lsn = this.listeners.get(`${ip}:${port}`);
    if (lsn?.http) {
      const q = u.pathname + u.search;
      lsn.http({ method, path: q, from: r.src, headers, body });
      this.emit('exfil', { url, path: q });
      return { status: 200, headers: {}, body: 'ok' };
    }
    if (r.state === 'unreachable')
      return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: No route to host` };
    if (r.state === 'filtered')
      return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection timed out` };
    if (r.state === 'closed')
      return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection refused` };
    const sport = this.knock(from, ip, port).sport || rand(40000, 60000);
    if (!r.svc.site) return { status: 0, err: `Received non-HTTP response from ${u.hostname}:${port}` };
    const form = Object.fromEntries(new URLSearchParams(body));
    const req = {
      method,
      url: u,
      path: page,
      q: Object.fromEntries(u.searchParams),
      form,
      headers,
      cookies,
      ip: r.src,
      tls: u.protocol === 'https:',
    };
    if (!req.tls) {
      const head =
        `${method} ${u.pathname + u.search} HTTP/1.1\r\nHost: ${u.host}\r\n` +
        Object.entries(headers)
          .map(([k, v]) => `${k}: ${v}\r\n`)
          .join('') +
        (Object.keys(cookies).length
          ? `Cookie: ${Object.entries(cookies)
              .map((x) => x.join('='))
              .join('; ')}\r\n`
          : '') +
        '\r\n' +
        body;
      this.pkt({
        src: r.src,
        dst: ip,
        proto: 'HTTP',
        flags: 'P.',
        sport,
        dport: port,
        info: `${method} ${u.pathname + u.search} HTTP/1.1`,
        data: head,
      });
    } else
      this.pkt({
        src: r.src,
        dst: ip,
        proto: 'TLSv1.3',
        flags: 'P.',
        sport,
        dport: port,
        info: 'Application Data',
        data: Array.from({ length: 90 }, () => String.fromCharCode(rand(33, 250))).join(''),
      });
    let res;
    try {
      res = await r.svc.site.handle(req, r.host);
    } catch (e) {
      res = { status: 500, body: `<h1>500 Internal Server Error</h1><pre>${e.message}</pre>` };
    }
    res = { status: 200, headers: {}, ...res };
    res.headers = {
      Server: `${r.svc.product.toLowerCase()}/${r.svc.version}`,
      'Content-Type': 'text/html',
      ...res.headers,
    };
    const ua = headers['User-Agent'] || 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0';
    this.log(
      r.host,
      'web',
      `${r.src} - - [${clfDate(Date.now())}] "${method} ${u.pathname + u.search} HTTP/1.1" ${res.status} ${String(res.body || '').length} "-" "${ua}"`,
      { ip: r.src, path: u.pathname + u.search, status: res.status, ua, method, body, type: 'http' },
    );
    if (!req.tls)
      this.pkt({
        src: ip,
        dst: r.src,
        proto: 'HTTP',
        flags: 'P.',
        sport: port,
        dport: sport,
        info: `HTTP/1.1 ${res.status}`,
        data:
          `HTTP/1.1 ${res.status}\r\n` +
          Object.entries(res.headers)
            .map(([k, v]) => `${k}: ${v}\r\n`)
            .join('') +
          '\r\n' +
          String(res.body || '').slice(0, 1500),
      });
    this.emit('http', { req, res, from: srcH?.name || from, host: r.host.name });
    return res;
  }
  /* run one command on a host without a terminal, returning its output */
  async run(host, user, line, extra = {}) {
    const sh = new Shell(this, host, user, { quiet: true, ...extra });
    let out = '';
    const code = await sh.exec(line, {
      out: (s) => (out += s),
      prompt: async () => null,
      signal: extra.signal,
      ...(extra.input == null ? {} : { input: { s: extra.input } }),
    });
    return { out, code };
  }
}

const SHELLS = '/bin/bash';
export class Host {
  constructor(w, d) {
    Object.assign(this, {
      w,
      name: d.name,
      ips: d.ips || [d.ip],
      os: d.os || 'Debian GNU/Linux 12',
      role: d.role || '',
      kind: d.kind || 'server',
      fw: { on: false, def: 'allow', rules: [], bans: new Set(), froutes: [], rdef: 'deny' },
      procs: [],
      svc: {},
      fails: {},
      sessions: [],
      pid: 1200,
      conns: [],
      arp: {},
      rt: [],
      forward: !!d.forward,
    });
    /* network cards. h.ips always lists the addresses that are up. */
    const each = (v, k) => (Array.isArray(v) ? v[k] : v);
    this.nics = this.ips.map((ip, k) => ({
      dev: 'eth' + k,
      mac: macOf(`${d.name}-${k}`),
      up: !(d.nicDown || []).includes(k),
      seg: each(d.seg, k) || net24(ip),
      addrs: [{ ip, plen: each(d.plen, k) || 24 }],
    }));
    this.syncNics();
    if (d.gw) this.rt.push({ dst: '0.0.0.0/0', via: d.gw, dev: 'eth0' });
    for (const [dst, via] of Object.entries(d.rt || {})) this.rt.push({ dst, via, dev: 'eth0' });
    if (this.nics.length > 1)
      for (const r of this.rt)
        r.dev = this.nics.find((n) => n.addrs.some((a) => inCidr(r.via, `${a.ip}/${a.plen}`)))?.dev || r.dev;
    this.fs = new FS(Date.now() - 86400000 * 9);
    const fs = this.fs;
    for (const x of [
      '/bin',
      '/sbin',
      '/etc',
      '/home',
      '/opt',
      '/srv',
      '/usr/bin',
      '/usr/share',
      '/var/log/nginx',
      '/var/www',
      '/var/spool/cron',
      '/proc',
    ])
      fs.mkdirp(x);
    fs.mkdirp('/tmp').mode = 0o1777;
    fs.mkdirp('/root').mode = 0o700;
    this.users = {};
    this.addUser('root', { uid: 0, home: '/root', pass: d.rootPass || null });
    this.addUser('www-data', { uid: 33, home: '/var/www', shell: '/usr/sbin/nologin' });
    for (const [n, o] of Object.entries(d.users || {})) this.addUser(n, o);
    for (const b of [...BASE_BIN, ...(d.attacker ? OFFENSIVE_BIN : []), ...(d.bin || [])])
      fs.put('/usr/bin/' + b, `\x7fELF ${b}`, { mode: 0o755 });
    fs.put('/bin/bash', '\x7fELF bash', { mode: 0o755 });
    fs.put('/bin/sh', '\x7fELF sh', { mode: 0o755 });
    for (const b of ['sudo', 'passwd', 'su']) fs.get('/usr/bin/' + b).mode = 0o4755;
    fs.put('/etc/hostname', this.name + '\n');
    fs.put('/etc/hosts', `127.0.0.1 localhost\n${d.ips?.[0] || d.ip} ${this.name}\n`);
    fs.put('/etc/resolv.conf', `# DNS servers this machine asks\nnameserver ${d.ns || '10.10.10.2'}\n`);
    fs.put('/etc/os-release', `PRETTY_NAME="${this.os}"\nID=${/Arch/.test(this.os) ? 'arch' : 'debian'}\n`);
    fs.put('/etc/sudoers', `root ALL=(ALL:ALL) ALL\n%sudo ALL=(ALL:ALL) ALL\n${(d.sudoers || []).join('\n')}\n`, {
      mode: 0o440,
    });
    fs.put('/etc/crontab', '# m h dom mon dow user command\n17 * * * * root cd / && run-parts /etc/cron.hourly\n');
    fs.mkdirp('/etc/cron.d');
    for (const f of ['auth.log', 'syslog', 'ufw.log', 'audit.log'])
      fs.put('/var/log/' + f, '', { mode: 0o640, group: 'adm' });
    fs.put('/var/log/nginx/access.log', '', { mode: 0o640, group: 'adm' });
    this.proc('root', '/sbin/init', { pid: 1 });
    this.proc('root', '/lib/systemd/systemd-journald', { pid: 312 });
    this.proc('root', '/usr/sbin/cron -f', { pid: 540 });
    for (const s of d.services || []) this.addSvc(s);
    for (const [p, v] of Object.entries(d.files || {})) {
      if (typeof v === 'string') fs.put(p, v);
      else {
        const { c, ...o } = v;
        fs.put(p, c, o);
      }
    }
    this.syncUsers();
  }
  addUser(n, o = {}) {
    const uid = o.uid ?? 1000 + Object.keys(this.users).length - 2;
    const u = (this.users[n] = {
      name: n,
      uid,
      home: o.home || '/home/' + n,
      shell: o.shell || SHELLS,
      pass: o.pass ?? null,
      groups: [n, ...(o.groups || [])],
      locked: !!o.locked,
      gecos: o.gecos || '',
    });
    if (!this.fs.get(u.home)) {
      this.fs.mkdirp(u.home);
      Object.assign(this.fs.get(u.home), { owner: n, group: n, mode: n === 'root' ? 0o700 : 0o750 });
    }
    if (o.keys) {
      this.fs.mkdirp(u.home + '/.ssh', { owner: n, group: n, mode: 0o700 });
      this.fs.put(u.home + '/.ssh/authorized_keys', o.keys.map((k) => `ssh-ed25519 ${k}`).join('\n') + '\n', {
        owner: n,
        mode: 0o600,
      });
    }
    this.syncUsers();
    return u;
  }
  syncUsers() {
    const us = Object.values(this.users);
    this.fs.put(
      '/etc/passwd',
      us.map((u) => `${u.name}:x:${u.uid}:${u.uid}:${u.gecos}:${u.home}:${u.shell}`).join('\n') + '\n',
      { mode: 0o644 },
    );
    this.fs.put(
      '/etc/shadow',
      us
        .map((u) => {
          const s = md5(this.name + u.name).slice(0, 8);
          return `${u.name}:${u.locked ? '!' : ''}${u.pass ? `$sim$${s}$${sha256(s + u.pass)}` : '*'}:20440:0:99999:7:::`;
        })
        .join('\n') + '\n',
      { mode: 0o640, group: 'shadow' },
    );
  }
  proc(user, cmd, o = {}) {
    const p = {
      pid: o.pid ?? (this.pid += rand(3, 40)),
      user,
      cmd,
      cpu: o.cpu ?? 0,
      mem: o.mem ?? +(Math.random() * 1.4).toFixed(1),
      start: Date.now(),
      ...o,
    };
    this.procs.push(p);
    return p;
  }
  kill(pid) {
    const i = this.procs.findIndex((p) => p.pid === pid);
    if (i < 0) return false;
    const [p] = this.procs.splice(i, 1);
    this.conns = this.conns.filter((x) => x.pid !== pid);
    p.onKill?.();
    this.w.emit('kill', { host: this.name, proc: p });
    return true;
  }
  addSvc(s) {
    const v = (this.svc[s.name] = {
      product: s.name,
      version: '1.0',
      active: true,
      enabled: true,
      user: 'root',
      bind: '0.0.0.0',
      ...s,
    });
    if (s.name === 'ssh') {
      v.port ??= 22;
      v.product = 'OpenSSH';
      v.version = s.version || '9.2p1';
      v.cmd = '/usr/sbin/sshd -D';
      if (!this.fs.get('/etc/ssh/sshd_config'))
        this.fs.put(
          '/etc/ssh/sshd_config',
          `# OpenSSH server settings\nPort 22\nPermitRootLogin ${s.root ?? 'yes'}\nPasswordAuthentication ${s.passwords ?? 'yes'}\nPubkeyAuthentication yes\nMaxAuthTries 6\n`,
        );
    }
    if (s.name === 'nginx') {
      v.port ??= 80;
      v.product = 'nginx';
      v.version = s.version || '1.22.1';
      v.user = 'www-data';
      v.cmd = 'nginx: worker process';
    }
    if (v.active) this.startSvc(s.name);
    return v;
  }
  startSvc(n) {
    const v = this.svc[n];
    if (!v) return false;
    this.stopSvc(n);
    v.active = true;
    v.pid = this.proc(v.user, v.cmd || v.product, {}).pid;
    if (n === 'ssh') this.sshConf = this.parseConf('/etc/ssh/sshd_config');
    v.site?.reload?.(this);
    this.w.emit('svc', { host: this.name, name: n, active: true });
    return true;
  }
  stopSvc(n) {
    const v = this.svc[n];
    if (!v) return false;
    if (v.pid) this.procs = this.procs.filter((p) => p.pid !== v.pid);
    v.active = false;
    v.pid = null;
    this.w.emit('svc', { host: this.name, name: n, active: false });
    return true;
  }
  parseConf(p) {
    const o = {};
    for (const l of this.fs.read(p).split('\n')) {
      const m = l.trim().match(/^([\w.]+)\s*[=\s]\s*(.+)$/);
      if (m && !l.trim().startsWith('#')) o[m[1].toLowerCase()] ??= m[2].trim().toLowerCase();
    }
    return o;
  }
  syncNics() {
    this.ips = this.nics.filter((n) => n.up).flatMap((n) => n.addrs.map((a) => a.ip));
  }
  /* a router's forwarding rules (ufw route ...). Like ufw, ping is let through. */
  forwards(src, dst, port) {
    if (!this.fw.on || port === 'icmp') return true;
    for (const r of this.fw.froutes)
      if (inCidr(src, r.from) && inCidr(dst, r.to) && (r.port === 'any' || +r.port === +port)) return r.act === 'allow';
    return this.fw.rdef === 'allow';
  }
  svcOn(port) {
    return Object.values(this.svc).find((s) => s.active && s.port === +port);
  }
  /* firewall: first matching rule wins, exactly like ufw */
  fwAllows(src, port) {
    if (this.isolated && src !== '10.10.20.5') return false;
    if (this.fw.bans.has(src)) return false;
    if (!this.fw.on) return true;
    for (const r of this.fw.rules)
      if (inCidr(src, r.from) && (r.port === 'any' || +r.port === +port)) {
        return r.act !== 'deny' && r.act !== 'reject';
      }
    return this.fw.def === 'allow';
  }
  /* ssh authentication with real-looking logs */
  sshAuth(name, { pass, key } = {}, src) {
    const c = this.sshConf || {},
      u = this.users[name],
      port = rand(32000, 60000),
      id = rand(2000, 9000);
    const fail = (reason) => {
      if (reason !== 'method') {
        this.w.log(
          this,
          'auth',
          `sshd[${id}]: Failed password for ${u ? '' : 'invalid user '}${name} from ${src} port ${port} ssh2`,
          { ip: src, user: name, type: 'ssh_fail', sev: 'low' },
        );
        const f = (this.fails[src] = (this.fails[src] || []).filter((t) => Date.now() - t < 600000));
        f.push(Date.now());
        if (
          this.svc.fail2ban?.active &&
          f.length >= (+this.parseConf('/etc/fail2ban/jail.local').maxretry || 5) &&
          !this.fw.bans.has(src)
        ) {
          this.fw.bans.add(src);
          this.w.log(this, 'sys', `fail2ban.actions: NOTICE [sshd] Ban ${src}`, { ip: src, type: 'ban', sev: 'low' });
          this.w.emit('fw', { host: this.name });
        }
      }
      return { ok: false, reason };
    };
    if (name === 'root' && c.permitrootlogin === 'no') return fail('denied');
    if (key) {
      const ak = u && this.fs.read(u.home + '/.ssh/authorized_keys');
      if (!u || u.nologin || !ak || !ak.includes(key) || c.pubkeyauthentication === 'no')
        return { ok: false, reason: 'key' };
    } else {
      if (c.passwordauthentication === 'no') return fail('method');
      if (
        !u ||
        u.locked ||
        !u.pass ||
        u.pass !== pass ||
        (name === 'root' && c.permitrootlogin === 'prohibit-password')
      )
        return fail('password');
    }
    this.w.log(
      this,
      'auth',
      `sshd[${id}]: Accepted ${key ? 'publickey' : 'password'} for ${name} from ${src} port ${port} ssh2`,
      { ip: src, user: name, type: 'ssh_ok', sev: 'info' },
    );
    this.w.log(this, 'auth', `sshd[${id}]: pam_unix(sshd:session): session opened for user ${name}`, {
      ip: src,
      user: name,
      type: 'session',
    });
    const p = this.proc(name, `sshd: ${name}@pts/${this.sessions.length}`, { src });
    this.conns.push({ pid: p.pid, local: `${this.ips[0]}:22`, peer: `${src}:${port}`, prog: 'sshd' });
    this.sessions.push({ user: name, src, t: Date.now(), pid: p.pid });
    this.w.emit('login', { host: this.name, user: name, src, how: key ? 'key' : 'password' });
    return { ok: true, pid: p.pid };
  }
}
