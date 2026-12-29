import { attacker, PageSite } from '../../engine/kit.js';
import { cidr } from '../../engine/net.js';
import { pick, rand } from '../../engine/util.js';
import { flagFor, mine, START, submitStep } from '../helpers.js';

const page = (title, text) => new PageSite({ '/': `<h1>${title}</h1>\n<p>${text}</p>\n` });
const web = (site) => ({ name: 'nginx', site });

export const NETBASICS = [
  {
    id: 'net-address',
    track: 'Networking Basics',
    level: 1,
    time: 10,
    title: 'Find your place on the network',
    brief: `A network is like a street, and every machine on it is a house.\n\n- The **IP address** is the house number, like \`10.20.5.17\`.\n- The **/24** behind it says how much of the number is the street name. With /24, the first three parts are the street and the last part is the house.\n- The **gateway** (also called the router) is the crossroads at the end of the street. Anything for another street goes there first.\n- The **MAC address** is burned into the network card. Machines on the same street use it to hand messages to each other directly.\n\nFind all four on your own machine.`,
    build(w) {
      const flag = (this._flag = flagFor('neighbours'));
      w.routed = true;
      const me = rand(20, 90),
        pr = rand(100, 200);
      this._ip = `10.20.5.${me}`;
      this._near = `10.20.5.${pr}`;
      this._far = `10.20.6.${pr}`;
      attacker(w, { ip: this._ip, gw: '10.20.5.1' });
      const gw = w.addHost({ name: 'gateway', ips: ['10.20.5.1', '10.20.6.1'], role: 'Router', forward: true });
      this._mac = gw.nics[0].mac;
      w.addHost({
        name: 'printer',
        ip: this._near,
        gw: '10.20.5.1',
        role: 'Printer',
        services: [web(page('Printer status', 'Toner 80%, paper OK.'))],
      });
      w.addHost({
        name: 'scanner',
        ip: this._far,
        gw: '10.20.6.1',
        role: 'Scanner',
        services: [web(page('Scanner on the next street', `You crossed the router to get here. ${flag}`))],
      });
      return START;
    },
    steps: [
      {
        do: 'Show the network cards of your machine. `lo` is the machine talking to itself; `eth0` is the real card. What is your **IP address** on eth0?',
        hint: 'ip addr   The address is after the word inet. Leave out the /24.',
        ask: {
          accept() {
            return [this._ip, `${this._ip}/24`];
          },
          why: 'The /24 means your street is 10.20.5, with house numbers 1 to 254.',
          nope: 'Look at the "inet" line under eth0, not under lo.',
        },
      },
      {
        do: 'Now find the crossroads. What is the address of your **default gateway**?',
        hint: 'ip route   It is the address after "default via".',
        ask: {
          accept: '10.20.5.1',
          why: 'Everything that is not on your own street is sent there.',
          nope: 'It is on the line that starts with "default via".',
        },
      },
      {
        do: 'Check that the gateway answers. **ping** sends a small "are you there?" and waits for the reply.',
        hint: 'ping -c 3 10.20.5.1',
        check: (p) => p.out(/64 bytes from 10\.20\.5\.1:/, /ping/),
      },
      {
        do: 'To talk to the gateway, your machine first had to ask the street "who has 10.20.5.1?" That question is called **ARP**, and your machine remembers the answer. What is the gateway\'s **MAC address**?',
        hint: 'ip neigh   It is the value after lladdr, six pairs separated by colons.',
        ask: {
          accept() {
            return this._mac;
          },
          why: 'IP addresses get a message across the world. MAC addresses get it across the street.',
          nope: 'Run ip neigh and copy the value after lladdr on the 10.20.5.1 line. If the list is empty, ping the gateway first.',
        },
      },
      {
        do() {
          return `There is a printer at \`${this._near}\` and a scanner at \`${this._far}\`. One of them is not on your street, so messages to it go **through the gateway**. Which address is it?`;
        },
        hint: 'Compare the first three numbers with your own address. To check: ip route get ADDRESS   If it says "via", it goes through the gateway.',
        ask: {
          accept() {
            return this._far;
          },
          why: 'Its first three numbers differ from yours, so it is on another street.',
          nope: 'Your street is 10.20.5. Which of the two is not on it?',
        },
      },
      submitStep(
        'Open the page of the scanner on the other street, and submit the flag it shows.',
        'curl http://ADDRESS/   with the scanner address from the last step',
      ),
    ],
  },
  {
    id: 'net-ports',
    track: 'Networking Basics',
    level: 1,
    time: 12,
    title: 'Knock on the right door',
    brief: `An IP address gets you to a machine. A **port** gets you to one program on it. If the address is a building, ports are its doors, numbered 1 to 65535.\n\nSome numbers are a habit everyone shares: **22** for SSH, **53** for DNS, **80** for web pages, **443** for encrypted web pages.\n\nWhen you knock, one of three things happens:\n\n- **open**: a program answers\n- **closed**: the machine says "nobody here"\n- **filtered**: silence, because a firewall threw your knock away\n\nThe machine to explore is \`srv.tayri.lab\`.`,
    build(w) {
      const flag = (this._flag = flagFor('open-door'));
      const odd = (this._odd = String(rand(20000, 49000))),
        f = pick([443, 8080, 3306]);
      this._filtered = String(f);
      attacker(w, {
        services: [
          { name: 'print', product: 'cupsd', version: '2.4.2', port: 631, bind: '127.0.0.1' },
          { name: 'sync', product: 'syncd', version: '1.8', port: 8384 },
        ],
      });
      const h = w.addHost({
        name: 'srv',
        ip: '10.10.10.50',
        dns: ['srv.tayri.lab'],
        role: 'Server',
        services: [
          { name: 'ssh' },
          web(page('Welcome', 'This is door number 80.')),
          { name: 'hidden-app', product: 'app', version: '2', port: f },
          {
            name: 'greeter',
            product: 'greeter',
            version: '1.0',
            port: +odd,
            banner: `Hello! Few people look behind door ${odd}.\n${flag}\n`,
          },
        ],
      });
      h.fw.on = true;
      h.fw.rules = [{ act: 'deny', port: String(f), from: 'any' }];
      return START;
    },
    steps: [
      {
        do: 'Start with your own doors. Your machine has two programs listening. One listens on `127.0.0.1`, which means **only this machine itself** can reach it. Which port is that?',
        hint: 'ss -tulpn   Look at the "Local Address:Port" column.',
        ask: {
          accept: '631',
          why: 'The other one listens on 0.0.0.0, which means "from anywhere".',
          nope: 'Find the line that starts with 127.0.0.1 and read the number after the colon.',
        },
      },
      {
        do: 'Knock on door 80 of the server, and then on door 81, where nobody lives. Compare the answers.',
        hint: 'nc -zv srv.tayri.lab 80   and then   nc -zv srv.tayri.lab 81',
        check: (p) => p.out(/80 \(http\) open/, /nc /) && p.out(/81 : Connection refused/, /nc /),
      },
      {
        do: '**nmap** knocks on many doors at once. Scan the server. Which port is **filtered**, so that a firewall is hiding it?',
        hint: 'nmap srv.tayri.lab   Read the STATE column.',
        ask: {
          accept() {
            return [this._filtered, `${this._filtered}/tcp`];
          },
          why: 'Closed ports answer "no". This one says nothing at all, which tells you a firewall is there.',
          nope: 'Look for the word "filtered" in the STATE column.',
        },
      },
      {
        do: 'By default nmap tries only the common ports. Scan **all** of them. Which unusual high port is open?',
        hint: 'nmap -p- srv.tayri.lab',
        ask: {
          accept() {
            return [this._odd, `${this._odd}/tcp`];
          },
          why: 'Moving a program to a strange port does not hide it. It takes one scan to find.',
          nope: 'Use -p- to scan every port, and look for an open one above 20000.',
        },
      },
      submitStep(
        'Connect to that port and see who answers. Many programs introduce themselves; this is called a **banner**. Submit the flag in it.',
        'nc srv.tayri.lab PORT',
      ),
    ],
  },
  {
    id: 'net-subnet',
    track: 'Networking Basics',
    level: 2,
    time: 18,
    title: 'Cut a network into subnets',
    brief: `An IP address has 32 bits. The number after the slash, the **prefix**, says how many of them name the network. The rest are left for machines.\n\nA /24 leaves 8 bits, which is 256 addresses. Two of those are special: the first is the **network address**, the name of the network itself, and the last is the **broadcast address**, which reaches everybody. That leaves 254 for machines.\n\nEvery step up in the prefix **halves** the network: a /25 has 128 addresses, a /26 has 64, a /27 has 32. Cutting one network into smaller ones is **subnetting**. It keeps groups of machines apart.\n\nThe office owns \`192.168.40.0/24\` and wants to split it into four equal parts. Use \`ipcalc\` to check your thinking, but try to work out each answer first.`,
    build(w) {
      const flag = (this._flag = flagFor('subnets'));
      w.routed = true;
      const n = rand(66, 188),
        k = cidr(`192.168.40.${n}/26`);
      this._host = `192.168.40.${n}`;
      this._net = k.net;
      this._bcast = k.bcast;
      const [need, pre] = pick([
        [25, 27],
        [28, 27],
        [50, 26],
        [100, 25],
        [12, 28],
      ]);
      this._need = need;
      this._pre = pre;
      attacker(w, { ip: '192.168.40.70', plen: 29 });
      w.addHost({
        name: 'wiki',
        ip: '192.168.40.100',
        plen: 26,
        dns: ['wiki.tayri.lab'],
        role: 'Office wiki',
        services: [web(page('Office wiki', `Same subnet, no router needed. ${flag}`))],
      });
      return START;
    },
    steps: [
      {
        do: 'Four equal parts means going from /24 to **/26**: two steps, each cutting in half. How many **machines** fit in one /26?',
        hint: 'A /26 has 64 addresses, and two are reserved. Check it: ipcalc 192.168.40.0/26   See Hosts/Net.',
        ask: {
          accept: '62',
          why: '64 addresses, minus the network address and the broadcast address.',
          nope: 'Take the number of addresses in a /26 and subtract the two special ones.',
        },
      },
      {
        do() {
          return `The four parts start at .0, .64, .128 and .192. A laptop has the address \`${this._host}/26\`. What is the **network address** of the part it is in?`;
        },
        hint: 'Find the largest starting number that is not above the last part of the address. Check it with ipcalc ADDRESS/26 and read the Network line.',
        ask: {
          accept() {
            return [this._net, `${this._net}/26`];
          },
          why: 'All addresses from there up to the next starting number share one subnet.',
          nope: 'It is one of 192.168.40.0, .64, .128 or .192.',
        },
      },
      {
        do: 'What is the **broadcast address** of that same part?',
        hint: 'It is the last address of the part, one below the start of the next one.',
        ask: {
          accept() {
            return this._bcast;
          },
          why: 'A message to that address reaches every machine in the subnet.',
          nope: 'Take the starting number of the next part and subtract one.',
        },
      },
      {
        do() {
          return `Now design one yourself. A room needs addresses for **${this._need} machines**, and you should waste as few as possible. What is the best **prefix**?`;
        },
        hint: 'Usable machines: /28 gives 14, /27 gives 30, /26 gives 62, /25 gives 126. Take the smallest one that is big enough.',
        ask: {
          accept() {
            return [`/${this._pre}`, String(this._pre)];
          },
          why: 'It is the smallest subnet that still fits them all.',
          nope: 'Find the smallest network whose usable count is not below the number of machines.',
        },
      },
      {
        do: 'Now a real fault. The wiki at `192.168.40.100` is in your part of the office, but you cannot reach it. Try it, then look at your own address and its prefix.',
        hint: 'ping -c 2 192.168.40.100   then   ip addr   Your prefix is /29. Run ipcalc 192.168.40.70/29 and see which addresses your machine thinks are nearby.',
        check: (p) => p.out(/unreachable|No route/i, /ping|curl/) && p.ran(/\bip( -\w+)* a|ifconfig/),
      },
      {
        do: 'With /29 your machine believes its street ends at .71, so .100 looks like somewhere else, and it knows no way there. Replace the address with the right prefix, **/26**.',
        hint: 'sudo ip addr del 192.168.40.70/29 dev eth0   then   sudo ip addr add 192.168.40.70/26 dev eth0',
        check: (p) => {
          const a = p.host('tayri').nics[0].addrs;
          return a.length === 1 && a[0].ip === '192.168.40.70' && a[0].plen === 26;
        },
      },
      submitStep('Open the wiki and submit the flag.', 'curl http://192.168.40.100/'),
    ],
  },
  {
    id: 'net-dns',
    track: 'Networking Basics',
    level: 2,
    time: 15,
    title: 'Follow a name to its address',
    brief: `People remember names, machines need numbers. **DNS** translates between them. It holds different kinds of records:\n\n- **A**: this name has this address\n- **CNAME**: this name is a nickname for another name\n- **MX**: mail for this domain goes to these servers, lowest number first\n- **PTR**: the reverse, from address back to name\n\n\`dig\` asks DNS directly.\n\nPrograms do something slightly different: they look in the file \`/etc/hosts\` on your own machine **first**, and ask DNS only if the name is not there. That small difference explains a lot of mysterious faults, and you are about to meet one. The domain is \`tayri.lab\`.`,
    build(w) {
      const flag = (this._flag = flagFor('resolved'));
      const edge = (this._edge = `edge${rand(2, 9)}.tayri.lab`);
      const [a, b] = Math.random() < 0.5 ? ['mail-north', 'mail-south'] : ['mail-south', 'mail-north'];
      this._mx = `${a}.tayri.lab`;
      const x = rand(70, 99);
      this._rev = `10.10.10.${x}`;
      this._revName = pick(['timeclock', 'camera-hall', 'doorlock', 'coffee']) + '.tayri.lab';
      attacker(w, {
        files: {
          '/etc/hosts': `127.0.0.1 localhost\n10.10.14.5 tayri\n# test entry from last year\n10.10.10.36 intranet.tayri.lab\n`,
        },
      });
      w.addHost({
        name: 'ns1',
        ip: '10.10.10.2',
        dns: ['ns1.tayri.lab'],
        role: 'DNS server',
        services: [{ name: 'dns', product: 'BIND', version: '9.18', port: 53 }],
      });
      w.addHost({
        name: 'www',
        ip: '10.10.10.20',
        dns: [edge],
        role: 'Web server',
        services: [web(page('Tayri', 'Public site.'))],
      });
      w.addHost({
        name: 'intranet-old',
        ip: '10.10.10.36',
        role: 'Retired server',
        services: [
          web(page('This server was retired', 'If you see this page, something is sending you to the old address.')),
        ],
      });
      w.addHost({
        name: 'intranet',
        ip: '10.10.10.35',
        dns: ['intranet.tayri.lab'],
        role: 'Intranet',
        services: [web(page('Intranet', `Welcome back. ${flag}`))],
      });
      w.zone = {
        'tayri.lab': [
          ['NS', 'ns1.tayri.lab'],
          ['MX', `20 ${b}.tayri.lab`],
          ['MX', `10 ${a}.tayri.lab`],
          ['TXT', 'v=spf1 mx -all'],
        ],
        'www.tayri.lab': [['CNAME', edge]],
        [edge]: [['A', '10.10.10.20']],
        'intranet.tayri.lab': [['A', '10.10.10.35']],
        [this._revName]: [['A', this._rev]],
      };
      return START;
    },
    steps: [
      {
        do: 'Look up `www.tayri.lab`. It turns out to be a nickname. What is the **real name** behind it?',
        hint: 'dig www.tayri.lab   Read the name on the CNAME line.',
        ask: {
          accept() {
            return [this._edge, this._edge + '.'];
          },
          why: 'With a nickname, the owner can move the site to another machine without telling anybody.',
          nope: 'It is the name to the right of CNAME.',
        },
      },
      {
        do: 'Two servers take mail for `tayri.lab`. Which one is **tried first**?',
        hint: 'dig tayri.lab MX   The lowest number goes first.',
        ask: {
          accept() {
            return this._mx;
          },
          why: 'The other one is the spare, for when the first does not answer.',
          nope: 'Compare the numbers before the names. The lowest wins.',
        },
      },
      {
        do() {
          return `Now backwards. In a log you find the address \`${this._rev}\`. What is its **name**?`;
        },
        hint: 'dig -x ADDRESS',
        ask: {
          accept() {
            return [this._revName, this._revName + '.'];
          },
          why: 'Reverse lookups turn a column of numbers in a log into something you can recognise.',
          nope: 'Use dig -x with the address and read the PTR line.',
        },
      },
      {
        do: 'Now the fault. Open `http://intranet.tayri.lab/`. You land on a retired server.',
        hint: 'curl http://intranet.tayri.lab/',
        check: (p) => p.out(/retired/, /intranet/),
      },
      {
        do: 'Ask twice: `dig` asks DNS, and `getent hosts` looks it up the way programs do. The answers differ. What is the **correct** address, the one from DNS?',
        hint: 'dig +short intranet.tayri.lab   and   getent hosts intranet.tayri.lab',
        ask: {
          accept: '10.10.10.35',
          why: 'DNS is right. The wrong answer comes from your own machine.',
          nope: 'Take the answer dig gives.',
        },
      },
      {
        do: 'Your `/etc/hosts` file has an old entry, and it beats DNS. Remove that line.',
        hint: `cat /etc/hosts   then   sudo sed -i '/intranet/d' /etc/hosts`,
        check: (p) => !/^[^#\n]*intranet/m.test(p.file('tayri', '/etc/hosts')),
      },
      submitStep('Open the intranet again and submit the flag.', 'curl http://intranet.tayri.lab/'),
    ],
  },
  {
    id: 'net-route',
    track: 'Networking Basics',
    level: 3,
    time: 16,
    title: 'Follow a packet through the routers',
    brief: `Your message rarely goes straight to its goal. It is passed from **router** to router, and each one decides only about the next hop. It looks in its **routing table**, a list like "for 10.2.0.0/24, hand it to 10.12.0.2".\n\nIf no line fits, the router gives up and drops the packet. That is one of the most common network faults there is.\n\n\`traceroute\` shows each hop on the way, so you can see exactly where a journey ends.\n\nYou can reach the web server \`www\` (10.2.0.10) but not the archive \`vault\` (10.3.0.10). You are allowed to log in to the first router: \`ssh netadmin@r1\`.`,
    build(w) {
      const flag = (this._flag = flagFor('routed'));
      w.routed = true;
      attacker(w, { ip: '10.1.0.10', gw: '10.1.0.1' });
      const admin = {
        users: { netadmin: { keys: ['KEY-learner'], groups: ['sudo', 'adm'] } },
        sudoers: ['netadmin ALL=(ALL) NOPASSWD: ALL'],
        services: [{ name: 'ssh' }],
        forward: true,
        role: 'Router',
      };
      w.addHost({ name: 'r1', ips: ['10.1.0.1', '10.12.0.1'], rt: { '10.2.0.0/24': '10.12.0.2' }, ...admin });
      w.addHost({
        name: 'r2',
        ips: ['10.12.0.2', '10.2.0.1', '10.3.0.1'],
        rt: { '10.1.0.0/24': '10.12.0.1' },
        forward: true,
        role: 'Router',
      });
      w.addHost({
        name: 'www',
        ip: '10.2.0.10',
        gw: '10.2.0.1',
        role: 'Web server',
        services: [web(page('Tayri', 'Public site.'))],
      });
      w.addHost({
        name: 'vault',
        ip: '10.3.0.10',
        gw: '10.3.0.1',
        role: 'Archive data',
        services: [web(page('Archive', `You repaired the road. ${flag}`))],
      });
      return START;
    },
    steps: [
      {
        do: 'Trace the way to the web server that works. The last hop is the server itself. How many **routers** are in between?',
        hint: 'traceroute www   Count the lines, and leave out the last one.',
        ask: {
          accept: ['2', 'two'],
          why: 'First r1, then r2, then the server.',
          nope: 'Count the numbered lines before the server itself.',
        },
      },
      {
        do: 'Now trace the way to `vault`. At which router does the journey **end**?',
        hint: 'traceroute vault   A !N means "I know no route to that network". Answer with the name of the router on that line.',
        ask: {
          accept: ['r1', '10.1.0.1'],
          why: 'r1 answers !N: it has no line for that network.',
          nope: 'Look at the name on the line with !N.',
        },
      },
      {
        do: 'Log in to that router and read its routing table. There is a line for 10.2.0.0/24, but none for 10.3.0.0/24.',
        hint: 'ssh netadmin@r1   then   ip route',
        check: (p) => p.onHost('r1', /\bip( -\w+)* r|\broute\b/) || p.out(/^10\.2\.0\.0\/24 via/m, /r1/),
      },
      {
        do: 'Both networks hang on the second router. Add the missing route, with the same next hop as the line for 10.2.0.0/24.',
        hint: 'sudo ip route add 10.3.0.0/24 via 10.12.0.2',
        check: (p) => p.w.walk(p.host('r1'), '10.3.0.10', null).ok,
      },
      {
        do: 'Go back to your own machine and trace the way to `vault` again.',
        hint: 'exit   then   traceroute vault',
        check: (p) => p.out(/vault \(10\.3\.0\.10\)\s+\d/, /traceroute|tracepath/),
      },
      submitStep('Open the archive page and submit the flag.', 'curl http://10.3.0.10/'),
    ],
  },
  {
    id: 'net-trouble',
    track: 'Networking Basics',
    level: 3,
    time: 18,
    title: 'Bring a dead connection back to life',
    brief: `"The internet does not work" can mean ten different things. The trick is to test from the bottom up and never skip a layer:\n\n- Is the network card switched **on**?\n- Can I reach my **gateway**?\n- Can I reach an **address** far away?\n- Can I turn a **name** into an address?\n\nThe first test that fails tells you where the fault is. This machine has **three** faults, one above the other, so fixing one reveals the next.\n\nThe right settings are written in \`network-card.txt\` in your home folder. The goal is to open \`http://news.tayri.lab/\`.`,
    build(w) {
      const flag = (this._flag = flagFor('online'));
      w.routed = true;
      w.strictDns = true;
      const ns = (this._ns = `10.50.0.${rand(50, 59)}`);
      attacker(w, {
        ip: '10.50.0.20',
        nicDown: [0],
        ns: '10.50.0.99',
        files: {
          '/home/learner/network-card.txt': mine(
            `Network settings for this desk\n\naddress   10.50.0.20/24\ngateway   10.50.0.1\ndns       ${ns}\n\nTo test beyond the gateway, ping 198.51.100.10\n`,
          ),
        },
      });
      w.addHost({ name: 'gateway', ips: ['10.50.0.1', '198.51.100.1'], role: 'Router', forward: true });
      w.addHost({
        name: 'ns1',
        ip: ns,
        gw: '10.50.0.1',
        role: 'DNS server',
        services: [{ name: 'dns', product: 'BIND', version: '9.18', port: 53 }],
      });
      w.addHost({
        name: 'news',
        ip: '198.51.100.10',
        gw: '198.51.100.1',
        dns: ['news.tayri.lab'],
        role: 'Web server',
        services: [web(page('Tayri News', `You are back online. ${flag}`))],
      });
      return START;
    },
    steps: [
      {
        do: 'Read the settings card, then start at the bottom. What **state** is the network card eth0 in?',
        hint: 'cat network-card.txt   then   ip link   Read the word after "state" on the eth0 line.',
        ask: {
          accept: ['down', 'state down'],
          why: 'A card that is down is like a cable that is pulled out. Nothing above it can work.',
          nope: 'Look at the eth0 line in ip link and find the word after "state".',
        },
      },
      {
        do: 'Switch the card on, and check that the gateway answers.',
        hint: 'sudo ip link set eth0 up   then   ping -c 2 10.50.0.1',
        check: (p) => p.out(/64 bytes from 10\.50\.0\.1:/, /ping/),
      },
      {
        do: 'Next layer: an address far away. Ping `198.51.100.10`, which fails, and then read your routing table.',
        hint: 'ping -c 2 198.51.100.10   then   ip route   There is no line that starts with "default".',
        check: (p) =>
          p.out(/Network is unreachable/, /ping.*198\.51\.100\.10|curl/) &&
          p.ran(/\bip( -\w+)* r|\broute\b|netstat -\w*r/),
      },
      {
        do: 'Your machine knows its own street but not the way out. Add the **default route** through the gateway.',
        hint: 'sudo ip route add default via 10.50.0.1   then   ping -c 2 198.51.100.10',
        check: (p) => p.out(/64 bytes from 198\.51\.100\.10/, /ping/),
      },
      {
        do: 'Addresses work now, but names do not: try `ping -c 1 news.tayri.lab`. Your machine asks the wrong DNS server. Correct `/etc/resolv.conf`.',
        hint: 'cat /etc/resolv.conf   then   echo "nameserver ADDRESS" | sudo tee /etc/resolv.conf   with the DNS address from the card',
        check: (p) =>
          p.w.resolve('news.tayri.lab', p.host('tayri')) === '198.51.100.10' &&
          p.w.nameservers(p.host('tayri')).includes(p._mission._ns),
      },
      submitStep('All layers work. Open the news page and submit the flag.', 'curl http://news.tayri.lab/'),
    ],
  },
];
