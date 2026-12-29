import { attacker, shopHost, strong, PageSite } from '../../engine/kit.js';
import { Capture, packPcap } from '../../engine/net.js';
import { md5, pick, rand } from '../../engine/util.js';
import { flagFor, mine, START, submitStep } from '../helpers.js';

const get = (path, host, ua = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0') => [
  true,
  `GET ${path} HTTP/1.1`,
  `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: ${ua}\r\nAccept: */*\r\n\r\n`,
];
const ok = (body, type = 'text/html') => [
  false,
  'HTTP/1.1 200 OK',
  `HTTP/1.1 200 OK\r\nServer: nginx\r\nContent-Type: ${type}\r\nContent-Length: ${body.length}\r\n\r\n${body}`,
];
const save = (w, path, cap) =>
  w.hosts.tayri.fs.put(path, packPcap(w, cap.done()), { owner: 'learner', group: 'learner' });
const T0 = () => Math.floor(Date.now() / 1000) * 1000 - 7200000;
const sport = (() => {
  let n = 0;
  return () => 33000 + (n = (n + 37) % 27000);
})();

export const TRAFFIC = [
  {
    id: 'pkt-handshake',
    track: 'Traffic Analysis',
    level: 1,
    time: 14,
    title: 'Watch two machines shake hands',
    brief: `Everything on a network travels in small **packets**. A tool like \`tcpdump\` shows them as they pass.\n\nBefore two machines exchange data over TCP, they greet each other in three packets, the **three-way handshake**:\n\n- **SYN**, shown as \`[S]\`: "Can we talk?"\n- **SYN-ACK**, shown as \`[S.]\`: "Yes. Can you hear me?"\n- **ACK**, shown as \`[.]\`: "I can."\n\nOnce you can read these, you can see why a connection fails without guessing.\n\nYou need **two terminals**: one to watch, one to act. Open the second with **Alt+Enter**. The server is \`10.10.10.20\`.`,
    build(w) {
      const flag = (this._flag = flagFor('handshake'));
      attacker(w);
      this._mystery = pick(['closed', 'filtered']);
      const h = w.addHost({
        name: 'web01',
        ip: '10.10.10.20',
        dns: ['web01.tayri.lab'],
        role: 'Web server',
        services: [
          {
            name: 'nginx',
            site: new PageSite({
              '/': {
                body: '<h1>Hello</h1>\n<p>The interesting part is not on this page. It is in the packets.</p>\n',
                headers: { 'X-Lab-Flag': flag },
              },
            }),
          },
          { name: 'admin', product: 'admin', version: '1', port: 8080 },
          { name: 'app', product: 'app', version: '1', port: 9000, active: this._mystery === 'filtered' },
        ],
      });
      h.fw.on = true;
      h.fw.rules = [
        { act: 'deny', port: '8080', from: 'any' },
        ...(this._mystery === 'filtered' ? [{ act: 'deny', port: '9000', from: 'any' }] : []),
      ];
      return START;
    },
    steps: [
      {
        do: 'In one terminal, start watching traffic to and from the server. In the other, connect to port 80. Find the three packets of the handshake.',
        hint: 'Terminal 1: sudo tcpdump -n -c 3 host 10.10.10.20   Terminal 2: nc -zv 10.10.10.20 80   The -c 3 stops after three packets.',
        check: (p) => p.out(/Flags \[S\][\s\S]*Flags \[S\.\][\s\S]*Flags \[\.\]/, /tcpdump/),
      },
      {
        do: 'Now knock on port **81**, where nothing is listening, and watch again. The server does answer, but with a different flag. What is between the square brackets in **its** packet?',
        hint: 'Terminal 1: sudo tcpdump -n -c 2 port 81   Terminal 2: nc -zv 10.10.10.20 81   Look at the second packet.',
        ask: {
          accept: ['R.', '[R.]', 'R', 'RST', 'RST-ACK'],
          why: 'R is for reset: "Go away, nobody is here." The port is closed, but the machine is alive.',
          nope: 'Look at the packet that comes from 10.10.10.20.81, after the word Flags.',
        },
      },
      {
        do: 'Port **8080** is behind a firewall. Watch what happens there. How many packets does the **server** send back?',
        hint: 'Terminal 1: sudo tcpdump -n -c 3 port 8080   Terminal 2: nc -zv 10.10.10.20 8080   Check who sent each packet: the sender is before the > sign.',
        ask: {
          accept: ['0', 'none', 'zero'],
          why: 'Your machine asks again and again, and gets only silence. That is what "filtered" looks like on the wire.',
          nope: 'Look at the address before the > sign on every line. Does the server ever send one?',
        },
      },
      {
        do: 'Use what you learned. Test port **9000** the same way. Is it `closed` or `filtered`?',
        hint: 'Terminal 1: sudo tcpdump -n -c 2 port 9000   Terminal 2: nc -zv 10.10.10.20 9000   An [R.] back means closed. Only your own [S] packets means filtered.',
        ask: {
          accept() {
            return this._mystery;
          },
          why: 'You read that straight from the packets.',
          nope: 'Did the server send a reset, or nothing at all?',
        },
      },
      submitStep(
        'tcpdump can also print what is **inside** packets. Watch port 80 with `-A` while you fetch the page with curl. The server hides a flag in a header that the page does not show.',
        'Terminal 1: sudo tcpdump -n -A -c 5 port 80   Terminal 2: curl http://10.10.10.20/   Look for X-Lab-Flag, then submit it.',
      ),
    ],
  },
  {
    id: 'pkt-cleartext',
    track: 'Traffic Analysis',
    level: 2,
    time: 16,
    title: 'Read a password off the wire',
    brief: `Plain **HTTP** sends everything as readable text. Anyone on the same Wi-Fi, or on any network in between, can read it. **HTTPS** wraps the same conversation in encryption (TLS).\n\nTraffic can be saved to a file, a **capture**, and studied later. You have one from a café, taken during a security check that the café agreed to: \`cafe.pcap\` in your home folder.\n\n\`tcpdump -r FILE\` reads a capture instead of the live network. After it you can put a **filter**, such as \`port 80\` or \`host 10.0.0.5\`, to keep only the packets you want.`,
    build(w) {
      const flag = (this._flag = flagFor('cleartext'));
      const pass = (this._pass = strong());
      attacker(w);
      shopHost(w, {
        site: {
          users: [
            { name: 'nora', pass, role: 'customer' },
            { name: 'admin', pass: strong(), role: 'admin' },
          ],
          invoices: [
            [1041, 'nora', '89.00', '**** 4410', flag],
            [1042, 'sam', '159.50', '**** 9034', 'not yours'],
          ],
          secret: '-',
        },
        conf: {
          unsafe_sql: 'no',
          check_invoice_owner: 'yes',
          safe_downloads: 'yes',
          escape_html: 'yes',
          ping_tool: 'off',
        },
      });
      const me = (this._victim = `192.168.50.${rand(20, 90)}`),
        shop = '10.10.10.20',
        bank = '198.51.100.200',
        ns = '192.168.50.1';
      const cap = new Capture(T0());
      let t = 0;
      const others = [101, 114, 127, 139].map((n) => `192.168.50.${n}`);
      for (let i = 0; i < 9; i++) {
        const c = pick(others),
          s = pick([
            ['video.example', '198.51.100.61'],
            ['mail.example', '198.51.100.62'],
            ['maps.example', '198.51.100.63'],
          ]);
        cap.dns(t, c, ns, s[0], s[1]);
        cap.tls(t + 40, c, s[1], sport(), s[0], [700, 1400, 300, 1400]);
        t += rand(900, 2600);
      }
      cap.dns(t, me, ns, 'shop.tayri.lab', shop);
      cap.tcp(t + 30, me, shop, sport(), 80, 'HTTP', [
        get('/', 'shop.tayri.lab'),
        ok('<h1>Outdoor gear, small batches</h1>'),
      ]);
      t += 2000;
      cap.tcp(t, me, shop, sport(), 80, 'HTTP', [get('/login', 'shop.tayri.lab'), ok('<h1>Log in</h1>')]);
      t += 6500;
      const form = `user=nora&pass=${pass}`;
      cap.tcp(t, me, shop, sport(), 80, 'HTTP', [
        [
          true,
          'POST /login HTTP/1.1',
          `POST /login HTTP/1.1\r\nHost: shop.tayri.lab\r\nContent-Type: application/x-www-form-urlencoded\r\nContent-Length: ${form.length}\r\n\r\n${form}`,
        ],
        [false, 'HTTP/1.1 302 Found', `HTTP/1.1 302 Found\r\nLocation: /\r\nSet-Cookie: session=${md5(pass)}\r\n\r\n`],
      ]);
      t += 3000;
      cap.dns(t, me, ns, 'bank.tayri.lab', bank);
      cap.tls(t + 40, me, bank, sport(), 'bank.tayri.lab', [540, 1400, 620, 900]);
      t += 1500;
      for (let i = 0; i < 4; i++) {
        cap.tls(t, pick(others), '198.51.100.62', sport(), 'mail.example', [500, 900]);
        t += rand(500, 1500);
      }
      save(w, '/home/learner/cafe.pcap', cap);
      return START;
    },
    steps: [
      {
        do: 'Open the capture and look at the first packets. Each line shows the time, then sender > receiver.',
        hint: 'tcpdump -n -r cafe.pcap | head -20',
        check: (p) => p.out(/IP \d+\.\d+\.\d+\.\d+/, /tcpdump .*cafe\.pcap/),
      },
      {
        do: 'Most people in the café use encrypted connections (port 443). **One** machine also uses plain HTTP on port 80. What is its **IP address**?',
        hint: 'tcpdump -n -r cafe.pcap port 80   The one that is not 10.10.10.20 (the shop) is the visitor. The last number, after the final dot, is the port.',
        ask: {
          accept() {
            return this._victim;
          },
          why: 'Everything that machine sent to the shop is readable.',
          nope: 'It starts with 192.168.50. Leave out the port at the end.',
        },
      },
      {
        do: 'Print the text inside those packets and find the login form being sent. What **password** did the visitor type?',
        hint: `tcpdump -n -A -r cafe.pcap port 80 | grep pass=   It is after "pass=".`,
        ask: {
          accept() {
            return this._pass;
          },
          why: 'No cracking and no guessing. It was simply there to read.',
          nope: 'Look for a line with user=...&pass=... and copy what follows pass=',
        },
      },
      {
        do: 'Try the same with the encrypted traffic on port 443. The contents are noise now. One thing still leaks: the **name of the site**, sent before encryption starts. Which **bank** site did that visitor open?',
        hint: `tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e ip.src -e tls.handshake.extensions_server_name`,
        ask: {
          accept: ['bank.tayri.lab', 'https://bank.tayri.lab'],
          why: 'HTTPS hides what you do on a site, but not which site you visit.',
          nope: 'Find the name with "bank" in it.',
        },
      },
      submitStep(
        'Prove the impact: log in to `http://shop.tayri.lab` as **nora** with that password, open invoice 1041, and submit the flag in its note.',
        `curl -i -d "user=nora&pass=PASSWORD" http://shop.tayri.lab/login   copy the session value from Set-Cookie, then   curl -b "session=VALUE" "http://shop.tayri.lab/invoice?id=1041"`,
      ),
    ],
  },
  {
    id: 'pkt-scan',
    track: 'Traffic Analysis',
    level: 3,
    time: 18,
    title: 'Spot the scanner in a capture',
    brief: `This capture, \`dmz.pcap\`, comes from the edge of a company network. Between the ordinary customers, somebody was looking for a way in, and found one.\n\nA normal visitor opens a few connections, all to the same port. A **port scan** looks different: one address sends a **SYN** to many ports, one after another, and most of them are refused.\n\ntcpdump can filter on flags. \`tcp[tcpflags] == tcp-syn\` keeps only the packets that **start** a connection. Put filters like that in single quotes. The server is \`10.10.10.20\`.`,
    build(w) {
      const flag = (this._flag = flagFor('scan'));
      attacker(w);
      const srv = '10.10.10.20',
        bad = (this._bad = `203.0.113.${rand(30, 220)}`),
        door = (this._door = pick([8080, 8443, 9090, 8888]));
      const cap = new Capture(T0());
      let t = 0;
      const good = [14, 27, 63, 88, 91].map((n) => `198.51.100.${n}`);
      const buy = () =>
        cap.tcp(t, pick(good), srv, sport(), 80, 'HTTP', [
          get(pick(['/', '/products?category=bags', '/reviews', '/search?q=rope']), 'shop.tayri.lab'),
          ok('<h1>Tayri Gear</h1>'),
        ]);
      for (let i = 0; i < 14; i++) {
        buy();
        t += rand(300, 1500);
      }
      const ports = [
        21, 22, 23, 25, 53, 80, 110, 111, 135, 139, 143, 389, 443, 445, 587, 993, 995, 1433, 1521, 2049, 3000, 3306,
        3389, 5000, 5432, 5900, 6379, 8000, 8080, 8443, 8888, 9090, 9200, 27017,
      ];
      this._n = ports.length;
      const open = [22, 80, door],
        sp = 51234;
      ports.forEach((q, i) => {
        const at = t + i * 11,
          C = { src: bad, dst: srv, sport: sp, dport: q, proto: 'TCP' },
          S = { src: srv, dst: bad, sport: q, dport: sp, proto: 'TCP' };
        cap.add(at, { ...C, flags: 'S', seq: 7000 + i });
        if (open.includes(q)) {
          cap.add(at + 4, { ...S, flags: 'S.', seq: 9000 + i, ack: 7001 + i });
          cap.add(at + 8, { ...C, flags: 'R', seq: 7001 + i });
        } else cap.add(at + 4, { ...S, flags: 'R.', ack: 7001 + i });
      });
      t += 1200;
      for (let i = 0; i < 6; i++) {
        buy();
        t += rand(300, 1200);
      }
      cap.tcp(t, bad, srv, sport(), door, 'HTTP', [
        get('/', 'shop.tayri.lab:' + door, 'curl/8.9.1'),
        ok('<h1>Backup console</h1><a href="/export/users.sql">export</a>'),
      ]);
      t += 4000;
      cap.tcp(t, bad, srv, sport(), door, 'HTTP', [
        get('/export/users.sql', 'shop.tayri.lab:' + door, 'curl/8.9.1'),
        ok(
          `-- customer accounts, exported without a login\nINSERT INTO users VALUES (1,'nora');\nINSERT INTO users VALUES (2,'sam');\n-- ${flag}\n`,
          'text/plain',
        ),
      ]);
      t += 2000;
      for (let i = 0; i < 8; i++) {
        buy();
        t += rand(300, 1500);
      }
      save(w, '/home/learner/dmz.pcap', cap);
      return START;
    },
    steps: [
      {
        do: 'Count how many connections each address **starts**. Which address stands out?',
        hint: `tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn' | awk '{print $3}' | cut -d. -f1-4 | sort | uniq -c | sort -rn   The $3 column is the sender, and cut drops the port.`,
        ask: {
          accept() {
            return this._bad;
          },
          why: 'Dozens of connection attempts, while the customers made a few each.',
          nope: 'It is the address with the highest count.',
        },
      },
      {
        do: 'Look at which ports it tried. How many **different ports** did it send a SYN to?',
        hint: `tcpdump -n -r dmz.pcap 'src host ADDRESS and tcp[tcpflags] == tcp-syn' | awk '{print $5}' | sort -u | wc -l   The $5 column is the receiver with its port.`,
        ask: {
          accept() {
            return String(this._n);
          },
          why: 'Nobody needs that many different services within half a second.',
          nope: 'Count each port once: sort -u removes repeats, and wc -l counts lines.',
        },
      },
      {
        do: 'A port that is **open** answers with SYN-ACK. Three ports did. Besides 22 and 80, which one?',
        hint: `tcpdump -n -r dmz.pcap 'dst host ADDRESS and tcp[tcpflags] == (tcp-syn|tcp-ack)'   The port is the last number before the > sign.`,
        ask: {
          accept() {
            return String(this._door);
          },
          why: 'That is the door the scan was looking for.',
          nope: 'Find the SYN-ACK packets the server sent to the scanner. The sender column ends with the port.',
        },
      },
      {
        do: 'After the scan, the attacker came back to that port. What did they ask for? Give the full **path** of the file they downloaded.',
        hint: `tshark -r dmz.pcap -Y 'http.request && ip.src == ADDRESS' -T fields -e http.request.method -e http.request.uri`,
        ask: {
          accept: ['/export/users.sql', 'users.sql', 'GET /export/users.sql'],
          why: 'A backup page without a login, on a port nobody was watching.',
          nope: 'List the web requests that came from that address. One of them is a file.',
        },
      },
      submitStep(
        'See what the server handed over. Read the contents of that conversation and submit the flag inside the file.',
        `tcpdump -n -A -r dmz.pcap 'src port PORT and dst host ADDRESS'   with the open port and the attacker's address`,
      ),
    ],
  },
  {
    id: 'pkt-beacon',
    track: 'Traffic Analysis',
    level: 4,
    time: 22,
    title: 'Catch malware phoning home',
    brief: `Malware needs orders. An infected machine contacts its controller again and again to ask "anything new?" That is a **beacon**. It is small, often encrypted, and hides in ordinary traffic.\n\nYou cannot read it, but you can recognise its **rhythm**. People click at random moments. Programs run like clockwork.\n\nStolen data often leaves through **DNS**, because almost every network lets DNS out. The malware cuts the data into pieces and asks for names like \`PIECE.evil.test\`. The attacker owns that domain, so every question lands with them.\n\nThe capture is \`office.pcap\`. The office machines are \`10.60.0.x\`.`,
    build(w) {
      const flag = (this._flag = flagFor('beacon'));
      attacker(w);
      const sick = (this._sick = `10.60.0.${rand(20, 80)}`),
        c2 = (this._c2 = `203.0.113.${rand(30, 220)}`),
        gap = (this._gap = pick([30, 45, 60, 90])),
        dom = (this._dom = pick(['skyloft.test', 'cloudpaw.test', 'fastbyte.test']));
      const cap = new Capture(T0()),
        ns = '10.60.0.1';
      const pcs = [101, 112, 123, 134].map((n) => `10.60.0.${n}`).concat(sick);
      const sites = [
        ['news.example', '198.51.100.61'],
        ['video.example', '198.51.100.62'],
        ['mail.example', '198.51.100.63'],
        ['docs.example', '198.51.100.64'],
      ];
      const total = gap * 14 * 1000;
      for (let i = 0; i < 46; i++) {
        const t = rand(0, total),
          s = pick(sites),
          c = pick(pcs);
        cap.dns(t, c, ns, s[0], s[1]);
        cap.tls(t + 40, c, s[1], sport(), s[0], [rand(300, 900), rand(900, 1400), rand(200, 900), 1400]);
      }
      for (let i = 0; i < 14; i++) cap.tls(3000 + i * gap * 1000, sick, c2, sport(), 'cdn-telemetry.example', [96, 64]);
      const hex = [...`${flag}\n`]
        .map((q) => q.charCodeAt(0).toString(16).padStart(2, '0'))
        .join('')
        .match(/.{1,10}/g);
      hex.forEach((q, i) => cap.dns(gap * 5000 + i * 1700, sick, ns, `${q}.${i}.sync.${dom}`, '203.0.113.9', 'A'));
      save(w, '/home/learner/office.pcap', cap);
      return START;
    },
    steps: [
      {
        do: 'Get an overview first: who talks to whom?',
        hint: 'tshark -r office.pcap -q -z conv,ip',
        check: (p) => p.out(/Conversation/, /tshark.*conv/),
      },
      {
        do: 'The `198.51.100.x` addresses are well-known sites that everybody uses. One outside address is contacted by **only one** machine. What is that **outside** address?',
        hint: `tcpdump -n -r office.pcap 'tcp[tcpflags] == tcp-syn and not dst net 198.51.100.0/24'   Read the receiver, without the port.`,
        ask: {
          accept() {
            return this._c2;
          },
          why: 'One machine, one unknown address, many small connections. That is worth a closer look.',
          nope: 'Leave out the 10.60.0.x and 198.51.100.x addresses. One is left that is used for connections on port 443.',
        },
      },
      {
        do: 'Look at the rhythm. The option `-ttt` shows the time since the previous packet. How many **seconds** are between two connections to that address?',
        hint: `tcpdump -ttt -n -r office.pcap 'dst host ADDRESS and tcp[tcpflags] == tcp-syn'   The time is hours:minutes:seconds.`,
        ask: {
          accept() {
            return [String(this._gap), `${this._gap}s`, `${this._gap} seconds`, `${this._gap} sec`];
          },
          why: 'No person clicks exactly that often, fourteen times in a row. This is a program.',
          nope: 'Read the time on every line after the first, and turn minutes into seconds.',
        },
      },
      {
        do: 'Which **office machine** is infected?',
        hint: 'It is the sender in the output of your last command, without the port.',
        ask: {
          accept() {
            return this._sick;
          },
          why: 'In real life, you would now cut it off from the network.',
          nope: 'It is the 10.60.0.x address that contacts the unknown address.',
        },
      },
      {
        do: 'Now look at the DNS questions from that machine. Most are ordinary, but a group of them has long, strange beginnings. Which **domain** (the last two parts) do they all end in?',
        hint: `tshark -r office.pcap -Y 'dns.flags.response == 0 && ip.src == ADDRESS' -T fields -e dns.qry.name`,
        ask: {
          accept() {
            return [this._dom, `sync.${this._dom}`];
          },
          why: 'The strange beginnings are pieces of stolen data.',
          nope: 'Look at the long names and take the last two parts, like something.test',
        },
      },
      submitStep(
        'Put the pieces back together. They are written in **hex**, two characters per letter. Join the first part of every name, decode it, and submit the flag.',
        `tshark -r office.pcap -Y 'dns.flags.response == 0 && dns.qry.name contains "sync"' -T fields -e dns.qry.name | cut -d. -f1 | tr -d '\\n' | xxd -r -p`,
      ),
    ],
  },
];
