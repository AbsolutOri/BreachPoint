import { md5, inCidr, isIp, pad, lpad, hms } from './util.js';

/* ================= addresses ================= */
export const ipNum = (ip) => ip.split('.').reduce((a, b) => a * 256 + +b, 0);
export const numIp = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join('.');
export const validIp = (s) => isIp(s || '') && s.split('.').every((o) => +o <= 255);
export const maskOf = (plen) => numIp(2 ** 32 - 2 ** (32 - plen));
export const macOf = (seed) => '52:54:00:' + md5(seed).slice(0, 6).match(/../g).join(':');
export function cidr(s) {
  const [ip, p = '32'] = String(s).split('/');
  if (!validIp(ip) || !/^\d+$/.test(p) || +p > 32) return null;
  const plen = +p,
    size = 2 ** (32 - plen),
    net = Math.floor(ipNum(ip) / size) * size;
  return {
    ip,
    plen,
    size,
    net: numIp(net),
    bcast: numIp(net + size - 1),
    first: plen >= 31 ? numIp(net) : numIp(net + 1),
    last: plen >= 31 ? numIp(net + size - 1) : numIp(net + size - 2),
    hosts: plen >= 31 ? size : size - 2,
  };
}

/* ================= packets ================= */
const UDP = new Set(['DNS', 'NTP', 'UDP']);
export const l4 = (p) => (p.proto === 'ARP' ? 'arp' : p.proto === 'ICMP' ? 'icmp' : UDP.has(p.proto) ? 'udp' : 'tcp');
export const plenOf = (p) => p.len ?? (p.data || '').length;
export function stamp(t) {
  return `${hms(t)}.${String(Math.floor((t % 1000) * 1000)).padStart(6, '0')}`;
}
export function fmtPkt(p) {
  if (p.proto === 'ARP') return `ARP, ${p.info}, length 28`;
  const end = (ip, port) => (port == null ? ip : `${ip}.${port}`);
  const head = `IP ${end(p.src, p.sport)} > ${end(p.dst, p.dport)}: `;
  if (p.proto === 'ICMP') return `${head}ICMP ${p.info || 'echo request'}, length 64`;
  if (l4(p) === 'udp') return head + (p.info || `UDP, length ${plenOf(p)}`);
  const f = p.flags || (plenOf(p) ? 'P.' : 'S'),
    n = plenOf(p);
  const app = ['HTTP', 'FTP', 'SMTP'].includes(p.proto) && p.info ? `: ${p.proto}: ${p.info}` : '';
  return `${head}Flags [${f}], ${f.includes('S') || !n ? `seq ${p.seq ?? 0}, ` : `seq ${p.seq ?? 1}:${(p.seq ?? 1) + n}, `}${f.includes('.') ? `ack ${p.ack ?? 1}, ` : ''}win ${f.includes('R') ? 0 : 64240}, length ${n}${app}`;
}

/* ================= tcpdump filters =================
   tcp port 80 and not host 10.0.0.1, src net 10.1.0.0/16, tcp[tcpflags] == tcp-syn ... */
const BIT = { 'tcp-fin': 'F', 'tcp-syn': 'S', 'tcp-rst': 'R', 'tcp-push': 'P', 'tcp-ack': '.' };
const flagSet = (p) => new Set(p.flags || (plenOf(p) ? 'P.' : 'S'));
export function bpf(text, resolve = (x) => x) {
  const bad = () => {
    throw new Error("tcpdump: can't parse filter expression: syntax error");
  };
  const tests = [];
  const src = text
    .trim()
    .replace(
      /tcp\[(?:tcpflags|13)\]\s*(?:&\s*\(?([\w\-|\s]+?)\)?\s*)?(==|!=|=)\s*\(?([\w-]+(?:\s*\|\s*[\w-]+)*)\)?/g,
      (_, mask, op, want) => {
        const bits = (s) =>
          s
            .split('|')
            .map((b) => b.trim())
            .filter((b) => b !== '0')
            .map((b) => BIT[b] || bad());
        const M = mask ? bits(mask) : Object.values(BIT),
          W = new Set(bits(want));
        tests.push((p) => {
          if (l4(p) !== 'tcp') return false;
          const f = flagSet(p);
          const eq = M.every((b) => f.has(b) === W.has(b));
          return op === '!=' ? !eq : eq;
        });
        return ` @${tests.length - 1} `;
      },
    );
  if (!src) return () => true;
  const T = src.match(/\(|\)|&&|\|\||!|[^\s()!]+/g);
  let i = 0;
  const prim = () => {
    const t = T[i++];
    if (t == null) bad();
    if (t === '(') {
      const e = expr();
      if (T[i++] !== ')') bad();
      return e;
    }
    if (t === 'not' || t === '!') {
      const e = prim();
      return (p) => !e(p);
    }
    if (t[0] === '@') return tests[+t.slice(1)];
    let proto = null,
      dir = null,
      k = t;
    if (['tcp', 'udp', 'icmp', 'arp', 'ip'].includes(k)) {
      proto = k;
      if (!['src', 'dst', 'host', 'net', 'port', 'portrange'].includes(T[i]))
        return (p) => (proto === 'ip' ? p.proto !== 'ARP' : l4(p) === proto);
      k = T[i++];
    }
    if (k === 'src' || k === 'dst') {
      dir = k;
      k = ['host', 'net', 'port', 'portrange'].includes(T[i]) ? T[i++] : 'host';
    }
    if (!['host', 'net', 'port', 'portrange'].includes(k)) bad();
    const v = T[i++];
    if (v == null) bad();
    let hit;
    if (k === 'host') {
      const ip = resolve(v);
      if (!ip) throw new Error(`tcpdump: unknown host '${v}'`);
      hit = (p, s) => p[s] === ip;
    } else if (k === 'net') {
      if (!cidr(v)) bad();
      hit = (p, s) => inCidr(p[s], v);
    } else if (k === 'port') {
      const n = { http: 80, https: 443, domain: 53, ssh: 22 }[v] || +v;
      if (!n) bad();
      hit = (p, s) => (s === 'src' ? p.sport : p.dport) === n;
    } else {
      const [a, b] = v.split('-').map(Number);
      if (!a || !b) bad();
      hit = (p, s) => {
        const n = s === 'src' ? p.sport : p.dport;
        return n >= a && n <= b;
      };
    }
    return (p) => (!proto || proto === 'ip' || l4(p) === proto) && (dir ? hit(p, dir) : hit(p, 'src') || hit(p, 'dst'));
  };
  const expr = () => {
    let a = prim();
    while (i < T.length && T[i] !== ')') {
      const op = T[i];
      if (['and', '&&'].includes(op)) {
        i++;
        const x = a,
          b = prim();
        a = (p) => x(p) && b(p);
      } else if (['or', '||'].includes(op)) {
        i++;
        const x = a,
          b = prim();
        a = (p) => x(p) || b(p);
      } else bad();
    }
    return a;
  };
  const e = expr();
  if (i < T.length) bad();
  return e;
}

/* ================= capture files =================
   Captures are ordinary files, so cp and sha256sum work on them. Parsed packets are looked up by content. */
export function packPcap(w, pkts) {
  const P = pkts.map((p, i) => ({ ...p, no: i + 1 }));
  const text =
    `\u00d4\u00c3\u00b2\u00a1\x02\x04${md5(JSON.stringify(P)).slice(0, 12)}\x00` +
    P.map((p) => `\x00\x01${p.src}\x00${p.dst}\x00${p.data || p.qname || ''}\x00`).join('');
  (w.data.pcaps ??= new Map()).set(text, P);
  return text;
}
export const readPcap = (w, text) => w.data.pcaps?.get(text) || null;

/* builders used by the traffic missions */
export class Capture {
  constructor(t0) {
    this.t0 = t0;
    this.P = [];
    this.id = 4000;
  }
  add(at, p) {
    this.P.push({ ...p, t: this.t0 + at });
    return this;
  }
  /* one TCP conversation: handshake, data, close. msgs: [fromClient, info, data, len] */
  tcp(at, c, s, sport, dport, proto = 'TCP', msgs = [], gap = 18) {
    let t = at,
      a = 1,
      b = 1;
    const C = { src: c, dst: s, sport, dport },
      S = { src: s, dst: c, sport: dport, dport: sport };
    const seq = 100000 + ((sport * 7919) % 800000);
    this.add(t, { ...C, proto: 'TCP', flags: 'S', seq });
    this.add((t += gap), { ...S, proto: 'TCP', flags: 'S.', seq: seq + 5077, ack: seq + 1 });
    this.add((t += gap), { ...C, proto: 'TCP', flags: '.', seq: 1 });
    for (const [mine, info, data, len] of msgs) {
      const n = len ?? data.length;
      this.add((t += gap), {
        ...(mine ? C : S),
        proto,
        flags: 'P.',
        info,
        data,
        len: n,
        seq: mine ? a : b,
        ack: mine ? b : a,
      });
      if (mine) a += n;
      else b += n;
      this.add((t += gap / 2), { ...(mine ? S : C), proto: 'TCP', flags: '.', seq: mine ? b : a, ack: mine ? a : b });
    }
    this.add((t += gap), { ...C, proto: 'TCP', flags: 'F.', seq: a, ack: b });
    this.add((t += gap), { ...S, proto: 'TCP', flags: 'F.', seq: b, ack: a + 1 });
    return this;
  }
  tls(at, c, s, sport, name, sizes = [612, 1380]) {
    const noise = (n) =>
      Array.from({ length: n }, (_, i) => String.fromCharCode(161 + ((i * 37 + sport) % 90))).join('');
    return this.tcp(at, c, s, sport, 443, 'TLSv1.3', [
      [true, 'Client Hello', `\x16\x03\x01${noise(20)}\x00${name}\x00${noise(30)}`, 517],
      [false, 'Server Hello', noise(70), 1420],
      ...sizes.map((n, i) => [i % 2 === 0, 'Application Data', noise(60), n]),
    ]).name(name);
  }
  name(n) {
    for (let i = this.P.length - 1; i >= 0; i--)
      if (this.P[i].info === 'Client Hello') {
        this.P[i].sni = n;
        break;
      }
    return this;
  }
  dns(at, c, ns, name, ans, type = 'A') {
    const id = ++this.id,
      sport = 40000 + (id % 20000);
    this.add(at, {
      src: c,
      dst: ns,
      sport,
      dport: 53,
      proto: 'DNS',
      qname: name,
      qtype: type,
      info: `${id}+ ${type}? ${name}. (${name.length + 18})`,
      len: name.length + 18,
    });
    return this.add(at + 9, {
      src: ns,
      dst: c,
      sport: 53,
      dport: sport,
      proto: 'DNS',
      qname: name,
      qtype: type,
      reply: true,
      info: `${id} ${ans ? `1/0/0 ${type} ${ans}` : 'NXDomain 0/1/0'} (${name.length + 34})`,
      len: name.length + 34,
    });
  }
  done() {
    return this.P.sort((a, b) => a.t - b.t);
  }
}

/* ================= tshark ================= */
export const TSHARK_FIELDS = {
  'frame.number': (p) => p.no,
  'frame.len': (p) => plenOf(p) + 54,
  'frame.time_relative': (p, all) => ((p.t - all[0].t) / 1000).toFixed(6),
  'frame.time': (p) => stamp(p.t),
  'ip.src': (p) => p.src,
  'ip.dst': (p) => p.dst,
  'tcp.srcport': (p) => (l4(p) === 'tcp' ? p.sport : ''),
  'tcp.dstport': (p) => (l4(p) === 'tcp' ? p.dport : ''),
  'udp.srcport': (p) => (l4(p) === 'udp' ? p.sport : ''),
  'udp.dstport': (p) => (l4(p) === 'udp' ? p.dport : ''),
  'tcp.len': (p) => (l4(p) === 'tcp' ? plenOf(p) : ''),
  'tcp.stream': (p, all) => (l4(p) === 'tcp' ? streamsOf(all).get(streamKey(p)) : ''),
  'dns.qry.name': (p) => p.qname || '',
  'dns.flags.response': (p) => (p.proto === 'DNS' ? (p.reply ? 1 : 0) : ''),
  'http.request.method': (p) => (p.proto === 'HTTP' && p.data?.match(/^([A-Z]+) \S+ HTTP/)?.[1]) || '',
  'http.request.uri': (p) => (p.proto === 'HTTP' && p.data?.match(/^[A-Z]+ (\S+) HTTP/)?.[1]) || '',
  'http.host': (p) => (p.proto === 'HTTP' && p.data?.match(/^Host: (.+?)\r?$/im)?.[1]) || '',
  'http.user_agent': (p) => (p.proto === 'HTTP' && p.data?.match(/^User-Agent: (.+?)\r?$/im)?.[1]) || '',
  'http.response.code': (p) => (p.proto === 'HTTP' && p.data?.match(/^HTTP\/1\.1 (\d+)/)?.[1]) || '',
  'tls.handshake.extensions_server_name': (p) => p.sni || '',
  'tcp.flags.syn': (p) => (l4(p) === 'tcp' ? +flagSet(p).has('S') : ''),
  'tcp.flags.ack': (p) => (l4(p) === 'tcp' ? +flagSet(p).has('.') : ''),
  'tcp.flags.reset': (p) => (l4(p) === 'tcp' ? +flagSet(p).has('R') : ''),
};
const MULTI = {
  'ip.addr': ['ip.src', 'ip.dst'],
  'tcp.port': ['tcp.srcport', 'tcp.dstport'],
  'udp.port': ['udp.srcport', 'udp.dstport'],
};
export const streamKey = (p) => [`${p.src}:${p.sport}`, `${p.dst}:${p.dport}`].sort().join('|');
export function streamsOf(all) {
  if (all._st) return all._st;
  const m = new Map();
  for (const p of all) if (l4(p) === 'tcp' && !m.has(streamKey(p))) m.set(streamKey(p), m.size);
  Object.defineProperty(all, '_st', { value: m });
  return m;
}
export function displayFilter(text) {
  const T = text.match(/"[^"]*"|\(|\)|&&|\|\||==|!=|>=|<=|>|<|!|[^\s()!=<>&|"]+/g) || [];
  let i = 0;
  const bad = (m) => {
    throw new Error(`tshark: ${m || `"${text}" is not a valid display filter`}`);
  };
  const get = (f) => MULTI[f] || (TSHARK_FIELDS[f] ? [f] : bad(`"${f}" is not a field this tshark knows`));
  const prim = () => {
    const t = T[i++];
    if (t == null) bad();
    if (t === '(') {
      const e = expr();
      if (T[i++] !== ')') bad();
      return e;
    }
    if (t === '!' || t === 'not') {
      const e = prim();
      return (p, a) => !e(p, a);
    }
    const op = T[i];
    if (['==', '!=', '>', '<', '>=', '<=', 'eq', 'contains'].includes(op)) {
      i++;
      const F = get(t),
        v = (T[i++] ?? bad()).replace(/^"|"$/g, '');
      const cmp = {
        '==': (a) => String(a) === v,
        eq: (a) => String(a) === v,
        contains: (a) => String(a).includes(v),
        '>': (a) => a !== '' && +a > +v,
        '<': (a) => a !== '' && +a < +v,
        '>=': (a) => a !== '' && +a >= +v,
        '<=': (a) => a !== '' && +a <= +v,
      };
      return op === '!='
        ? (p, a) => F.every((f) => String(TSHARK_FIELDS[f](p, a)) !== v)
        : (p, a) => F.some((f) => cmp[op](TSHARK_FIELDS[f](p, a)));
    }
    if (t === 'http.request') return (p) => TSHARK_FIELDS['http.request.method'](p) !== '';
    if (t === 'http.response') return (p) => TSHARK_FIELDS['http.response.code'](p) !== '';
    if (['tcp', 'udp', 'icmp', 'arp'].includes(t)) return (p) => l4(p) === t;
    if (t === 'ip') return (p) => p.proto !== 'ARP';
    if (['http', 'dns'].includes(t)) return (p) => p.proto === t.toUpperCase();
    if (t === 'tls') return (p) => p.proto.startsWith('TLS');
    const F = get(t);
    return (p, a) => F.some((f) => TSHARK_FIELDS[f](p, a) !== '');
  };
  const and = () => {
    let a = prim();
    while (['&&', 'and'].includes(T[i])) {
      i++;
      const x = a,
        b = prim();
      a = (p, z) => x(p, z) && b(p, z);
    }
    return a;
  };
  const expr = () => {
    let a = and();
    while (['||', 'or'].includes(T[i])) {
      i++;
      const x = a,
        b = and();
      a = (p, z) => x(p, z) || b(p, z);
    }
    return a;
  };
  const e = expr();
  if (i < T.length) bad();
  return e;
}
export const tsharkLine = (p, all) =>
  `${lpad(p.no, 5)} ${lpad(((p.t - all[0].t) / 1000).toFixed(6), 11)} ${lpad(p.src || '', 15)} → ${pad(p.dst || '', 15)} ${pad(p.proto, 7)} ${lpad(plenOf(p) + 54, 5)} ${l4(p) === 'tcp' ? (p.proto === 'TCP' ? `${p.sport} → ${p.dport} [${[...flagSet(p)].map((f) => ({ S: 'SYN', '.': 'ACK', F: 'FIN', R: 'RST', P: 'PSH' })[f]).join(', ')}] Len=${plenOf(p)}` : p.info) : p.proto === 'DNS' ? `Standard query ${p.reply ? 'response ' : ''}${p.info.replace(/ \(\d+\)$/, '')}` : p.info}`;
