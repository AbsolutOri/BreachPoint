import { h } from './dom.js';
import { ICON } from './icons.js';
import { seen } from './motion.js';

/* The Airwaves window: every access point as a hill, its channel from left to right and its signal upwards.
   With a wireless card it shows the last scan. On the defender's side (air.watch) it follows the sensors. */
export const hasAir = (w) => !!w.air && (w.air.watch || Object.values(w.hosts).some((q) => q.wlan));

const NS = 'http://www.w3.org/2000/svg',
  CH = 13,
  TOP = -25,
  LOW = -95;
const s = (tag, attrs, text) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
};
const kind = (a) => (a.sec === 'OPN' ? 'open' : /WEP|WPA( |$)/.test(a.sec) ? 'weak' : 'good');
const WORD = { open: 'open', weak: 'old encryption', good: 'WPA2 or WPA3' };

export function AirApp(session) {
  const w = session.w,
    air = w.air,
    svg = s('svg', { class: 'aw-plot', role: 'img', 'aria-label': 'Access points by channel and signal' }),
    top = h('div', { class: 'aw-top' }),
    empty = h('div', { class: 'aw-empty' }, 'Nothing heard yet. Scan with ', h('code', {}, 'nmcli dev wifi list'), '.'),
    plot = h('div', { class: 'aw-box' }, svg, empty),
    node = h(
      'div',
      { class: 'airv' },
      top,
      plot,
      h('div', { class: 'aw-key' }, ...Object.entries(WORD).map(([k, t]) => h('span', { class: k }, h('i'), t))),
    );
  const hit = new Map(); // access points that lost a device a moment ago
  const list = () => {
    if (air.watch)
      return air.aps
        .filter((a) => a.on)
        .map((a) => ({ a, sig: a.sig, n: air.sta.filter((q) => q.bssid === a.bssid).length }));
    return (air.seen?.aps || []).filter(({ a }) => a.on);
  };
  const head = () => {
    if (air.watch) {
      const on = air.sta.filter((q) => q.managed && q.bssid).length,
        all = air.sta.filter((q) => q.managed).length,
        lured = air.aps
          .filter((a) => a.sec === 'OPN')
          .reduce((k, a) => k + air.sta.filter((q) => q.managed && q.bssid === a.bssid).length, 0);
      return [
        'Sensors',
        all
          ? `${on} of ${all} company laptops connected${lured ? `, ${lured} of them to an open network` : ''}`
          : 'live',
      ];
    }
    const d = Object.values(w.hosts).find((q) => q.wlan).wlan;
    return d.mode === 'monitor'
      ? ['wlan0mon', 'monitor mode, listening to everything']
      : ['wlan0', d.bssid ? `connected to ${d.ssid}` : 'not connected'];
  };
  const draw = () => {
    const [name, state] = head();
    top.replaceChildren(h('b', {}, name), h('span', {}, state));
    const L = list(),
      W = Math.max(260, plot.clientWidth || 560),
      H = Math.max(150, plot.clientHeight || 300),
      base = H - 24,
      x = (c) => 44 + ((W - 66) * (c - 0.5)) / CH,
      y = (v) => 34 + ((base - 34) * (TOP - Math.max(LOW, Math.min(TOP, v)))) / (TOP - LOW);
    empty.hidden = L.length > 0 || !!air.watch;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.replaceChildren();
    for (const v of [-30, -50, -70, -90])
      svg.append(
        s('line', { class: 'aw-grid', x1: 36, x2: W - 8, y1: y(v), y2: y(v) }),
        s('text', { class: 'aw-tick', x: 30, y: y(v) + 4, 'text-anchor': 'end' }, v),
      );
    for (let c = 1; c <= CH; c++)
      svg.append(s('text', { class: 'aw-tick', x: x(c), y: H - 7, 'text-anchor': 'middle' }, c));
    const used = [];
    [...L]
      .sort((p, q) => q.sig - p.sig)
      .forEach(({ a, sig, n }) => {
        const wide = ((W - 66) / CH) * 2.1,
          cx = x(a.ch),
          cy = y(sig),
          off = hit.get(a.bssid) > Date.now(),
          g = s('g', { class: `aw-ap ${kind(a)}${off ? ' hit' : ''}`, 'data-bssid': a.bssid }),
          name = a.hidden && !air.seen?.known.has(a.bssid) && !air.watch ? 'hidden' : a.ssid,
          text = name + (n == null ? '' : `, ${n} device${n === 1 ? '' : 's'}`);
        g.append(
          s(
            'title',
            {},
            `${name}, ${a.bssid}, channel ${a.ch}, ${sig} dBm, ${a.sec === 'OPN' ? 'open' : a.sec}${n == null ? '' : `, ${n} connected`}`,
          ),
          s('path', {
            d: `M${cx - wide} ${base}C${cx - wide * 0.45} ${base} ${cx - wide * 0.55} ${cy} ${cx} ${cy}S${cx + wide * 0.45} ${base} ${cx + wide} ${base}Z`,
          }),
        );
        /* names may not cover each other: look for the next free line */
        const half = text.length * 3.7 + 4,
          lx = Math.max(38 + half, Math.min(W - 8 - half, cx));
        let ly = cy - 6;
        for (let i = 0; i < 24 && used.some((u) => Math.abs(u[0] - lx) < u[2] + half && Math.abs(u[1] - ly) < 14); i++)
          ly += 5;
        ly = Math.min(ly, base - 4);
        used.push([lx, ly, half]);
        g.append(s('text', { x: lx, y: ly, 'text-anchor': 'middle' }, text));
        svg.append(g);
      });
  };
  let due = 0;
  const soon = () => {
    if (due) return;
    due = setTimeout(() => {
      due = 0;
      if (seen(node)) draw();
    }, 60);
  };
  const off = w.on((e) => {
    if (e.type === 'air' && e.what === 'off') {
      hit.set(e.bssid, Date.now() + 900);
      setTimeout(soon, 950);
    }
    if (['air', 'wifi', 'svc'].includes(e.type)) soon();
  });
  const size = new ResizeObserver(soon);
  size.observe(plot);
  draw();
  return {
    icon: ICON.wifi,
    title: 'Airwaves',
    sub: air.watch ? 'sensors' : 'wlan0',
    node,
    focus: soon,
    dispose: () => {
      off();
      size.disconnect();
      clearTimeout(due);
    },
  };
}
