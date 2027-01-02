import { c, pad, lpad, isIp, net24, md5, strip } from './util.js';
import {
  cidr,
  maskOf,
  numIp,
  validIp,
  bpf,
  fmtPkt,
  stamp,
  packPcap,
  readPcap,
  l4,
  plenOf,
  TSHARK_FIELDS,
  displayFilter,
  tsharkLine,
  streamsOf,
  streamKey,
} from './net.js';

/* Networking commands. Installed into the command table by commands.js. */
export function installNet({ def, opt, E }) {
  const RT = 'RTNETLINK answers: ';
  const needRoot = (x) => {
    if (x.u.uid !== 0) throw E(RT + 'Operation not permitted', 2);
  };
  const tryf = (fn) => {
    try {
      return fn();
    } catch (e) {
      throw E(e.message);
    }
  };
  const nicOf = (x, name) =>
    x.h.nics.find((n) => n.dev === name) ||
    (() => {
      throw E(`Cannot find device "${name}"`);
    })();
  const argAfter = (a, k) => {
    const i = a.indexOf(k);
    return i >= 0 ? a[i + 1] : null;
  };

  def('ip ifconfig', (x) => {
    const a = x.args.filter((q) => !/^-(4|c|color)/.test(q)),
      br = a.includes('-br') || a.includes('-brief');
    const A = a.filter((q) => q[0] !== '-');
    const [obj = 'addr', act = 'show', ...r] = A,
      h = x.h;
    const is = (full) => full.startsWith(obj);
    const changed = () => {
      h.syncNics();
      x.w.emit('hosts');
    };
    if (is('link')) {
      if (act === 'set') {
        needRoot(x);
        const d = r[0] === 'dev' ? r[1] : r[0],
          n = nicOf(x, d);
        if (r.includes('up')) n.up = true;
        else if (r.includes('down')) {
          n.up = false;
          h.rt = h.rt.filter((q) => q.dev !== n.dev);
        } else throw E('usage: ip link set DEV up|down');
        changed();
        x.w.emit('net', { host: h.name });
        return;
      }
      x.out('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n    link/loopback 00:00:00:00:00:00\n');
      h.nics.forEach((n, k) =>
        x.out(
          `${k + 2}: ${n.dev}: <BROADCAST,MULTICAST${n.up ? ',UP,LOWER_UP' : ''}> mtu 1500 state ${n.up ? c.green('UP') : c.red('DOWN')}\n    link/ether ${c.yellow(n.mac)} brd ff:ff:ff:ff:ff:ff\n`,
        ),
      );
      return;
    }
    if (is('addr') || is('address')) {
      if (act === 'add' || act === 'del') {
        needRoot(x);
        const k = cidr(r[0] || ''),
          dev = argAfter(r, 'dev');
        if (!k || !dev) throw E(`usage: ip addr ${act} ADDRESS/PREFIX dev DEV`);
        const n = nicOf(x, dev);
        if (act === 'add') {
          if (n.addrs.some((q) => q.ip === k.ip && q.plen === k.plen)) throw E(RT + 'File exists', 2);
          n.addrs.push({ ip: k.ip, plen: r[0].includes('/') ? k.plen : 32 });
        } else {
          const i = n.addrs.findIndex((q) => q.ip === k.ip && (!r[0].includes('/') || q.plen === k.plen));
          if (i < 0) throw E(RT + 'Cannot assign requested address', 2);
          n.addrs.splice(i, 1);
          h.rt = h.rt.filter(
            (q) =>
              !q.via ||
              h.nics.some(
                (m) => m.up && m.addrs.some((z) => cidr(`${q.via}/${z.plen}`).net === cidr(`${z.ip}/${z.plen}`).net),
              ),
          );
        }
        changed();
        x.w.emit('net', { host: h.name });
        return;
      }
      if (br) {
        x.out(`${pad('lo', 17)}${pad('UNKNOWN', 15)}127.0.0.1/8\n`);
        h.nics.forEach((n) =>
          x.out(
            `${pad(n.dev, 17)}${pad(n.up ? 'UP' : 'DOWN', 15)}${n.addrs.map((q) => `${q.ip}/${q.plen}`).join(' ')}\n`,
          ),
        );
        return;
      }
      x.out('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n    inet 127.0.0.1/8 scope host lo\n');
      h.nics.forEach((n, k) =>
        x.out(
          `${k + 2}: ${n.dev}: <BROADCAST,MULTICAST${n.up ? ',UP,LOWER_UP' : ''}> mtu 1500 state ${n.up ? c.green('UP') : c.red('DOWN')}\n    link/ether ${c.yellow(n.mac)} brd ff:ff:ff:ff:ff:ff\n${n.addrs.map((q) => `    inet ${c.cyan(q.ip)}/${q.plen} brd ${cidr(`${q.ip}/${q.plen}`).bcast} scope global ${n.dev}\n`).join('')}`,
        ),
      );
      return;
    }
    if (is('route')) {
      if (act === 'get') {
        const d = x.w.resolve(r[0], h);
        if (!d) throw E(`Error: any valid prefix is expected rather than "${r[0] || ''}".`);
        if (h.ips.includes(d)) return x.out(`local ${d} dev lo src ${d}\n`);
        const q = x.w.routed
          ? x.w.route(h, d)
          : {
              via: h.ips.some((i) => net24(i) === net24(d)) ? null : `${net24(h.ips[0])}.1`,
              dev: 'eth0',
              src: x.w.srcIp(h, d),
            };
        if (!q) throw E(RT + 'Network is unreachable', 2);
        return x.out(`${d}${q.via ? ` via ${q.via}` : ''} dev ${q.dev} src ${q.src}\n`);
      }
      if (['add', 'del', 'replace'].includes(act)) {
        needRoot(x);
        const dst = r[0] === 'default' ? '0.0.0.0/0' : r[0],
          k = cidr(dst || ''),
          via = argAfter(r, 'via');
        let dev = argAfter(r, 'dev');
        if (!k) throw E(`Error: any valid prefix is expected rather than "${r[0] || ''}".`);
        const key = `${k.net}/${k.plen}`;
        if (r[0].includes('/') && k.net !== k.ip) throw E('Error: Invalid prefix for given prefix length.');
        const at = h.rt.findIndex((q) => q.dst === key && (!via || act === 'replace' || q.via === via));
        if (act === 'del') {
          if (at < 0) throw E(RT + 'No such process', 2);
          h.rt.splice(at, 1);
        } else {
          if (!via && !dev) throw E('usage: ip route add NETWORK/PREFIX via GATEWAY');
          if (via) {
            if (!validIp(via)) throw E(`Error: inet address is expected rather than "${via}".`);
            const on = h.nics.find(
              (n) => n.up && n.addrs.some((q) => cidr(`${via}/${q.plen}`).net === cidr(`${q.ip}/${q.plen}`).net),
            );
            if (!on) throw E('Error: Nexthop has invalid gateway.', 2);
            dev = on.dev;
          } else nicOf(x, dev);
          if (at >= 0) {
            if (act === 'add') throw E(RT + 'File exists', 2);
            h.rt.splice(at, 1);
          } else if (act === 'add' && h.rt.some((q) => q.dst === key)) throw E(RT + 'File exists', 2);
          h.rt.push({ dst: key, via, dev });
        }
        x.w.emit('hosts');
        x.w.emit('net', { host: h.name });
        return;
      }
      if (!x.w.routed) {
        h.ips.forEach((i, k) => {
          const dev = h.nics.find((n) => n.addrs.some((q) => q.ip === i))?.dev || `eth${k}`;
          x.out(
            `${k && dev !== 'wlan0' ? '' : `default via ${net24(i)}.1 dev ${dev}\n`}${net24(i)}.0/24 dev ${dev} proto kernel scope link src ${i}\n`,
          );
        });
        return;
      }
      [...h.rt]
        .sort((p, q) => cidr(p.dst).plen - cidr(q.dst).plen)
        .forEach((q) =>
          x.out(`${q.dst === '0.0.0.0/0' ? 'default' : q.dst}${q.via ? ` via ${q.via}` : ''} dev ${q.dev}\n`),
        );
      h.nics
        .filter((n) => n.up)
        .forEach((n) =>
          n.addrs.forEach((q) => {
            const k = cidr(`${q.ip}/${q.plen}`);
            x.out(`${k.net}/${k.plen} dev ${n.dev} proto kernel scope link src ${q.ip}\n`);
          }),
        );
      return;
    }
    if (is('neighbour') || is('neighbor')) {
      if (['add', 'replace', 'change'].includes(act)) {
        needRoot(x);
        const m = argAfter(r, 'lladdr'),
          dev = argAfter(r, 'dev');
        if (!validIp(r[0]) || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m || '') || !dev)
          throw E('usage: ip neigh replace ADDRESS lladdr MAC dev DEV nud permanent');
        nicOf(x, dev);
        h.arp[r[0]] = { mac: m.toLowerCase(), dev, perm: r.includes('permanent') || !r.includes('nud') };
        x.w.emit('net', { host: h.name });
        return;
      }
      if (act === 'del') {
        needRoot(x);
        if (!h.arp[r[0]]) throw E(RT + 'No such file or directory', 2);
        delete h.arp[r[0]];
        x.w.emit('net', { host: h.name });
        return;
      }
      if (act === 'flush') {
        needRoot(x);
        for (const k in h.arp) if (!h.arp[k].perm) delete h.arp[k];
        return;
      }
      Object.entries(h.arp).forEach(([ip, q]) =>
        x.out(
          `${ip} dev ${q.dev} ${q.mac ? `lladdr ${c.yellow(q.mac)} ` : ''}${q.perm ? 'PERMANENT' : q.mac ? 'REACHABLE' : 'FAILED'}\n`,
        ),
      );
      return;
    }
    throw E(`Object "${obj}" is unknown, try "ip addr", "ip link", "ip route" or "ip neigh".`);
  });
  def('arp', (x) => {
    x.out(`${pad('Address', 20)} ${pad('HWtype', 7)} ${pad('HWaddress', 19)} Iface\n`);
    Object.entries(x.h.arp).forEach(([ip, q]) =>
      x.out(`${pad(ip, 20)} ${pad('ether', 7)} ${pad(q.mac || '(incomplete)', 19)} ${q.dev}\n`),
    );
  });

  def('ipcalc', (x) => {
    let [a, m] = x.args.filter((q) => q[0] !== '-');
    if (!a) throw E('usage: ipcalc ADDRESS/PREFIX     for example: ipcalc 192.168.1.10/24');
    if (m && validIp(m)) {
      const p = Array.from({ length: 33 }, (_, i) => i).find((i) => maskOf(i) === m);
      if (p == null) throw E(`ipcalc: bad netmask: ${m}`);
      a += '/' + p;
    } else if (!a.includes('/')) a += '/24';
    const k = cidr(a);
    if (!k) throw E(`ipcalc: bad address: ${a}`);
    const row = (n, v, ex = '') => x.out(`${pad(n + ':', 11)}${c.cyan(pad(v, 21))}${ex}\n`);
    const bin = (ip) => {
      const b = ip
        .split('.')
        .map((o) => (+o).toString(2).padStart(8, '0'))
        .join('');
      const s = b.slice(0, k.plen) + ' ' + b.slice(k.plen);
      let n = 0;
      return c.dim([...s].map((ch) => (ch === ' ' ? ' ' : (n && n % 8 === 0 ? '.' : '') + (n++, ch))).join(''));
    };
    row('Address', k.ip, bin(k.ip));
    row('Netmask', `${maskOf(k.plen)} = ${k.plen}`, bin(maskOf(k.plen)));
    x.out('=>\n');
    row('Network', `${k.net}/${k.plen}`, bin(k.net));
    row('HostMin', k.first);
    row('HostMax', k.last);
    row('Broadcast', k.bcast);
    row('Hosts/Net', k.hosts);
  });

  def('ping', async (x) => {
    const { f, _ } = opt(x.args, 'c W i');
    const t = _[0];
    if (!t) throw E('usage: ping [-c count] host');
    const w = x.w,
      ip = w.resolve(t, x.h);
    if (!ip)
      throw E(`ping: ${t}: ${w.strictDns ? 'Temporary failure in name resolution' : 'Name or service not known'}`, 2);
    const self = ip === '127.0.0.1' || x.h.ips.includes(ip);
    let trip = null,
      up,
      ttl = 63,
      why = '';
    if (w.routed && !self) {
      trip = w.trip(x.h, ip, 'icmp');
      up = trip.ok;
      ttl = 65 - trip.hops.length;
      if (!up && trip.at === x.h && trip.why === 'noroute') throw E('ping: connect: Network is unreachable', 2);
      if (!up)
        why =
          trip.why === 'noroute'
            ? `From ${trip.hops.at(-1)?.ip} icmp_seq=# Destination Net Unreachable`
            : trip.why === 'hostdown'
              ? `From ${trip.at === x.h ? trip.src : trip.hops.at(-1)?.ip} icmp_seq=# Destination Host Unreachable`
              : '';
    } else {
      const h = self ? x.h : w.byIp(ip);
      up = h && !h.down && !h.isolated && (h === x.h || x.h.ips.some((i) => w.routable(i, ip)));
      if (up && h !== x.h) w.learn(x.h, ip);
    }
    x.out(`PING ${t} (${ip}) 56(84) bytes of data.\n`);
    const n = +(f.c || 1e6);
    let ok = 0,
      sent = 0;
    const src = self ? ip : trip?.src || w.srcIp(x.h, ip);
    const sum = () =>
      x.out(
        `\n--- ${t} ping statistics ---\n${sent} packets transmitted, ${ok} received, ${sent ? Math.round(100 - (ok / sent) * 100) : 0}% packet loss\n`,
      );
    try {
      for (let i = 1; i <= n; i++) {
        await x.sleep(i === 1 ? 100 : 900);
        sent++;
        if (!self)
          w.pkt({ src, dst: ip, proto: 'ICMP', info: `echo request, id 1, seq ${i}`, data: 'abcdefghijklmnop' });
        if (up) {
          ok++;
          x.out(
            `64 bytes from ${ip}: icmp_seq=${i} ttl=${ttl} time=${(0.3 + Math.random() + (trip?.hops.length || 0) * 0.4).toFixed(2)} ms\n`,
          );
          if (!self)
            w.pkt({ src: ip, dst: src, proto: 'ICMP', info: `echo reply, id 1, seq ${i}`, data: 'abcdefghijklmnop' });
        } else if (why) x.out(why.replace('#', i) + '\n');
      }
    } finally {
      sum();
    }
    return ok ? 0 : 1;
  });
  def('traceroute tracepath mtr', async (x) => {
    const { _ } = opt(x.args, 'm w q');
    const t = _[0],
      w = x.w;
    if (!t) throw E('usage: traceroute host');
    const ip = w.resolve(t, x.h);
    if (!ip) throw E(`${t}: Name or service not known`, 2);
    let T;
    if (w.routed) T = w.trip(x.h, ip, 'icmp');
    else {
      const h = w.byIp(ip),
        ok = h && !h.down && !h.isolated && (h === x.h || x.h.ips.some((i) => w.routable(i, ip))),
        near = x.h.ips.some((i) => net24(i) === net24(ip));
      T = {
        ok,
        hops: [...(near ? [] : [{ ip: `${net24(x.h.ips[0])}.1` }]), ...(ok ? [{ ip, host: h }] : [])],
        why: 'silent',
      };
    }
    if (!T.ok && T.why === 'noroute' && T.at === x.h) throw E('connect: Network is unreachable', 2);
    x.out(`traceroute to ${t} (${ip}), 30 hops max, 60 byte packets\n`);
    let n = 0;
    const ms = () => `${(0.3 + n * 0.5 + Math.random() * 0.3).toFixed(3)} ms`;
    for (const h of T.hops) {
      n++;
      await x.sleep(180);
      x.out(`${lpad(n, 2)}  ${h.host ? h.host.name : '_gateway'} (${h.ip})  ${ms()}  ${ms()}  ${ms()}\n`);
    }
    if (T.ok) return 0;
    n++;
    if (T.why === 'noroute' && T.hops.length) {
      const h = T.hops.at(-1);
      x.out(`${lpad(n, 2)}  ${h.host.name} (${h.ip})  ${ms()} !N  ${ms()} !N  ${ms()} !N\n`);
      return 1;
    }
    for (let i = 0; i < 3; i++, n++) {
      await x.sleep(500);
      x.out(`${lpad(n, 2)}  * * *\n`);
    }
    x.out(c.dim('(no more answers, stopping early)\n'));
    return 1;
  });

  /* ---- DNS ---- */
  const TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'PTR', 'ANY', 'AXFR'];
  def('dig nslookup host', (x) => {
    const w = x.w,
      a = x.args.filter((q) => q[0] !== '+' && q[0] !== '@' && q !== '-t'),
      at = x.args.find((q) => q[0] === '@')?.slice(1),
      rev = a.indexOf('-x');
    let type, n;
    const Z = w.zone || {};
    if (rev >= 0) {
      type = 'PTR';
      n = a[rev + 1];
    } else {
      const p = a.filter((q) => q[0] !== '-');
      type = (p.find((q) => TYPES.includes(q.toUpperCase())) || 'A').toUpperCase();
      n = p.find((q) => !TYPES.includes(q.toUpperCase()));
    }
    if (!n) throw E(`usage: ${x.name} name [TYPE]`);
    n = n.replace(/\.$/, '');
    if (rev < 0 && isIp(n) && x.name !== 'dig') type = 'PTR';
    const conf = [...x.h.fs.read('/etc/resolv.conf').matchAll(/^\s*nameserver\s+(\S+)/gm)].map((m) => m[1]);
    const srv = at ? w.resolve(at, x.h) || w.dns[at] : conf.find((s) => w.dnsUp(x.h, s)) || conf[0];
    if (!srv || (w.strictDns && !w.dnsUp(x.h, srv)))
      throw E(
        `;; communications error to ${srv || at || 'nameserver'}#53: timed out\n;; no servers could be reached`,
        9,
      );
    const known = (k) => Z[k] || (w.dns[k] ? [['A', w.dns[k]]] : null);
    let R = [];
    if (type === 'PTR') {
      const nm =
        Object.keys(Z).find((k) => (Z[k] || []).some((r) => r[0] === 'A' && r[1] === n)) ||
        Object.keys(w.dns).find((k) => w.dns[k] === n && k.includes('.'));
      if (nm) R = [['PTR', nm + '.', n.split('.').reverse().join('.') + '.in-addr.arpa']];
    } else if (type === 'AXFR')
      R = w.axfr
        ? Object.entries(Z)
            .filter(([k]) => k === n || k.endsWith('.' + n))
            .flatMap(([k, v]) => v.map((r) => [r[0], r[1], k]))
        : [];
    else {
      let k = n;
      for (let i = 0; i < 6; i++) {
        const all = known(k) || [];
        const hit = all.filter((r) => type === 'ANY' || r[0] === type);
        R.push(...hit.map((r) => [r[0], r[1], k]));
        const cn = all.find((r) => r[0] === 'CNAME');
        if (hit.length || !cn) break;
        R.push(['CNAME', cn[1], k]);
        k = cn[1];
      }
    }
    const src = w.srcIp(x.h, srv),
      sport = 40000 + Math.floor(Math.random() * 20000),
      id = 1000 + Math.floor(Math.random() * 60000);
    w.pkt({
      src,
      dst: srv,
      sport,
      dport: 53,
      proto: 'DNS',
      qname: n,
      qtype: type,
      info: `${id}+ ${type}? ${n}. (${n.length + 18})`,
      data: n,
    });
    w.pkt({
      src: srv,
      dst: src,
      sport: 53,
      dport: sport,
      proto: 'DNS',
      reply: true,
      qname: n,
      qtype: type,
      info: `${id} ${R.length}/0/0 ${R.map((r) => `${r[0]} ${r[1]}`).join(', ')}`,
      data: n,
    });
    if (x.args.includes('+short')) return x.out(R.map((r) => r[1]).join('\n') + (R.length ? '\n' : ''));
    const q = type === 'PTR' ? n.split('.').reverse().join('.') + '.in-addr.arpa' : n;
    const exists = !!known(n) || type === 'PTR';
    x.out(`;; QUESTION SECTION:\n;${q}.\t\tIN\t${type}\n\n`);
    if (!R.length)
      x.out(
        `;; status: ${type === 'AXFR' ? 'REFUSED (zone transfer not allowed)' : exists && type !== 'PTR' ? `NOERROR, but the name has no ${type} record` : 'NXDOMAIN (no such name)'}\n`,
      );
    else
      x.out(
        `;; ANSWER SECTION:\n${R.map((r) => `${r[2] || n}.\t300\tIN\t${r[0]}\t${r[0] === 'TXT' ? `"${r[1]}"` : r[1]}`).join('\n')}\n`,
      );
    x.out(`\n;; SERVER: ${srv}#53\n`);
    return R.length ? 0 : 1;
  });
  def('getent', (x) => {
    const [db, k] = x.args;
    if (db !== 'hosts' && db !== 'ahosts') {
      if (db === 'passwd') {
        const l = x.fs
          .read('/etc/passwd')
          .split('\n')
          .filter((q) => q && (!k || q.split(':')[0] === k));
        if (!l.length) return 2;
        return x.out(l.join('\n') + '\n');
      }
      throw E('usage: getent hosts NAME');
    }
    const ip = k && x.w.resolve(k, x.h);
    if (!ip) return 2;
    x.out(`${pad(ip, 15)} ${k}\n`);
  });

  /* ---- captures ---- */
  const load = (x, p) => {
    const P = readPcap(x.w, x.read(p));
    if (!P) throw E(`${x.name}: ${p}: unknown file format (not a capture file)`);
    return P;
  };
  const printable = (s) => s.replace(/\r/g, '').replace(/[^\x20-\x7e\n\t]/g, '.');
  def('tcpdump', async (x) => {
    const { f, _ } = opt(x.args, 'i c w r s');
    if (!f.r) x.root();
    const T =
      x.args
        .map((a) => a.match(/^-(t+)$|^-n*(t+)n*$/))
        .filter(Boolean)
        .map((m) => (m[1] || m[2]).length)[0] || 0;
    const keep = tryf(() => bpf(_.join(' '), (v) => (isIp(v) ? v : x.w.resolve(v, x.h))));
    const max = +(f.c || 1e9);
    let prev = null,
      first = null,
      n = 0;
    const got = [];
    const show = (p) => {
      n++;
      if (f.w) {
        got.push(p);
        return;
      }
      const d = p.t - (prev ?? p.t);
      prev = p.t;
      first ??= p.t;
      const el = T === 5 ? p.t - first : d;
      const ts =
        T === 1
          ? ''
          : T === 2
            ? `${(p.t / 1000).toFixed(6)} `
            : T >= 3 && T !== 4
              ? ` ${String(Math.floor(el / 3600000)).padStart(2, '0')}:${String(Math.floor(el / 60000) % 60).padStart(2, '0')}:${String(Math.floor(el / 1000) % 60).padStart(2, '0')}.${String(Math.round((el % 1000) * 1000)).padStart(6, '0')} `
              : `${stamp(p.t)} `;
      x.out(`${ts}${fmtPkt(p)}\n`);
      if ((f.A || f.X) && (p.data || '').length && plenOf(p)) x.out(printable(p.data).replace(/\n*$/, '') + '\n\n');
    };
    if (f.r) {
      x.err(`reading from file ${f.r}, link-type EN10MB (Ethernet)\n`);
      for (const p of load(x, f.r)) {
        if (n >= max) break;
        if (keep(p)) show(p);
      }
      if (f.w) x.write(f.w, packPcap(x.w, got));
      return 0;
    }
    x.err(`${f.w ? 'tcpdump: ' : ''}listening on ${f.i || 'eth0'}, link-type EN10MB (Ethernet)\n`);
    let at = x.w.seq;
    x.w.emit('listen', { sniff: true });
    try {
      while (n < max) {
        await x.sleep(150);
        const P = x.w.packets;
        for (const p of P) {
          if (p.no <= at || n >= max) continue;
          at = p.no;
          if (!(x.h.tap || [p.src, p.dst].some((i) => x.h.ips.includes(i))) || !keep(p)) continue;
          show(p);
        }
      }
    } finally {
      if (f.w) x.write(f.w, packPcap(x.w, got));
      x.err(`${n} packet${n === 1 ? '' : 's'} captured\n`);
    }
  });
  def('tshark', (x) => {
    const f = { e: [], z: [] };
    for (let i = 0; i < x.args.length; i++) {
      const a = x.args[i];
      if (['-e', '-z', '-r', '-Y', '-T', '-c'].includes(a) && x.args[i + 1] == null)
        throw E(`tshark: option requires an argument -- '${a[1]}'`);
      if (a === '-e' || a === '-z') f[a[1]].push(x.args[++i]);
      else if (['-r', '-Y', '-T', '-c'].includes(a)) f[a[1]] = x.args[++i];
      else if (a === '-q' || a === '-n') f[a[1]] = true;
      else throw E(`tshark: option not available here: ${a}`);
    }
    if (!f.r)
      throw E(
        'usage: tshark -r FILE [-Y "filter"] [-T fields -e FIELD ...] [-q -z conv,ip]\nThis tshark reads capture files. For live traffic use tcpdump.',
      );
    const all = load(x, f.r);
    let P = all;
    if (f.Y) {
      const k = tryf(() => displayFilter(f.Y));
      P = tryf(() => all.filter((p) => k(p, all)));
    }
    if (f.c) P = P.slice(0, +f.c);
    for (const z of f.z) {
      const m = z.match(/^follow,tcp,ascii,(\d+)$/);
      if (m) {
        const key = [...streamsOf(all)].find(([, i]) => i === +m[1])?.[0];
        if (!key) throw E(`tshark: there is no TCP stream ${m[1]}`);
        const S = all.filter((p) => l4(p) === 'tcp' && streamKey(p) === key);
        const a = S[0];
        x.out(
          `===================================================================\nFollow: tcp,ascii\nNode 0: ${a.src}:${a.sport}\nNode 1: ${a.dst}:${a.dport}\n`,
        );
        S.filter((p) => p.data && plenOf(p)).forEach((p) =>
          x.out((p.src === a.src ? c.red : c.blue)(printable(p.data)) + '\n'),
        );
        x.out('===================================================================\n');
      } else if (z === 'conv,ip' || z === 'conv,tcp') {
        const G = new Map();
        for (const p of P) {
          if (p.proto === 'ARP' || (z === 'conv,tcp' && l4(p) !== 'tcp')) continue;
          const A = z === 'conv,tcp' ? [`${p.src}:${p.sport}`, `${p.dst}:${p.dport}`] : [p.src, p.dst];
          const k = [...A].sort().join('|'),
            g = G.get(k) || { a: A[0], b: A[1], n: 0, by: 0, t0: p.t, t1: p.t };
          g.n++;
          g.by += plenOf(p) + 54;
          g.t1 = p.t;
          G.set(k, g);
        }
        x.out(`${pad('Conversation', 46)} ${lpad('Frames', 7)} ${lpad('Bytes', 9)} ${lpad('Duration', 10)}\n`);
        [...G.values()]
          .sort((p, q) => q.n - p.n)
          .forEach((g) =>
            x.out(
              `${pad(`${pad(g.a, 21)} <-> ${g.b}`, 46)} ${lpad(g.n, 7)} ${lpad(g.by, 9)} ${lpad(((g.t1 - g.t0) / 1000).toFixed(1) + ' s', 10)}\n`,
            ),
          );
      } else if (z === 'io,phs') {
        const G = {};
        for (const p of P) {
          G[p.proto] ??= [0, 0];
          G[p.proto][0]++;
          G[p.proto][1] += plenOf(p) + 54;
        }
        x.out('Protocol   Frames     Bytes\n');
        Object.entries(G)
          .sort((p, q) => q[1][0] - p[1][0])
          .forEach(([k, v]) => x.out(`${pad(k, 10)} ${lpad(v[0], 6)} ${lpad(v[1], 9)}\n`));
      } else throw E(`tshark: -z ${z} is not available here. Try conv,ip  conv,tcp  io,phs  or  follow,tcp,ascii,0`);
    }
    if (f.q || f.z.length) return 0;
    if (f.T === 'fields') {
      if (!f.e.length) throw E('tshark: "-T fields" needs at least one -e FIELD');
      for (const e of f.e)
        if (!TSHARK_FIELDS[e]) throw E(`tshark: unknown field "${e}". Known: ${Object.keys(TSHARK_FIELDS).join(', ')}`);
      P.forEach((p) => x.out(f.e.map((e) => TSHARK_FIELDS[e](p, all)).join('\t') + '\n'));
      return 0;
    }
    P.forEach((p) => x.out(tsharkLine(p, all) + '\n'));
  });

  /* ---- lesson helpers ---- */
  def(
    'answer',
    (x) => {
      const v = x.args.join(' ').trim();
      if (!v) throw E('usage: answer YOUR ANSWER');
      const r = x.w.emit('answer', { v, reply: null });
      if (!r.reply) {
        x.out('There is no open question right now.\n');
        return 1;
      }
      x.out((r.reply.ok ? c.green : c.red)(r.reply.msg) + '\n');
      return r.reply.ok ? 0 : 1;
    },
    { builtin: 1 },
  );
  def(
    'labcheck',
    async (x) => {
      const m = x.w._mission;
      if (!m?.audit) throw E('labcheck: this lab has nothing to check');
      x.out('Checking your work...\n');
      await x.sleep(400);
      const R = await m.audit(x.w);
      R.forEach(([ok, t]) => x.out(`${ok ? c.green('[ ok ]') : c.red('[fail]')} ${t}\n`));
      if (!R.every((r) => r[0])) {
        x.out(`\n${R.filter((r) => !r[0]).length} item(s) still open.\n`);
        return 1;
      }
      x.out(`\nEverything passes. Your flag: ${m._flag}\n`);
    },
    { builtin: 1 },
  );
  void numIp;
  void md5;
  void strip;
}
