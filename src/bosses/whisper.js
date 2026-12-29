import { attacker } from '../engine/kit.js';
import { Capture, packPcap } from '../engine/net.js';
import { pick, rand } from '../engine/util.js';
import { START, mine } from '../missions/helpers.js';

const SITES = [
    ['news.example', '198.51.100.61'],
    ['video.example', '198.51.100.62'],
    ['mail.example', '198.51.100.63'],
    ['docs.example', '198.51.100.64'],
  ],
  NS = '10.60.0.1',
  FILE = '/home/learner/tap.pcap';
const hex = (s) => [...s].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
const noise = (n) => Array.from({ length: n }, () => '0123456789abcdef'[rand(0, 15)]).join('');
let port = 0;
const sport = () => 33000 + (port = (port + 37) % 27000);
const T = (f) => f.s.t0 + f.t * 1000;
function wire(f, fill) {
  const c = new Capture(T(f) + rand(0, 300));
  fill(c);
  for (const p of c.done()) f.w.pkt(p);
  f.s.fresh = true;
}
const get = (path, host) => [
    true,
    `GET ${path} HTTP/1.1`,
    `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: Mozilla/5.0\r\n\r\n`,
  ],
  ok = [false, 'HTTP/1.1 200 OK', 'HTTP/1.1 200 OK\r\nServer: nginx\r\n\r\n<p>ok</p>'];
/* its four voices */
const VOICES = [
  { gap: 6, talk: (f, ip) => wire(f, (c) => c.tls(0, ip, f.s.c2, sport(), 'cdn-telemetry.example', [96, 64])) },
  {
    gap: 5,
    talk: (f, ip) =>
      wire(f, (c) => c.dns(0, ip, NS, `${noise(18)}.${(f.s.n = (f.s.n || 0) + 1)}.sync.${f.s.dom}`, '203.0.113.9')),
  },
  {
    gap: 7,
    talk: (f, ip) =>
      wire(f, (c) => {
        const d = `id=${rand(1000, 9999)}&name=patient&file=${noise(24)}`;
        c.tcp(0, ip, SITES[3][1], sport(), 80, 'HTTP', [
          [
            true,
            'POST /upload HTTP/1.1',
            `POST /upload HTTP/1.1\r\nHost: docs.example\r\nUser-Agent: Mozilla/5.0\r\nContent-Length: ${d.length}\r\n\r\n${d}`,
          ],
          ok,
        ]);
      }),
  },
  {
    gap: 9,
    talk: (f, ip) =>
      wire(f, (c) => f.s.pieces.forEach((q, i) => c.dns(i * 120, ip, NS, `${q}.${i}.cmd.${f.s.dom}`, '203.0.113.9'))),
  },
];
const voice = (f) => VOICES[Math.min(f.at, 3)];
function move(f) {
  const L = f.w.data.pcs.filter((h) => !h.isolated && h !== f.s.host);
  f.s.host = pick(L);
  f.s.hush = 7;
  f.s.caught = false;
  f.rest('leak', 10);
  f.rest('talk');
}
const cut = (n, o) => ({
  ...o,
  done: (f) => f.s.hits >= n,
  start: (f) => {
    if (n > 1) move(f);
  },
});

export const WHISPER = {
  id: 'whisper',
  track: 'Traffic Analysis',
  name: 'Whisper',
  line: 'It is already talking. Nobody is listening.',
  limit: 480,
  floor: 3,
  unit: 'records safe',
  time: 8,
  brief: [
    'Six office machines. One of them is telling a stranger everything.',
    'Whisper does not break anything. It hides inside ordinary traffic and carries your records out, a few bytes at a time.',
    'You have a tap on the wire. When you know which machine it speaks through, name it, and I cut that machine off. Do not name the wrong one.',
  ],
  goal: 'Everything on the wire is written to `~/tap.pcap`, and `sudo tcpdump` shows it live. Find the machine Whisper speaks through and type `answer ADDRESS`. It moves and changes its voice each time. In the end, find the word that shuts it down, and answer that.',
  win: 'Silence. This time it is real.',
  lose: {
    units: 'There is nothing left to steal. It has everything.',
    time: 'You listened too long. It finished, and left.',
  },
  build(w, f) {
    const h = attacker(w, { ip: '10.60.0.5', files: { [FILE]: mine('') } });
    h.tap = true;
    f.s.t0 = Math.floor(Date.now() / 1000) * 1000;
    f.s.c2 = `203.0.113.${rand(30, 220)}`;
    f.s.dom = pick(['skyloft.test', 'cloudpaw.test', 'fastbyte.test']);
    f.s.hits = 0;
    const used = new Set([1, 5]);
    w.data.pcs = Array.from({ length: 6 }, (_, i) => {
      let n;
      do n = rand(20, 220);
      while (used.has(n));
      used.add(n);
      return w.addHost({ name: `desk${i + 1}`, ip: `10.60.0.${n}`, role: 'Office computer' });
    });
    f.s.word = `${pick(['ember', 'hollow', 'raven', 'winter', 'cinder'])}-${pick(['gate', 'lantern', 'bridge', 'mirror'])}-${rand(100, 999)}`;
    f.s.pieces = hex(f.s.word).match(/.{1,12}/g);
    move(f);
    f.s.hush = 0;
    return {
      entry: START.entry,
      units: Array.from({ length: 12 }, (_, i) => ({
        id: 'rec-' + (i + 1),
        label: `Records ${String.fromCharCode(65 + i)}`,
      })),
    };
  },
  on(f, e) {
    if (e.type !== 'answer') return;
    const v = String(e.v).trim().toLowerCase(),
      s = f.s;
    if (f.at === 3) {
      const good = v === s.word;
      if (good) s.hits = 4;
      e.reply = {
        ok: good,
        msg: good
          ? 'The word is accepted. Whisper stops in the middle of a sentence.'
          : 'Nothing happens. That is not the word.',
      };
      if (!good && f.w.data.pcs.some((h) => h.ips[0] === v))
        e.reply.msg = 'Cutting it off no longer helps. It answers to a word now.';
      return;
    }
    const h = f.w.data.pcs.find((x) => x.ips[0] === v || x.name === v);
    if (!h) {
      e.reply = { ok: false, msg: 'Name one of the office machines by its address: 10.60.0.x' };
      return;
    }
    if (h.isolated) {
      e.reply = { ok: false, msg: `${h.name} is already cut off.` };
      return;
    }
    if (h === s.host && !s.hush) {
      h.isolated = true;
      f.w.emit('isolate', { host: h.name, on: true });
      s.hits++;
      e.reply = { ok: true, msg: `${h.name} is cut off. The whisper stops.` };
      return;
    }
    e.reply = {
      ok: false,
      msg: s.hush ? 'It is not speaking right now. Wait until you hear it again.' : `${h.name} was innocent.`,
    };
    if (!s.hush) {
      const L = f.standing();
      f.lose(L.at(-1), `You accused ${h.name}. It was innocent, and Whisper used the time.`);
    }
  },
  tick(f, dt) {
    const s = f.s,
      w = f.w,
      pcs = w.data.pcs.filter((h) => !h.isolated);
    if (s.hush) {
      s.hush = Math.max(0, s.hush - dt * f.speed);
      if (!s.hush)
        f.react(
          [
            '',
            'It is talking again, from another machine. No more regular calls. Listen to the names it asks for.',
            'It moved, and it stopped hiding in the dark. It is speaking in plain text now, to a site everybody uses.',
            'It is cornered. Its owner is sending it orders, cut into pieces. One of them is the word that shuts it down.',
          ][f.at],
        );
    }
    /* honest office noise */
    if (f.t % 2 === 0) {
      const h = pick(pcs),
        [n, ip] = pick(SITES);
      wire(f, (c) => {
        c.dns(0, h.ips[0], NS, n, ip);
        if (Math.random() < 0.3)
          c.tcp(40, h.ips[0], ip, sport(), 80, 'HTTP', [
            get(pick(['/', '/today', '/search?q=lunch', '/style.css']), n),
            ok,
          ]);
        else c.tls(40, h.ips[0], ip, sport(), n, [rand(300, 900), rand(900, 1400)]);
      });
    }
    if (!s.hush) {
      s.beat = (s.beat ?? 0) + dt;
      if (s.beat >= voice(f).gap) {
        s.beat = 0;
        voice(f).talk(f, s.host.ips[0]);
      }
      if (f.every('leak', 31, dt)) {
        f.lose(f.standing()[0], s.leaked ? '' : 'A block of records just left the building.');
        s.leaked = true;
      }
    }
    if (s.fresh && f.t % 2 === 0) {
      s.fresh = false;
      const fs = w.hosts.tayri.fs,
        old = fs.read(FILE);
      w.data.pcaps?.delete(old);
      fs.put(FILE, packPcap(w, w.packets.slice(-700)), { owner: 'learner', group: 'learner' });
    }
  },
  phases: [
    cut(1, {
      do: 'Everybody uses the `198.51.100.x` sites. One machine also calls an outside address that nobody else knows, as regular as a clock. **Which office machine?** Type `answer ADDRESS`.',
      how: "tcpdump -n -r tap.pcap 'tcp[tcpflags] == tcp-syn and not dst net 198.51.100.0/24'   The machine is the first address, without the port. Then   answer ADDRESS",
      land: 'Cut off. It had other machines ready.',
    }),
    cut(2, {
      do: 'It hides in **DNS** now. One machine asks for names no person would type. Which one?',
      how: "tshark -r tap.pcap -Y 'dns.flags.response == 0' -T fields -e ip.src -e dns.qry.name   Look for long, strange names at the end of the list. Then   answer ADDRESS",
      land: 'Two machines down. It will change its voice again.',
    }),
    cut(3, {
      do: 'It speaks plain **HTTP** to an ordinary site. Everybody else only **asks** for pages. One machine **sends** something. Which one?',
      how: `tshark -r tap.pcap -Y 'http.request.method == "POST"' -T fields -e ip.src -e http.request.uri   Then   answer ADDRESS`,
      land: 'Three. It has nowhere left to go.',
    }),
    cut(4, {
      do: () =>
        'Its owner sends orders through DNS names that contain **cmd**. The first part of each name is a piece of text written in **hex**. Put the pieces together and type `answer WORD`.',
      how: (f) =>
        `tshark -r tap.pcap -Y 'dns.flags.response == 0 && dns.qry.name contains "cmd"' -T fields -e dns.qry.name | tail -${f.s.pieces.length} | cut -d. -f1 | tr -d '\\n' | xxd -r -p   There are ${f.s.pieces.length} pieces, numbered from 0. Then   answer WORD`,
    }),
  ],
};
