import { c, pad, lpad, pick, rand, sha256 } from './util.js';

/* Wi-Fi: the networks in the air, the devices on them, and the tools that listen, push and guess.
   All of it is made up inside the lab. Nothing here knows about the wireless card of the real computer.

   w.air.aps: [{ ssid, bssid, ch, sig, sec, cipher, auth, psk, pmf, hidden, wps, pin, locked, net, host, deny, on }]
   w.air.sta: [{ mac, name, ssid, psk, bssid, sig, probes, safe, old, managed, near }]   bssid: where it is connected right now
   An access point with a `host` follows /etc/hostapd/*.conf on that machine, read when hostapd starts. */
export const WIFI_BIN = [
  'nmcli',
  'iw',
  'airmon-ng',
  'airodump-ng',
  'aireplay-ng',
  'aircrack-ng',
  'wash',
  'reaver',
  'hostapd_cli',
];
const HEX = '0123456789abcdef',
  hex2 = () => HEX[rand(0, 15)] + HEX[rand(0, 15)],
  low = (s) => String(s || '').toLowerCase();
export const newMac = (maker = pick(['a4:2b:b0', '3c:5a:b4', '70:4f:57', '9c:b6:d0'])) =>
  `${maker}:${hex2()}:${hex2()}:${hex2()}`;
/* the last digit of a WPS PIN is a checksum of the first seven */
export const wpsPin = (n = rand(1000000, 9999999)) => {
  const d = [...String(n)].map(Number),
    sum = d.reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0);
  return `${n}${(10 - (sum % 10)) % 10}`;
};
const wait = (w, ms, fn) => w.after(ms, fn);

export function addAir(w, { aps = [], sta = [] } = {}) {
  w.air = {
    aps: aps.map((a) => ({
      sec: 'WPA2',
      cipher: 'CCMP',
      auth: 'PSK',
      pmf: 0,
      on: true,
      sig: -60,
      deny: [],
      pin: wpsPin(),
      ...a,
    })),
    sta: [],
    seen: null,
  };
  sta.forEach((s) => addStation(w, s));
  return w.air;
}
export function addStation(w, s) {
  const q = { mac: newMac(), sig: -55, probes: [], bssid: null, ...s };
  w.air.sta.push(q);
  connect(w, q, true);
  return q;
}
export const apOf = (w, bssid) => w.air.aps.find((a) => a.bssid === low(bssid));
const open = (a) => a.sec === 'OPN';
/* would this access point let the device in? */
export const fits = (a, s) =>
  a.on &&
  a.ssid === s.ssid &&
  !a.deny.includes(s.mac) &&
  (open(a) ? !s.safe : a.psk === s.psk) &&
  !(s.old && (a.pmf === 2 || !/WPA2/.test(a.sec))); // old devices know neither WPA3 nor signed management frames
const loud = (a, s) => a.sig + (s.near === a.bssid ? 100 : 0); // near: the access point in the same room
/* a device picks the strongest network with the name it knows. `safe` devices never take an open one. */
function connect(w, s, quiet) {
  const a = w.air.aps.filter((q) => fits(q, s)).sort((p, q) => loud(q, s) - loud(p, s))[0],
    was = s.bssid;
  s.bssid = a?.bssid || null;
  s.since = Date.now();
  if (a && !quiet) {
    w.emit('air', { what: 'join', bssid: a.bssid, mac: s.mac, ap: a, sta: s });
    if (!open(a)) w.emit('air', { what: 'handshake', bssid: a.bssid, mac: s.mac, ap: a, sta: s });
  } else if (was && !a) w.emit('air', { what: 'lost', mac: s.mac, sta: s });
  return a;
}
/* every device looks again, for example after the settings of an access point changed */
export function settle(w) {
  for (const s of w.air.sta) {
    const a = s.bssid && apOf(w, s.bssid);
    if (!a || !fits(a, s) || w.air.aps.some((q) => loud(q, s) > loud(a, s) && fits(q, s))) connect(w, s);
  }
}
/* A forged "you are disconnected". It fails where management frames are protected.
   -> how many devices were thrown off */
export function deauth(w, bssid, mac, back = 1500) {
  const a = apOf(w, bssid);
  if (!a?.on || a.pmf === 2) return 0;
  const L = w.air.sta.filter((s) => s.bssid === a.bssid && (!mac || s.mac === low(mac)) && !(a.pmf === 1 && !s.old));
  for (const s of L) {
    s.bssid = null;
    w.emit('air', { what: 'off', bssid: a.bssid, mac: s.mac, ap: a, sta: s });
    wait(w, back, () => !s.bssid && w.air.sta.includes(s) && connect(w, s));
  }
  return L.length;
}

/* ---- access points that are machines in the lab ---- */
export const CONF = '/etc/hostapd',
  DENY = `${CONF}/deny`;
export const readConf = (text) =>
  Object.fromEntries(
    text
      .split('\n')
      .map((l) => l.replace(/\s+#.*$/, '').match(/^\s*([a-z]\w*)\s*=\s*(.*?)\s*$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]]),
  );
/* what hostapd would refuse to start with */
export function confError(k) {
  if (!k.ssid) return 'ssid is missing';
  if (!/^\d+$/.test(k.channel || '')) return 'channel is missing';
  if (!+k.wpa) return null;
  const mgmt = (k.wpa_key_mgmt || 'WPA-PSK').split(/\s+/),
    pass = k.wpa_passphrase || '';
  if (mgmt.some((v) => !['WPA-PSK', 'WPA-PSK-SHA256', 'SAE'].includes(v)))
    return `invalid key_mgmt '${k.wpa_key_mgmt}'`;
  if (pass.length < 8 || pass.length > 63) return `invalid WPA passphrase length ${pass.length} (expected 8..63)`;
  const bad = `${k.wpa_pairwise || ''} ${k.rsn_pairwise || ''}`
    .split(/\s+/)
    .find((v) => v && !['CCMP', 'TKIP', 'GCMP'].includes(v));
  if (bad) return `invalid cipher '${bad}'`;
  if (mgmt.includes('SAE') && !(+k.wpa & 2)) return 'SAE needs wpa=2';
  if (mgmt.includes('SAE') && !+k.ieee80211w) return 'SAE needs ieee80211w=1 or 2';
  return null;
}
function security(k) {
  const v = +k.wpa || 0;
  if (!v) return { sec: 'OPN', cipher: '', auth: '', psk: null };
  const mgmt = k.wpa_key_mgmt || 'WPA-PSK',
    sae = /SAE/.test(mgmt),
    psk = /PSK/.test(mgmt),
    pair = `${v & 2 ? k.rsn_pairwise || k.wpa_pairwise || 'CCMP' : ''} ${v & 1 ? k.wpa_pairwise || 'TKIP' : ''}`;
  return {
    sec: [sae && 'WPA3', psk && v & 2 && 'WPA2', v & 1 && 'WPA'].filter(Boolean).join(' '),
    cipher: [...new Set(pair.trim().split(/\s+/))].join(' '),
    auth: sae ? (psk ? 'SAE PSK' : 'SAE') : 'PSK',
    psk: k.wpa_passphrase,
  };
}
/* nets: { office: { bssid, sig, net, conf } }, one file each */
export function apHost(w, { nets, files = {}, services = [], ...x }) {
  const h = w.addHost({
    role: 'Access point',
    os: 'OpenWrt-style Linux',
    ...x,
    bin: ['hostapd_cli', ...(x.bin || [])],
    services: [
      { name: 'ssh' },
      { name: 'hostapd', product: 'hostapd', version: '2.11', cmd: `/usr/sbin/hostapd ${CONF}/*.conf` },
      ...services,
    ],
    files: {
      ...Object.fromEntries(
        Object.entries(nets).map(([f, n]) => [`${CONF}/${f}.conf`, { c: n.conf, owner: 'root', mode: 0o640 }]),
      ),
      [DENY]: '# One address (MAC) per line. These devices may not connect.\n',
      ...files,
    },
  });
  h.fs.get(CONF).group = 'adm';
  const load = () => {
    const deny = h.fs
      .read(DENY)
      .split('\n')
      .map((l) => low(l.trim().split(/\s/)[0]))
      .filter((l) => /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/.test(l));
    Object.entries(nets).forEach(([f, n], i) => {
      let a = apOf(w, n.bssid);
      if (!a) w.air.aps.push((a = { sig: -50, ...n, host: h.name, pin: wpsPin(), dev: `wlan${i}` }));
      const k = readConf(h.fs.read(`${CONF}/${f}.conf`)),
        on = h.svc.hostapd.active && !confError(k);
      Object.assign(a, security(k), {
        on,
        k,
        ssid: k.ssid || a.ssid,
        ch: +k.channel || a.ch,
        pmf: +k.ieee80211w || 0,
        hidden: k.ignore_broadcast_ssid === '1',
        wps: +k.wps_state > 0,
        locked: k.ap_setup_locked === '1',
        deny,
      });
    });
    /* a card that was on a network whose password changed is off it */
    for (const q of Object.values(w.hosts)) {
      const d = q.wlan,
        a = d?.bssid && apOf(w, d.bssid);
      if (d?.bssid && !(a?.on && a.ssid === d.ssid && (open(a) || a.psk === d.psk))) leave(q);
    }
  };
  h.svc.hostapd.check = () => {
    for (const f of Object.keys(nets)) {
      const e = confError(readConf(h.fs.read(`${CONF}/${f}.conf`)));
      if (e) return `hostapd: ${CONF}/${f}.conf: ${e}`;
    }
    return '';
  };
  load();
  w.on((e) => {
    if (e.type !== 'svc' || e.host !== h.name || e.name !== 'hostapd') return;
    load();
    settle(w);
  });
  return h;
}

/* The machine that hands out the Wi-Fi settings of all company laptops, over the cable if need be.
   security=any makes them join whatever carries the right name. */
export const FLEET = '/etc/fleet/wifi.conf';
export function fleetHost(w, { ssid, pass, security: sec = 'any', ...x }) {
  const h = w.addHost({
    role: 'Laptop management',
    ...x,
    services: [
      { name: 'ssh' },
      { name: 'fleet', product: 'Fleet', version: '4.2', port: 8443, cmd: '/opt/fleet/fleetd' },
    ],
    files: {
      [FLEET]: `# Wi-Fi profile of every company laptop\n# Sent to all of them when the service starts:  sudo systemctl restart fleet\n# security: any   join every network with this name\n#           wpa   join only if it is encrypted and knows our passphrase\nssid=${ssid}\npassphrase=${pass}\nsecurity=${sec}\nautojoin=yes\n`,
      ...(x.files || {}),
    },
  });
  const load = () => {
    const k = readConf(h.fs.read(FLEET));
    for (const s of w.air.sta)
      if (s.managed) Object.assign(s, { ssid: k.ssid, psk: k.passphrase, safe: /^wpa[23]?$/i.test(k.security) });
    settle(w);
  };
  h.svc.fleet.check = () =>
    /^(any|wpa[23]?)$/i.test(readConf(h.fs.read(FLEET)).security || '') ? '' : 'fleetd: security must be any or wpa';
  w.on((e) => {
    if (e.type === 'svc' && e.host === h.name && e.name === 'fleet' && e.active) load();
  });
  load();
  return h;
}

/* ---- the wireless card of a lab machine ---- */
export function addCard(h) {
  h.wlan = { mac: newMac('02:13:37'), mode: 'managed', bssid: null, ssid: '', psk: null };
  h.nics.push({ dev: 'wlan0', mac: h.wlan.mac, up: true, seg: 'air', addrs: [] });
  h.syncNics();
  return h.wlan;
}
function leave(h) {
  const n = h.nics.find((q) => q.dev === 'wlan0');
  Object.assign(h.wlan, { bssid: null, ssid: '', psk: null });
  n.addrs = [];
  h.syncNics();
  h.w.emit('hosts');
  h.w.emit('wifi', { host: h.name, on: false });
}
function join(h, a, psk) {
  const n = h.nics.find((q) => q.dev === 'wlan0');
  Object.assign(h.wlan, { bssid: a.bssid, ssid: a.ssid, psk });
  n.addrs = a.net ? [{ ip: `${a.net}.${rand(120, 190)}`, plen: 24 }] : [];
  h.syncNics();
  h.w.emit('hosts');
  h.w.emit('wifi', { host: h.name, on: true, ssid: a.ssid, bssid: a.bssid });
}

/* ---- captures ---- */
const MAGIC = '\u00d4\u00c3\u00b2\u00a1\x02\x00\x04\x00\x69\x00';
/* B: { bssid: { ssid, ch, sec, hs: [salted hash, mac] | null } } */
const pack = (B) => `${MAGIC}${JSON.stringify(B)}\x00`;
export const unpack = (text) => {
  if (!text.startsWith(MAGIC)) return null;
  try {
    return JSON.parse(text.slice(MAGIC.length, -1));
  } catch {
    return null;
  }
};
const proof = (ssid, psk) => sha256(`${ssid}/${psk}`);

const dbm = (a) => a.sig + rand(-1, 1),
  percent = (s) => Math.max(5, Math.min(100, 2 * (s + 100))),
  nameOf = (a, S) => (a.hidden && !S.known.has(a.bssid) ? `<length:${lpad(a.ssid.length, 3)}>` : a.ssid);

export function installWifi({ def, opt, E, wl }) {
  const air = (x) => {
    if (!x.w.air || !x.h.wlan) throw E(`${x.name}: this machine has no wireless card`);
    return x.w.air;
  };
  const MAC = /^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i;
  const monitor = (x, dev) => {
    air(x);
    x.root();
    if (x.h.wlan.mode !== 'monitor')
      throw E(`${x.name}: ${dev || 'wlan0'} is not in monitor mode. Turn it on with: airmon-ng start wlan0`);
    if (dev !== 'wlan0mon')
      throw E(`${x.name}: no such interface: ${dev || '(none given)'}. The listening one is wlan0mon`);
  };
  const target = (x, b) => {
    if (!b) throw E(`${x.name}: give the address of an access point with ${x.name === 'aireplay-ng' ? '-a' : '-b'}`);
    if (!MAC.test(b)) throw E(`${x.name}: "${b}" is not an address. It has six pairs, as in a4:2b:b0:12:34:56`);
    return apOf(x.w, b);
  };
  const scan = (x) => {
    const A = x.w.air;
    A.seen = {
      t: Date.now(),
      known: A.seen?.known || new Set(),
      aps: A.aps.filter((a) => a.on).map((a) => ({ a, sig: dbm(a) })),
    };
    return A.seen;
  };
  const told = (x) => x.w.emit('air', { what: 'scan' });

  def('nmcli', async (x) => {
    air(x);
    const a = x.args.filter((v) => v[0] !== '-'),
      is = (v, full) => !!v && full.startsWith(v),
      d = x.h.wlan;
    const needCard = () => {
      if (d.mode === 'monitor')
        throw E(
          'Error: No Wi-Fi device found. wlan0 is listening as wlan0mon. Give it back with: sudo airmon-ng stop wlan0mon',
        );
    };
    if (is(a[0], 'device') && is(a[1], 'wifi') && is(a[2], 'connect')) {
      needCard();
      const ssid = a[3],
        after = (k) => (a.indexOf(k, 4) > 0 ? a[a.indexOf(k, 4) + 1] : null),
        pass = after('password'),
        bssid = after('bssid');
      if (!ssid) throw E('usage: nmcli dev wifi connect NAME [password PASSWORD]');
      await x.sleep(900);
      const L = x.w.air.aps
        .filter((q) => q.on && (q.ssid === ssid || q.bssid === low(ssid)) && (!bssid || q.bssid === low(bssid)))
        .filter((q) => !q.hidden || after('hidden') === 'yes' || x.w.air.seen?.known.has(q.bssid))
        .sort((p, q) => q.sig - p.sig);
      if (!L.length) throw E(`Error: No network with SSID '${ssid}' found.`);
      const t = L.find((q) => open(q) || q.psk === pass);
      if (!t || (t.deny || []).includes(d.mac))
        throw E(
          `Error: Connection activation failed: ${pass ? 'the password was not accepted' : 'Secrets were required, but not provided'}.`,
        );
      join(x.h, t, pass);
      x.out(`Device 'wlan0' successfully activated with '${md(x)}'.\n`);
      if (open(t)) x.out(c.dim('This network has no encryption. Everybody nearby can read along.') + '\n');
      return;
    }
    if (is(a[0], 'device') && is(a[1], 'wifi') && (!a[2] || is(a[2], 'list') || is(a[2], 'rescan'))) {
      needCard();
      await x.sleep(700);
      const S = scan(x);
      x.out(
        c.bold(
          `${pad('IN-USE', 8)}${pad('BSSID', 19)}${pad('SSID', 18)}${lpad('CHAN', 4)}  ${lpad('SIGNAL', 6)}  ${pad('BARS', 6)}SECURITY`,
        ) + '\n',
      );
      [...S.aps]
        .sort((p, q) => q.sig - p.sig)
        .forEach(({ a: q, sig }) => {
          const n = percent(sig);
          x.out(
            `${pad(d.bssid === q.bssid ? '*' : '', 8)}${pad(q.bssid, 19)}${pad(q.hidden ? '--' : q.ssid, 18)}${lpad(q.ch, 4)}  ${lpad(n, 6)}  ${pad('▂▄▆█'.slice(0, Math.ceil(n / 25)), 6)}${open(q) ? '--' : q.sec}\n`,
          );
        });
      return told(x);
    }
    if (is(a[0], 'device') && a[1] === 'disconnect') {
      needCard();
      if (!d.bssid) throw E("Error: Device 'wlan0' is not connected.");
      leave(x.h);
      return x.out("Device 'wlan0' successfully disconnected.\n");
    }
    if (!a[0] || is(a[0], 'device') || is(a[0], 'connection')) {
      x.out(`${pad('DEVICE', 10)}${pad('TYPE', 10)}${pad('STATE', 14)}CONNECTION\n`);
      if (d.mode === 'monitor') x.out(`${pad('wlan0mon', 10)}${pad('wifi', 10)}${pad('unmanaged', 14)}--\n`);
      else
        x.out(
          `${pad('wlan0', 10)}${pad('wifi', 10)}${pad(d.bssid ? 'connected' : 'disconnected', 14)}${d.ssid || '--'}\n`,
        );
      return;
    }
    throw E('usage: nmcli dev wifi [list]   or   nmcli dev wifi connect NAME password PASSWORD');
  });
  const md = (x) => `${sha256(x.h.wlan.ssid).slice(0, 8)}-${x.h.wlan.ssid}`;

  def('iw', async (x) => {
    air(x);
    const d = x.h.wlan,
      dev = d.mode === 'monitor' ? 'wlan0mon' : 'wlan0',
      a = x.args[0] === 'dev' ? x.args.slice(1) : null;
    if (!a) throw E('usage: iw dev   or   iw dev wlan0 link');
    if (!a.length)
      return x.out(
        `phy#0\n\tInterface ${dev}\n\t\taddr ${d.mac}\n${d.ssid ? `\t\tssid ${d.ssid}\n` : ''}\t\ttype ${d.mode}\n`,
      );
    if (a[0] !== dev) throw E(`command failed: No such device (-19). The card is called ${dev} now`);
    if (a[1] === 'link' || a[1] === 'info') {
      const q = d.bssid && apOf(x.w, d.bssid);
      return x.out(
        q
          ? `Connected to ${q.bssid} (on ${dev})\n\tSSID: ${q.ssid}\n\tchannel: ${q.ch}\n\tsignal: ${dbm(q)} dBm\n`
          : 'Not connected.\n',
      );
    }
    throw E(`usage: iw dev ${dev} link. To list networks use: nmcli dev wifi list`);
  });

  def('airmon-ng', async (x) => {
    air(x);
    const d = x.h.wlan,
      [act, dev] = x.args;
    if (!act)
      return x.out(
        `PHY     Interface   Mode\nphy0    ${pad(d.mode === 'monitor' ? 'wlan0mon' : 'wlan0', 12)}${d.mode}\n`,
      );
    x.root();
    if (act === 'check') return x.out('No process gets in the way.\n');
    if (!['start', 'stop'].includes(act)) throw E('usage: airmon-ng start wlan0   or   airmon-ng stop wlan0mon');
    const want = act === 'start' ? 'wlan0' : 'wlan0mon';
    if ((d.mode === 'monitor') === (act === 'start'))
      return x.out(
        `The card ${act === 'start' ? 'is already in monitor mode, as wlan0mon' : 'is already back to normal, as wlan0'}.\n`,
      );
    if (dev !== want) throw E(`airmon-ng: the card is called ${want}. Use: airmon-ng ${act} ${want}`);
    await x.sleep(600);
    if (d.bssid) leave(x.h);
    d.mode = act === 'start' ? 'monitor' : 'managed';
    x.h.nics.find((n) => n.dev === 'wlan0').up = d.mode === 'managed';
    x.h.syncNics();
    x.out(
      d.mode === 'monitor'
        ? `phy0    wlan0       monitor mode ${c.green('enabled')} on ${c.cyan('wlan0mon')}\n`
        : `phy0    wlan0mon    monitor mode ${c.yellow('disabled')}, the card is ${c.cyan('wlan0')} again\n`,
    );
    x.w.emit('wifi', { host: x.h.name, mode: d.mode });
  });

  def('airodump-ng', async (x) => {
    const { f, _ } = opt(x.args, 'bssid channel write c w');
    monitor(x, _[0]);
    const A = x.w.air,
      ch = +(f.c || f.channel || 0),
      file = f.w || f.write,
      only = f.bssid && f.bssid !== true ? low(f.bssid) : null;
    if (only && !MAC.test(only)) throw E(`airodump-ng: "${f.bssid}" is not an address of an access point`);
    if (file && !only) throw E('airodump-ng: this lab records one network at a time. Add --bssid ADDRESS');
    x.out(c.dim(`Listening on ${ch ? `channel ${ch}` : 'all channels'}...`) + '\n');
    await x.sleep(2600);
    const S = scan(x),
      here = S.aps.filter(({ a }) => (!ch || a.ch === ch) && (!only || a.bssid === only));
    if (!here.length)
      return x.out(
        only && apOf(x.w, only)?.on ? `Nothing heard. That network is not on channel ${ch}.\n` : 'Nothing heard.\n',
      );
    /* a device that talks to a hidden network says its name */
    for (const { a } of here) if (a.hidden && A.sta.some((s) => s.bssid === a.bssid)) S.known.add(a.bssid);
    x.out(
      `\n ${c.bold(`${pad('BSSID', 19)}${lpad('PWR', 4)}${lpad('CH', 4)}  ${pad('ENC', 10)}${pad('CIPHER', 11)}${pad('AUTH', 8)}ESSID`)}\n`,
    );
    here
      .sort((p, q) => q.sig - p.sig)
      .forEach(({ a, sig }) =>
        x.out(
          ` ${pad(a.bssid, 19)}${lpad(sig, 4)}${lpad(a.ch, 4)}  ${pad(a.sec, 10)}${pad(a.cipher, 11)}${pad(a.auth, 8)}${nameOf(a, S)}\n`,
        ),
      );
    x.out(`\n ${c.bold(`${pad('BSSID', 19)}${pad('STATION', 19)}${lpad('PWR', 4)}  Probes`)}\n`);
    A.sta
      .filter((s) => (s.bssid ? here.some(({ a }) => a.bssid === s.bssid) : !only && !ch))
      .forEach((s) =>
        x.out(
          ` ${pad(s.bssid || '(not associated)', 19)}${pad(s.mac, 19)}${lpad(s.sig + rand(-1, 1), 4)}  ${s.probes.join(',')}\n`,
        ),
      );
    x.out('\n');
    told(x);
    if (!file) return;
    /* recording: runs until somebody connects, or until Ctrl+C */
    const a = here[0].a,
      name = /\.cap$/.test(file) ? file : `${file}-01.cap`,
      save = (hs) => x.write(name, pack({ [a.bssid]: { ssid: a.ssid, ch: a.ch, sec: a.sec, hs } }));
    save(null);
    x.out(`Recording to ${c.cyan(name)}. Waiting for a device to connect to ${a.ssid}. Ctrl+C stops.\n`);
    let got = null;
    const off = x.w.on((e) => {
      if (e.type === 'air' && e.what === 'handshake' && e.bssid === a.bssid && /PSK/.test(a.auth)) got ??= e.mac;
      if (e.type === 'air' && e.what === 'off' && e.bssid === a.bssid)
        x.out(c.dim(`  ${e.mac} was disconnected`) + '\n');
    });
    x.w.emit('air', { what: 'record', bssid: a.bssid });
    try {
      while (!got) await x.sleep(200);
    } finally {
      off();
    }
    save([proof(a.ssid, a.psk), got]);
    x.out(`${c.green(`WPA handshake: ${a.bssid}`)}  (from ${got})\nSaved in ${name}.\n`);
    x.w.emit('air', { what: 'saved', bssid: a.bssid });
  });

  def('aireplay-ng', async (x) => {
    const { f, _ } = opt(
      x.args.map((v) => (v === '-0' ? '--deauth' : v)),
      'deauth a c',
    );
    if (f.deauth == null) throw E('usage: aireplay-ng --deauth 5 -a ACCESS-POINT [-c DEVICE] wlan0mon');
    monitor(x, _[0]);
    const n = Math.min(20, +f.deauth || 5),
      a = target(x, f.a);
    if (f.c && !MAC.test(f.c)) throw E(`aireplay-ng: "${f.c}" is not an address of a device`);
    x.out(`Waiting for beacon frame (BSSID: ${f.a})${a?.on ? ` on channel ${a.ch}` : ''}\n`);
    await x.sleep(500);
    if (!a?.on) throw E('No such BSSID available.');
    if (!f.c) x.out(c.dim('Sending to everybody at once. With -c you can pick one device.') + '\n');
    for (let i = 0; i < Math.min(n, 5); i++) {
      await x.sleep(250);
      x.out(`Sending 64 directed DeAuth (code 7). ${f.c ? `STMAC: [${f.c}]` : `BSSID: [${a.bssid}]`}\n`);
    }
    const off = deauth(x.w, a.bssid, f.c);
    x.w.emit('air', { what: 'deauth', bssid: a.bssid, mac: low(f.c), n: off, by: x.h.name });
    if (!off)
      x.out(
        a.pmf
          ? c.yellow('Nobody left. This network signs its management frames, so forged ones are ignored.') + '\n'
          : c.yellow(f.c ? 'That device is not connected there.' : 'Nobody is connected there.') + '\n',
      );
  });

  def('aircrack-ng', async (x) => {
    const { f, _ } = opt(x.args, 'w b e a');
    if (!_.length) throw E('usage: aircrack-ng -w WORDLIST FILE.cap');
    const B = unpack(x.read(_[0]));
    if (!B) throw E(`aircrack-ng: ${_[0]} is not a recording of a Wi-Fi network`);
    const [bssid, r] = Object.entries(B)[0];
    x.out(
      `Reading packets, please wait...\n\n   #  ${pad('BSSID', 19)}${pad('ESSID', 18)}Encryption\n   1  ${pad(bssid, 19)}${pad(r.ssid, 18)}${r.sec === 'OPN' ? 'None' : `WPA (${r.hs ? 1 : 0} handshake)`}\n\n`,
    );
    if (!r.hs) throw E('No handshake in this recording. Somebody has to connect while you record.');
    if (!f.w) throw E('Please specify a dictionary (option -w).');
    let n = 0;
    for (const word of wl(x, f.w)) {
      n++;
      if (n % 60 === 0) {
        await x.sleep(140);
        if (n % 240 === 0) x.out(c.dim(`   ${n} keys tested, now at ${word}`) + '\n');
      }
      if (word.length < 8 || proof(r.ssid, word) !== r.hs[0]) continue;
      x.out(`\n   ${c.green(`KEY FOUND! [ ${word} ]`)}\n`);
      x.w.emit('cracked', { users: [r.ssid], pws: [word] });
      return;
    }
    x.out(`\n   KEY NOT FOUND. The password is not on this list (${n} tried).\n`);
    return 1;
  });

  def('wash', async (x) => {
    const { f, _ } = opt(x.args, 'i');
    monitor(x, f.i || _[0]);
    await x.sleep(1600);
    const S = scan(x);
    x.out(
      `${pad('BSSID', 20)}${lpad('Ch', 3)}  ${lpad('dBm', 4)}  ${pad('WPS', 5)}${pad('Lck', 5)}ESSID\n${'-'.repeat(60)}\n`,
    );
    S.aps
      .filter(({ a }) => a.wps)
      .forEach(({ a, sig }) =>
        x.out(
          `${pad(a.bssid, 20)}${lpad(a.ch, 3)}  ${lpad(sig, 4)}  ${pad('2.0', 5)}${pad(a.locked ? 'Yes' : 'No', 5)}${nameOf(a, S)}\n`,
        ),
      );
    told(x);
  });
  def('reaver', async (x) => {
    const { f } = opt(x.args, 'i b');
    monitor(x, f.i);
    const a = target(x, f.b);
    x.out(`[+] Waiting for beacon from ${f.b}\n`);
    await x.sleep(600);
    if (!a?.on) throw E('[!] WARNING: Nothing heard from that address');
    x.out(`[+] Associated with ${a.bssid} (ESSID: ${a.ssid})\n`);
    if (!a.wps) throw E('[!] WPS is switched off on this access point. There is no PIN to guess');
    if (a.locked)
      throw E('[!] WARNING: Detected AP rate limiting. After a few wrong PINs this access point stops answering');
    const one = +a.pin.slice(0, 4),
      two = +a.pin.slice(4, 7),
      count = async (to, show) => {
        for (let i = 1; i <= 5; i++) {
          await x.sleep(600);
          if (i < 5) x.out(c.dim(`[+] Trying pin ${show(Math.floor((to * i) / 5))}`) + '\n');
        }
      };
    await count(one, (v) => `${String(v).padStart(4, '0')}0000`);
    x.out(`${c.yellow(`[+] First half found: ${a.pin.slice(0, 4)}`)}  (after ${one + 1} of 10000)\n`);
    await count(two, (v) => wpsPin(+(a.pin.slice(0, 4) + String(v).padStart(3, '0'))));
    x.out(
      `${c.yellow(`[+] Second half found: ${a.pin.slice(4)}`)}  (after ${two + 1} of 1000)\n[+] WPS PIN: '${a.pin}'\n[+] WPA PSK: '${c.green(a.psk)}'\n[+] AP SSID: '${a.ssid}'\n`,
    );
    x.w.emit('air', { what: 'wps', bssid: a.bssid });
  });

  def('hostapd_cli', (x) => {
    const mine = (x.w.air?.aps || []).filter((a) => a.host === x.h.name);
    if (!mine.length) throw E('Failed to connect to hostapd');
    x.root();
    if (!x.h.svc.hostapd.active) throw E('Failed to connect to hostapd: it is not running');
    const a = x.args.filter((v, i) => v !== '-i' && x.args[i - 1] !== '-i'),
      dev = x.args[x.args.indexOf('-i') + 1],
      L = x.args.includes('-i') ? mine.filter((q) => q.dev === dev) : mine;
    if (!L.length) throw E(`hostapd_cli: there is no interface ${dev}. Here: ${mine.map((q) => q.dev).join(', ')}`);
    if (a[0] === 'all_sta') {
      for (const q of L) {
        x.out(`Selected interface '${q.dev}' (${q.ssid})\n`);
        x.w.air.sta
          .filter((s) => s.bssid === q.bssid)
          .forEach((s) =>
            x.out(
              `${s.mac}  signal=${s.sig + rand(-1, 1)}  connected=${Math.max(1, Math.round((Date.now() - s.since) / 1000))}s\n`,
            ),
          );
      }
      return;
    }
    if (a[0] === 'status' || !a[0]) {
      for (const q of L)
        x.out(
          `${q.dev}: state=${q.on ? 'ENABLED' : 'DISABLED'} ssid=${q.ssid} bssid=${q.bssid} channel=${q.ch} security=${q.sec.replace(/ /g, '+')}\n`,
        );
      return;
    }
    if (a[0] === 'deauthenticate' && MAC.test(a[1] || '')) {
      const s = x.w.air.sta.find((q) => q.mac === low(a[1]) && L.some((p) => p.bssid === q.bssid));
      if (!s) throw E('FAIL');
      s.bssid = null;
      wait(x.w, 1500, () => !s.bssid && connect(x.w, s));
      return x.out('OK\n');
    }
    throw E('usage: hostapd_cli status|all_sta|deauthenticate ADDRESS');
  });
}
