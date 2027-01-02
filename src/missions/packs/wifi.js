import { attacker, detectors, opsSudo, opsUser, PageSite, soc, strong, WORDS } from '../../engine/kit.js';
import {
  addAir,
  addCard,
  addStation,
  apHost,
  CONF,
  DENY,
  deauth,
  fits,
  FLEET,
  fleetHost,
  newMac,
  settle,
  unpack,
  WIFI_BIN,
} from '../../engine/wifi.js';
import { hms, pick, rand } from '../../engine/util.js';
import { flagFor, START, submitStep } from '../helpers.js';

const SOC = { entry: { host: 'soc', user: 'analyst' } },
  HOME = '/home/learner',
  DESK = '/home/analyst',
  OFFICE = 'Tayri-Office',
  check = 'labcheck   then   submit FLAG{...}';
const own = (c) => ({ c, owner: 'analyst', group: 'analyst' });
const shuffle = (a) =>
  a
    .map((v) => [Math.random(), v])
    .sort((p, q) => p[0] - q[0])
    .map((p) => p[1]);
/* your machine with a wireless card, and the paper that says what you may touch */
const hunter = (w, scope) => {
  const h = attacker(w, {
    bin: WIFI_BIN,
    files: { [`${HOME}/scope.txt`]: { c: scope, owner: 'learner' } },
  });
  addCard(h);
  return h;
};
/* machines behind a network appear on the map once you are on it */
const behind = (w, ssid, hosts) => {
  w.unseen = new Set(hosts);
  w.on((e) => {
    if (e.type !== 'wifi' || !e.on || e.ssid !== ssid || !w.unseen.size) return;
    w.unseen.clear();
    w.emit('hosts');
  });
};
const onNet = (p, ssid) => p.w.hosts.tayri.wlan.ssid === ssid;
const listening = (p) => p.w.hosts.tayri.wlan.mode === 'monitor';
const web = (text) => ({ name: 'nginx', site: new PageSite({ '/': text, '*': text }) });
const neighbours = () => [
  { ssid: 'HarborView', bssid: newMac(), ch: pick([1, 11]), sig: -74, psk: strong() },
  { ssid: 'Cafe-Lumen', bssid: newMac(), ch: 6, sig: -68, sec: 'OPN', cipher: '', auth: '' },
  { ssid: 'Nordlicht-24', bssid: newMac(), ch: 11, sig: -81, sec: 'WPA3', auth: 'SAE', pmf: 2, psk: strong() },
];
const conf = (o) =>
  Object.entries(o)
    .map(([k, v]) => `${k}=${v}\n`)
    .join('');
const goodPass = (v, not = []) => !!v && v.length >= 16 && !WORDS.includes(v.toLowerCase()) && !not.includes(v);
const PEOPLE = ['ada', 'bo', 'dana', 'ines', 'marek', 'oleg', 'priya', 'sam', 'tove', 'yusuf'];

export const WIFI = [
  {
    id: 'wifi-survey',
    track: 'Wireless',
    level: 1,
    time: 13,
    title: 'Look at the networks around you',
    brief: `A cable ends somewhere. Radio does not: it goes through walls and out to the street, and everybody nearby can hear it.\n\nTayri wants to know what its offices send out. Each **access point** announces its network several times a second, with the name (**SSID**), its own address (**BSSID**), the channel and the kind of encryption. Listening to that is harmless. Joining a network that is not yours is not, so the first thing you read is the permission: \`~/scope.txt\`.\n\nThe **Airwaves** window on workspace 2 (**Alt+2**) draws what your card has heard. Everything here is simulated, and the commands never touch the Wi-Fi of your real computer.`,
    build(w) {
      const flag = (this._flag = flagFor('everybody-can-hear')),
        n = (this._count = rand(2, 4)),
        secret = (this._hidden = `Tayri-${pick(['Vault', 'Boardroom', 'Payroll', 'Archive'])}`);
      this._wep = `Tayri-${pick(['Scanner', 'Printer', 'Warehouse'])}`;
      hunter(
        w,
        `PERMISSION\n\nRhea Sand, Tayri, allows you to test every network whose name begins with Tayri-,\nand every hidden network that turns out to be ours.\n\nAll others belong to the neighbors. You may see them in a list. Do not join them.\n`,
      );
      const psk = strong();
      addAir(w, {
        aps: shuffle([
          ...Array.from({ length: n }, (_, i) => ({
            ssid: OFFICE,
            bssid: newMac('a4:2b:b0'),
            ch: [1, 6, 11, 1][i],
            sig: [-44, -58, -66, -71][i],
            psk,
          })),
          { ssid: 'Tayri-Guest', bssid: newMac('a4:2b:b0'), ch: 6, sig: -52, psk: strong() },
          {
            ssid: this._wep,
            bssid: newMac('70:4f:57'),
            ch: 6,
            sig: -63,
            sec: 'WEP',
            cipher: 'WEP',
            auth: '',
            psk: strong(),
          },
          { ssid: secret, hidden: true, bssid: newMac('a4:2b:b0'), ch: 11, sig: -55, psk: strong() },
          {
            ssid: 'Tayri-Setup',
            bssid: newMac('9c:b6:d0'),
            ch: 1,
            sig: -49,
            sec: 'OPN',
            cipher: '',
            auth: '',
            net: '192.168.88',
          },
          ...neighbours(),
        ]),
      });
      const k = (ssid) => w.air.aps.find((a) => a.ssid === ssid).psk;
      addStation(w, { ssid: secret, psk: k(secret), sig: -57, probes: [secret] });
      addStation(w, { ssid: OFFICE, psk, sig: -49, probes: [OFFICE] });
      addStation(w, { ssid: OFFICE, psk, sig: -62, probes: [OFFICE, 'Airport-Free'] });
      addStation(w, { ssid: 'HarborView', psk: k('HarborView'), sig: -78, probes: ['HarborView'] });
      addStation(w, { ssid: 'Hotel-Meridian', sig: -70, probes: ['Hotel-Meridian'] });
      w.addHost({
        name: 'new-ap',
        ip: '192.168.88.1',
        role: 'Access point, never set up',
        services: [
          web(
            `<h1>Welcome to your new access point</h1>\n<p>It is not set up yet. Choose a name and a password to begin.</p>\n<p>Cable: connected to the office network</p>\n<!-- asset tag ${flag} -->\n`,
          ),
        ],
      });
      behind(w, 'Tayri-Setup', ['new-ap']);
      return START;
    },
    steps: [
      {
        do: 'List the networks. The same name can appear more than once, because a big office has several access points. By how many **access points** is `Tayri-Office` sent out?',
        hint: 'cat scope.txt   then   nmcli dev wifi list   Count the lines with that name. Each has its own BSSID.',
        ask: {
          accept() {
            return [String(this._count), ['', '', 'two', 'three', 'four'][this._count]];
          },
          why: 'The name is only a label that anybody can copy. The BSSID belongs to one access point.',
          nope: 'Count only the lines that say exactly Tayri-Office.',
        },
      },
      {
        do: 'Look at the **SECURITY** column. One of our networks still uses **WEP**, which was broken more than twenty years ago. What is it called?',
        hint: 'nmcli dev wifi list   Two dashes mean no encryption at all. WEP is the oldest kind there is.',
        ask: {
          accept() {
            return this._wep;
          },
          why: 'A WEP password can be worked out in minutes, however long it is. Usually one old device is the reason that it is still on.',
          nope: 'Find the line that ends in WEP.',
        },
      },
      {
        do: 'One network shows two dashes instead of a name. It is hidden. To hear more than the lists show, switch your card to **monitor mode**, where it takes in every frame in the air.',
        hint: 'sudo airmon-ng start wlan0   The card is called wlan0mon from then on.',
        check: listening,
      },
      {
        do: 'Listen. The access point keeps its name to itself, but the devices on it do not. What is the hidden network called?',
        hint: 'sudo airodump-ng wlan0mon   Find the BSSID of the hidden network in the lower table. The column Probes shows the names a device asks for.',
        ask: {
          accept() {
            return this._hidden;
          },
          why: 'Hiding a name protects nothing. It even makes your devices call it out wherever they go.',
          nope: 'Compare the lower table. Which device is connected to the BSSID without a name, and what does it ask for?',
        },
      },
      {
        do: 'There is an open network too: `Tayri-Setup`. It is ours, so you may join. End monitor mode first, because a card that listens to everything cannot connect.',
        hint: 'sudo airmon-ng stop wlan0mon   then   nmcli dev wifi connect Tayri-Setup',
        check: (p) => onNet(p, 'Tayri-Setup'),
      },
      submitStep(
        'You are in without a password. Find out which address you got, open the page of the access point (its address ends in `.1`), and submit the flag from it.',
        'ip addr   then   curl http://192.168.88.1/',
      ),
    ],
  },
  {
    id: 'wifi-handshake',
    track: 'Wireless',
    level: 3,
    time: 16,
    title: 'Crack a weak Wi-Fi password',
    brief: `With WPA2 the password never goes through the air. When a device connects, both sides only prove that they know it, in four short messages: the **Wi-Fi handshake**.\n\nWhoever records those four messages can take them home and try one password after the other, as fast as their computer allows. The access point never notices, so no lockout helps. Only the password itself does.\n\nDevices connect once and then stay. An attacker who does not want to wait sends a forged "you are disconnected", and the device comes back by itself a second later. In between, it sends those four messages again.\n\nThe design studio of Tayri chose its own Wi-Fi password and wants to know whether it is any good. You may test \`Tayri-Studio\` and nothing else.`,
    build(w) {
      const flag = (this._flag = flagFor('four-messages')),
        psk = (this._pass = pick(WORDS.filter((v) => /[a-z]{5,}\d{4}$/.test(v)))),
        bssid = (this._bssid = newMac('3c:5a:b4'));
      this._ch = pick([1, 6, 11]);
      hunter(
        w,
        'PERMISSION\n\nYou may test Tayri-Studio, and push its devices off for a moment.\nEverything else in the air is off limits.\n',
      );
      addAir(w, {
        aps: shuffle([
          { ssid: 'Tayri-Studio', bssid, ch: this._ch, sig: -47, psk, net: '192.168.50' },
          { ssid: OFFICE, bssid: newMac('a4:2b:b0'), ch: 6, sig: -59, psk: strong(), pmf: 2, sec: 'WPA3', auth: 'SAE' },
          ...neighbours(),
        ]),
      });
      const people = [-41, -52, -66].slice(0, rand(2, 3));
      people.forEach((sig) => addStation(w, { ssid: 'Tayri-Studio', psk, sig, probes: ['Tayri-Studio'] }));
      addStation(w, { ssid: 'Cafe-Lumen', sig: -70, probes: ['Cafe-Lumen'] });
      w.addHost({
        name: 'studio-ap',
        ip: '192.168.50.1',
        role: 'Access point',
        services: [web('<h1>Studio access point</h1>\n<p>Please sign in.</p>\n')],
      });
      const at = (this._nas = rand(20, 90));
      w.addHost({
        name: 'studio-nas',
        ip: `192.168.50.${at}`,
        role: 'File storage',
        services: [
          {
            ...web(
              `<h1>Studio files</h1>\n<ul>\n<li>logo-final.svg</li>\n<li>logo-final-2.svg</li>\n<li>logo-really-final.svg</li>\n</ul>\n<p>Backup label: ${flag}</p>\n`,
            ),
            port: 8080,
          },
        ],
      });
      behind(w, 'Tayri-Studio', ['studio-ap', 'studio-nas']);
      /* patience works as well: now and then somebody comes back from lunch */
      w.every(75000, () => void deauth(w, bssid, w.air.sta[0].mac));
      return START;
    },
    steps: [
      {
        do: 'Put your card in monitor mode and listen. On which **channel** is `Tayri-Studio`?',
        hint: 'sudo airmon-ng start wlan0   then   sudo airodump-ng wlan0mon   The column CH shows the channel.',
        ask: {
          accept() {
            return [String(this._ch), `channel ${this._ch}`];
          },
          why: 'A card hears one channel at a time. To miss nothing, you stay on this one.',
          nope: 'It is the number in the column CH, in the line that ends in Tayri-Studio.',
        },
      },
      {
        do: 'Now record only this network. Your recording waits for a device to connect, so leave it running and open a second terminal (**Alt+Enter**). There, send a few forged disconnects to the access point.',
        hint: 'sudo airodump-ng -c CHANNEL --bssid ADDRESS -w studio wlan0mon   Then, in the second terminal:   sudo aireplay-ng --deauth 5 -a ADDRESS wlan0mon   ADDRESS is the BSSID of Tayri-Studio.',
        check: (p) => {
          const h = p.w.hosts.tayri;
          return h.fs
            .walk('/')
            .some((f) => f.endsWith('.cap') && Object.values(unpack(h.fs.read(f)) || {}).some((r) => r.hs));
        },
      },
      {
        do: 'You have the Wi-Fi handshake, and the studio has noticed nothing but a short hiccup. Try the passwords from the word list against it. What is the **password**?',
        hint: 'aircrack-ng -w /usr/share/wordlists/common.txt studio-01.cap',
        ask: {
          accept() {
            return this._pass;
          },
          why: 'A word and a year. A list of common passwords finds it in seconds. Four random words would hold for centuries.',
          nope: 'It stands between the square brackets after KEY FOUND!',
        },
      },
      {
        do: 'Check that it works. End monitor mode and join the network.',
        hint: 'sudo airmon-ng stop wlan0mon   then   nmcli dev wifi connect Tayri-Studio password PASSWORD',
        check: (p) => onNet(p, 'Tayri-Studio'),
      },
      submitStep(
        'From here the studio is an open book. Find the machine where it keeps its files, and submit the flag from its page.',
        'nmap 192.168.50.0/24   then   curl http://ADDRESS:8080/',
      ),
    ],
  },
  {
    id: 'wifi-wps',
    track: 'Wireless',
    level: 3,
    time: 16,
    title: 'Get past a strong password',
    brief: `The annex has an excellent Wi-Fi password. It is long, it is random, and it is on no list.\n\nThe access point also has **WPS**, a feature from 2006 for people who do not like to type. Instead of the password, a device can show an eight digit **PIN**, and the access point answers with the password. Whoever guesses the PIN needs nothing else.\n\nThis time you work on both sides: first show that it is a problem, then repair it. The owner has put the login for the access point in \`~/handover.txt\`. You may test \`Tayri-Annex\` and \`Tayri-Depot\`.`,
    build(w) {
      const flag = (this._flag = flagFor('side-door'));
      const psk = (this._pass = strong()),
        admin = `${pick(['maple', 'copper', 'velvet'])}-${rand(1000, 9999)}`;
      const h = hunter(
        w,
        'PERMISSION\n\nYou may test Tayri-Annex and Tayri-Depot, and change the settings of ap-annex.\n',
      );
      h.fs.put(
        `${HOME}/handover.txt`,
        `Access point of the annex\n\nname       ap-annex, 192.168.60.1 (only from its own Wi-Fi)\nlogin      ssh admin@192.168.60.1\npassword   ${admin}\nsettings   ${CONF}/annex.conf\n\nThe laptops get a new Wi-Fi password from us. Just tell us that you changed it.\n`,
        { owner: 'learner', group: 'learner' },
      );
      const N = neighbours();
      addAir(w, {
        aps: [
          ...N.map((a, i) => ({ ...a, wps: i === 0 })),
          { ssid: 'Tayri-Depot', bssid: newMac('70:4f:57'), ch: 6, sig: -64, psk: strong(), wps: true, locked: true },
          { ssid: OFFICE, bssid: newMac('a4:2b:b0'), ch: 1, sig: -70, psk: strong() },
        ],
      });
      this._bssid = newMac('9c:b6:d0');
      apHost(w, {
        name: 'ap-annex',
        ip: '192.168.60.1',
        users: { admin: { pass: admin, groups: ['adm'] } },
        sudoers: ['admin ALL=(ALL) NOPASSWD: ALL'],
        nets: {
          annex: {
            bssid: this._bssid,
            sig: -48,
            net: '192.168.60',
            conf: conf({
              interface: 'wlan0',
              ssid: 'Tayri-Annex',
              channel: 11,
              wpa: 2,
              wpa_key_mgmt: 'WPA-PSK',
              rsn_pairwise: 'CCMP',
              wpa_passphrase: psk,
              ieee80211w: 1,
              wps_state: 2,
              config_methods: 'push_button keypad',
            }),
          },
        },
      });
      addStation(w, { ssid: 'Tayri-Annex', psk, sig: -50, probes: ['Tayri-Annex'] });
      behind(w, 'Tayri-Annex', ['ap-annex']);
      void flag;
      return START;
    },
    audit(w) {
      const a = w.air.aps.find((q) => q.host === 'ap-annex');
      return [
        [a.on && a.ssid === 'Tayri-Annex', 'the network of the annex is on the air'],
        [!a.wps, 'WPS is switched off'],
        [a.psk !== this._pass, 'the password you found opens nothing any more'],
        [/WPA[23]/.test(a.sec) && goodPass(a.psk), 'the new password has 16 characters or more'],
      ];
    },
    steps: [
      {
        do: 'Find the access points that offer WPS. The column **Lck** says whether one stops answering after a few wrong PINs. Which of **our** two networks is not locked?',
        hint: 'sudo airmon-ng start wlan0   then   sudo wash -i wlan0mon   The neighbors are on the list as well. They are not yours to test.',
        ask: {
          accept() {
            return ['Tayri-Annex', this._bssid, 'annex'];
          },
          why: 'The depot locks itself after a few wrong tries. That helps, but off is better.',
          nope: 'It has to be one of ours, and Lck has to say No.',
        },
      },
      {
        do: 'Eight digits sound like 100 million tries. But the last digit only checks the others, and the access point confirms the first **four** digits separately from the **three** after them. So how many tries are needed at most?',
        hint: 'Four digits have 10000 possibilities and three digits have 1000. You guess one half and then the other, so add them. Type   answer NUMBER',
        ask: {
          accept: ['11000', '11,000', '11.000', '11 000'],
          why: 'At one try per second that is about three hours. The lab is faster.',
          nope: 'You do not multiply, because you learn the first half before you start on the second.',
        },
      },
      {
        do: 'Let **reaver** go through the PINs of that access point. Which **password** does it hand over?',
        hint: 'sudo reaver -i wlan0mon -b ADDRESS   ADDRESS is the BSSID from the list. The password is in the line WPA PSK.',
        ask: {
          accept() {
            return this._pass;
          },
          why: 'The password was never guessed. The access point simply told you. A chain is as strong as its weakest way in.',
          nope: 'Take the text between the quotes after WPA PSK, with its dashes.',
        },
      },
      {
        do: 'Now change sides. Join the network with that password and log in to the access point, with the login from the handover note.',
        hint: 'sudo airmon-ng stop wlan0mon   then   nmcli dev wifi connect Tayri-Annex password PASSWORD   then   cat handover.txt   then   ssh admin@192.168.60.1',
        check: (p) => p.onHost('ap-annex', /./) || p.w.hosts['ap-annex'].sessions.length > 0,
      },
      {
        do: `Switch WPS off in \`${CONF}/annex.conf\`. The old password is known now, so choose a new one with at least 16 characters. The access point reads its settings when **hostapd** restarts.`,
        hint: `sudo sed -i 's/wps_state=2/wps_state=0/' ${CONF}/annex.conf   then   sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=NEW-PASSWORD/' ${CONF}/annex.conf   then   sudo systemctl restart hostapd   Put your own new password in the second command.`,
        check: (p) => p._mission.audit(p.w).every((r) => r[0]),
      },
      submitStep('Check your work and submit the flag.', check),
    ],
  },
  {
    id: 'wifi-twin',
    track: 'Wireless',
    level: 3,
    time: 15,
    title: 'Find the false access point',
    brief: `Somebody at Tayri clicked "connect" this morning, and the Wi-Fi asked for the company password on a web page. Ours never does that.\n\nA network name is not protected, so anybody can set up an access point that calls itself \`Tayri-Office\` too. Devices choose the strongest signal with a name they know. This is called an **evil twin**.\n\nIt can copy the name, but it does not know our password, so it cannot copy the encryption. And it has to stand somewhere.\n\nThree sensors listen in three rooms. What they heard is in \`~/sensors\`, one file per room. Our own access points are in \`~/access-points.csv\`, and \`~/joins.log\` shows which device went where. The laptops get their Wi-Fi settings from **fleet01** (\`ssh ops@fleet01\`), where the company accounts are kept as well.`,
    build(w) {
      const flag = (this._flag = flagFor('same-name-wrong-voice')),
        rooms = ['reception', 'workshop', 'canteen'],
        room = (this._room = pick(rooms)),
        who = (this._who = pick(PEOPLE)),
        psk = strong();
      void flag;
      const real = rooms.map((r, i) => ({ r, bssid: newMac('a4:2b:b0'), ch: [1, 6, 11][i] })),
        twin = (this._twin = newMac(pick(['a4:2b:b0', '70:4f:57']))),
        moved = (rooms.indexOf(room) + 1) % 3, // one of ours changed its channel, which is no crime
        strange = newMac('3c:5a:b4');
      soc(w);
      const away = (a, b) => (a === b ? -rand(36, 44) : -rand(61, 78));
      addAir(w, {
        aps: [
          ...real.map((a) => ({ ssid: OFFICE, bssid: a.bssid, ch: a.ch, sig: -62, psk, pmf: 1 })),
          { ssid: OFFICE, bssid: twin, ch: real[rooms.indexOf(room)].ch, sig: -38, sec: 'OPN', cipher: '', auth: '' },
        ],
      });
      const now = Date.now(),
        staff = [who, ...shuffle(PEOPLE.filter((n) => n !== who)).slice(0, 5)];
      const macs = Object.fromEntries(staff.map((n) => [n, newMac('02:5a:11')]));
      /* the others sit in rooms where a real access point is louder */
      staff.forEach((n) =>
        addStation(w, {
          name: `lap-${n}`,
          mac: macs[n],
          ssid: OFFICE,
          psk,
          managed: true,
          near: n === who ? twin : pick(real).bssid,
        }),
      );
      fleetHost(w, {
        name: 'fleet01',
        ip: '10.10.10.40',
        ssid: OFFICE,
        pass: psk,
        users: {
          ...opsUser,
          ...Object.fromEntries(staff.map((n) => [n, { pass: strong(), shell: '/usr/sbin/nologin' }])),
        },
        sudoers: opsSudo,
      });
      this._old = w.hosts.fleet01.users[who].pass;
      const S = w.hosts.soc.fs;
      S.mkdirp(`${DESK}/sensors`, { owner: 'analyst', group: 'analyst' });
      for (const r of rooms) {
        const L = [
          ...real.map((a) => [a.bssid, a.r === rooms[moved] ? 13 : a.ch, 'WPA2', OFFICE, away(r, a.r)]),
          [twin, real[rooms.indexOf(room)].ch, 'open', OFFICE, r === room ? -rand(28, 34) : -rand(59, 74)],
          [strange, 11, 'WPA2', 'HarborView', -rand(70, 84)],
        ];
        S.put(
          `${DESK}/sensors/${r}.csv`,
          'bssid,channel,security,name,signal\n' +
            shuffle(L)
              .map((l) => l.join(',') + '\n')
              .join(''),
          { owner: 'analyst', group: 'analyst' },
        );
      }
      S.put(
        `${DESK}/access-points.csv`,
        'name,room,bssid,channel,security\n' +
          real.map((a, i) => `ap0${i + 1},${a.r},${a.bssid},${a.ch},WPA2\n`).join(''),
        { owner: 'analyst', group: 'analyst' },
      );
      const t0 = now - 70 * 60000,
        line = (n, t, b) => `${hms(t)}  lap-${n.padEnd(6)}  joined ${OFFICE}  via ${b}\n`;
      S.put(
        `${DESK}/joins.log`,
        staff
          .map((n, i) => [t0 + i * 190000, n, n === who ? twin : pick(real).bssid])
          .concat([[t0 - 1500000, who, pick(real).bssid]])
          .sort((a, b) => a[0] - b[0])
          .map(([t, n, b]) => line(n, t, b))
          .join(''),
        { owner: 'analyst', group: 'analyst' },
      );
      return SOC;
    },
    audit(w) {
      const u = w.hosts.fleet01.users[this._who],
        L = w.air.sta;
      return [
        [L.every((s) => s.bssid !== this._twin && s.safe), 'company laptops refuse the false access point'],
        [L.every((s) => s.bssid), 'every laptop is on the real Wi-Fi'],
        [!!u && (u.locked || u.pass !== this._old), 'the password that was typed in there is worthless'],
      ];
    },
    steps: [
      {
        do: 'Compare what the sensors heard with the list of our own access points. Which **BSSID** calls itself `Tayri-Office` and is not ours?',
        hint: 'cat access-points.csv   then   grep Tayri-Office sensors/*.csv   Compare the addresses, not the channels. A channel may change by itself.',
        ask: {
          accept() {
            return this._twin;
          },
          why: 'The list of your own access points is what makes this easy. Without one you would be guessing.',
          nope: 'Three of the addresses are in access-points.csv. You want the fourth.',
        },
      },
      {
        do: 'The twin could copy the name, but not everything. What does it say under **security**?',
        hint: 'grep BSSID sensors/*.csv   with the address you just found. It is the third column.',
        ask: {
          accept: ['open', 'opn', 'none', 'no encryption'],
          why: 'It does not know our password, so it lets everybody in without one. That difference is what will stop it.',
          nope: 'Ours say WPA2 there. The twin says something else.',
        },
      },
      {
        do: 'It has to stand somewhere. Signal is measured in negative numbers, and the closer to zero, the nearer the sender. In which **room** is the twin?',
        hint: 'grep BSSID sensors/*.csv   A signal of -30 is much stronger than -70. The name of the file is the room.',
        ask: {
          accept() {
            return this._room;
          },
          why: 'A colleague walks over and finds a small box behind a plant. But whoever fell for it is still in danger.',
          nope: 'Compare the last number of the three lines. The one closest to zero wins.',
        },
      },
      {
        do: 'Who walked into the trap? Find the laptop that connected to the twin. To whom does it belong?',
        hint: 'grep BSSID joins.log   The laptops are named after their owners.',
        ask: {
          accept() {
            return [this._who, `lap-${this._who}`];
          },
          why: 'Everything that person typed on that page is in the wrong hands.',
          nope: 'Look for the line in joins.log that ends with the address of the twin.',
        },
      },
      {
        do: `On **fleet01**, \`${FLEET}\` tells the laptops to join anything that carries the right name. Make them insist on encryption. Then give the person who was fooled a new password.`,
        hint: `ssh ops@fleet01   then   sudo sed -i 's/security=any/security=wpa/' ${FLEET}   then   sudo systemctl restart fleet   then   sudo passwd NAME`,
        check: (p) => p._mission.audit(p.w).every((r) => r[0]),
      },
      submitStep('Check your work and submit the flag.', check),
    ],
  },
  {
    id: 'wifi-harden',
    track: 'Wireless',
    level: 4,
    time: 18,
    title: 'Repair the office Wi-Fi',
    brief: `The access point **ap01** was set up years ago, by somebody who wanted every device to work. Every device does, and so does every attack.\n\nIt sends out two networks: \`Tayri-Office\` for the company and \`Tayri-Guest\` for visitors. The settings are in \`${CONF}\`, one file each, as plain \`name=value\` lines.\n\n**WPA3** replaces the Wi-Fi handshake you can take home and guess with one you cannot. But not every device knows it, and a repair that locks out half the office will be undone by Monday. Look at \`~/devices.csv\` before you change anything.\n\nLog in with \`ssh ops@ap01\`. The access point reads its settings only when **hostapd** restarts, and it does not start with a mistake in them. New passwords reach the devices by themselves.`,
    build(w) {
      const flag = (this._flag = flagFor('no-old-doors'));
      void flag;
      const old = (this._scan = `scan-0${rand(2, 9)}`),
        pass = (this._pass = `tayri${pick(['2024', '2025', '2026'])}`);
      const D = shuffle([
        ['lap-ada', 'laptop', 'WPA2 WPA3'],
        ['lap-marek', 'laptop', 'WPA2 WPA3'],
        ['phone-tove', 'phone', 'WPA2 WPA3'],
        ['tablet-front', 'tablet', 'WPA2 WPA3'],
        [old, 'warehouse scanner', 'WPA2'],
      ]).map((d) => [...d.slice(0, 2), newMac('02:5a:11'), d[2]]);
      soc(w, {
        files: {
          [`${DESK}/devices.csv`]: own('name,kind,address,knows\n' + D.map((d) => d.join(',') + '\n').join('')),
        },
      });
      addAir(w).watch = true;
      apHost(w, {
        name: 'ap01',
        ip: '10.10.10.50',
        users: opsUser,
        sudoers: opsSudo,
        nets: {
          office: {
            bssid: newMac('a4:2b:b0'),
            conf:
              '# who may come in, and how\n' +
              conf({
                interface: 'wlan0',
                bridge: 'br-office',
                ssid: OFFICE,
                channel: 6,
                wpa: 3,
                wpa_key_mgmt: 'WPA-PSK',
                wpa_pairwise: 'TKIP',
                rsn_pairwise: 'TKIP CCMP',
                wpa_passphrase: pass,
                ieee80211w: 0,
                wps_state: 2,
              }) +
              '\n# wpa            1 = the first WPA, 2 = WPA2 and WPA3, 3 = all of them\n# wpa_key_mgmt   WPA-PSK = WPA2, SAE = WPA3, or both with a space between\n# rsn_pairwise   the encryption for wpa=2. TKIP is broken, CCMP is fine\n# ieee80211w     signed management frames: 0 = never, 1 = if the device can, 2 = always\n',
          },
          guest: {
            bssid: newMac('a4:2b:b0'),
            conf:
              conf({
                interface: 'wlan1',
                bridge: 'br-office',
                ssid: 'Tayri-Guest',
                channel: 6,
                wpa: 2,
                wpa_key_mgmt: 'WPA-PSK',
                rsn_pairwise: 'CCMP',
                wpa_passphrase: 'welcome-to-tayri',
                wps_state: 0,
                ap_isolate: 0,
              }) +
              '\n# bridge         br-office = the company network, br-guest = only the internet\n# ap_isolate     1 = visitors cannot reach the devices of other visitors\n',
          },
        },
      });
      D.forEach((d) =>
        addStation(w, { name: d[0], mac: d[2], ssid: OFFICE, psk: pass, old: d[0] === old, sig: -rand(44, 70) }),
      );
      /* whoever belongs here gets the new password by itself */
      w.on((e) => {
        if (e.type !== 'svc' || e.host !== 'ap01' || e.name !== 'hostapd' || !e.active) return;
        const a = w.air.aps.find((q) => q.ssid === OFFICE);
        w.air.sta.forEach((s) => (s.psk = a?.psk));
        settle(w);
      });
      return SOC;
    },
    audit(w) {
      const [o, g] = ['wlan0', 'wlan1'].map((d) => w.air.aps.find((q) => q.dev === d)),
        scan = w.air.sta.find((s) => s.old);
      return [
        [o.on && g.on && o.ssid === OFFICE && g.ssid === 'Tayri-Guest', 'both networks are on the air'],
        [
          !/TKIP/.test(o.cipher) && !/WPA( |$)/.test(o.sec) && o.sec !== 'OPN',
          'the office network offers no broken encryption',
        ],
        [/WPA3/.test(o.sec) && o.pmf > 0, 'new devices use WPA3 and signed management frames'],
        [o.on && fits(o, scan), 'the old scanner can still connect'],
        [!o.wps, 'WPS is switched off'],
        [
          goodPass(o.psk, [this._pass]) && !/tayri/i.test(o.psk),
          'the office password is long and not about the company',
        ],
        [g.sec !== 'OPN' && g.k.bridge === 'br-guest', 'visitors do not land in the company network'],
        [g.k.ap_isolate === '1', 'visitors cannot reach each other'],
      ];
    },
    steps: [
      {
        do: 'Begin with the people who have to work with it. Which device does not know **WPA3**?',
        hint: 'cat devices.csv   The last column shows what each device knows.',
        ask: {
          accept() {
            return this._scan;
          },
          why: 'So WPA3 alone would stop the warehouse. The office network has to offer both, until this scanner is replaced.',
          nope: 'Look for the line that ends in WPA2, without WPA3 after it.',
        },
      },
      {
        do: 'Repair the encryption of the office network. No more first WPA and no TKIP, but WPA3 **and** WPA2, and signed management frames for every device that can. The notes at the end of the file explain the values.',
        hint: `ssh ops@ap01   then   sudo nano ${CONF}/office.conf   Set these four lines: wpa=2 and wpa_key_mgmt=SAE WPA-PSK and rsn_pairwise=CCMP and ieee80211w=1. Save, and then   sudo systemctl restart hostapd`,
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(0, 4)
            .every((r) => r[0]),
      },
      {
        do: 'The name of the company and a year is the first thing anybody would guess. Choose a password with at least 16 characters, and switch off WPS as well.',
        hint: `sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=NEW-PASSWORD/' ${CONF}/office.conf   then   sudo sed -i 's/wps_state=2/wps_state=0/' ${CONF}/office.conf   then   sudo systemctl restart hostapd   Put in a new password of your own.`,
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(4, 6)
            .every((r) => r[0]),
      },
      {
        do: 'Now the guests. At the moment they land in the middle of the company network, and can reach the phones of other visitors. Change both in `guest.conf`.',
        hint: `sudo sed -i 's/br-office/br-guest/' ${CONF}/guest.conf   then   sudo sed -i 's/ap_isolate=0/ap_isolate=1/' ${CONF}/guest.conf   then   sudo systemctl restart hostapd`,
        check: (p) =>
          p._mission
            .audit(p.w)
            .slice(6)
            .every((r) => r[0]),
      },
      submitStep('Check everything and submit the flag.', check),
    ],
  },
  {
    id: 'wifi-jam',
    track: 'Wireless',
    level: 5,
    time: 20,
    siem: true,
    title: 'Stop an attack on the office Wi-Fi',
    brief: `People all over the office lose their Wi-Fi every few seconds. Somebody outside is sending forged "you are disconnected" messages, **right now**.\n\nIt is annoying, but that is not why they do it. Each time a laptop comes back, it goes through the Wi-Fi handshake again. Ask yourself what the attacker has done with the ones from yesterday.\n\nTwo access points send out \`Tayri-Office\`: **ap01** and **ap02** (\`ssh ops@ap01\`, \`ssh ops@ap02\`). The **Airwaves** window (**Alt+2**) shows both, with the devices on them. Their settings are in \`${CONF}/office.conf\`. The Wi-Fi sensor writes to \`/var/log/syslog\` on your own machine, and every device that belongs to us is in \`~/devices.csv\`. The laptops get their Wi-Fi password from **fleet01** (\`ssh ops@fleet01\`, \`${FLEET}\`).`,
    build(w) {
      const flag = (this._flag = flagFor('nobody-leaves'));
      void flag;
      const pass = (this._pass = pick(WORDS.filter((v) => /[a-z]{5,}\d{4}$/.test(v)))),
        names = ['ap01', 'ap02'],
        first = (this._ap = pick(names)),
        macs = (this._macs = names.map(() => newMac('a4:2b:b0')));
      const D = PEOPLE.slice(0, 7).map((n) => [`lap-${n}`, newMac('02:5a:11')]);
      soc(w, {
        files: {
          [`${DESK}/devices.csv`]: own(
            'name,address\n' +
              shuffle(D)
                .map((d) => d.join(',') + '\n')
                .join(''),
          ),
          [`${DESK}/access-points.csv`]: own(`name,bssid\nap01,${macs[0]}\nap02,${macs[1]}\n`),
        },
      });
      detectors(w);
      w.rules.push({
        on: true,
        name: 'Forged disconnects on the Wi-Fi',
        q: 'type:deauth | count by host > 2 in 60s',
        sev: 'high',
        tip: 'Somebody pushes devices off the Wi-Fi. Signed management frames (ieee80211w) make the forged ones useless.',
      });
      addAir(w).watch = true;
      names.forEach((n, i) =>
        apHost(w, {
          name: n,
          ip: `10.10.10.${51 + i}`,
          users: opsUser,
          sudoers: opsSudo,
          nets: {
            office: {
              bssid: macs[i],
              sig: -50 - i,
              conf:
                conf({
                  interface: 'wlan0',
                  bridge: 'br-office',
                  ssid: OFFICE,
                  channel: [1, 11][i],
                  wpa: 2,
                  wpa_key_mgmt: 'WPA-PSK',
                  rsn_pairwise: 'CCMP',
                  wpa_passphrase: pass,
                  ieee80211w: 0,
                  wps_state: 0,
                  deny_mac_file: DENY,
                }) + '\n# ieee80211w     signed management frames: 0 = never, 1 = if the device can, 2 = always\n',
            },
          },
        }),
      );
      /* half of the office is closer to the second access point */
      D.forEach(([name, mac], i) =>
        addStation(w, { name, mac, ssid: OFFICE, psk: pass, managed: true, near: macs[i % 2], sig: -rand(44, 66) }),
      );
      fleetHost(w, {
        name: 'fleet01',
        ip: '10.10.10.40',
        users: opsUser,
        sudoers: opsSudo,
        ssid: OFFICE,
        pass,
        security: 'wpa',
      });
      const foe = (this._foe = newMac(pick(['3c:5a:b4', '70:4f:57'])));
      addStation(w, { foe: true, mac: foe, ssid: OFFICE, psk: pass, near: macs[rand(0, 1)], sig: -79 });
      /* the flood. It moves on when one access point stops listening to it */
      const report = (a, n, t) =>
        w.log(
          w.hosts.soc,
          'sys',
          `wids: deauth flood, ${rand(40, 90)} frames in the name of ${a.bssid} ch=${a.ch}, ${n ? `${n} device disconnected` : 'ignored by all devices'}`,
          { type: n ? 'deauth' : 'deauth_ignored', sev: n ? 'med' : 'info', ...(t ? { t } : {}) },
        );
      const order = [first, ...names.filter((n) => n !== first)].map((n) => w.air.aps.find((a) => a.host === n));
      for (let i = 5; i; i--) report(order[0], 1, Date.now() - i * 7000);
      w.every(6500, () => {
        const a = order.find((q) => q.on && !q.pmf) || order.find((q) => q.on);
        if (!a) return;
        const L = w.air.sta.filter((s) => s.bssid === a.bssid && !s.foe);
        report(a, L.length ? deauth(w, a.bssid, pick(L).mac) : 0);
      });
      /* a blocked address is changed within seconds */
      w.every(5000, () => {
        const s = w.air.sta.find((q) => q.foe);
        if (s.bssid) return;
        if (w.air.aps.some((a) => a.deny.includes(s.mac))) s.mac = newMac('3c:5a:b4');
        settle(w);
      });
      return SOC;
    },
    audit(w) {
      const A = w.air.aps,
        foe = w.air.sta.find((s) => s.foe),
        D = w.air.sta.filter((s) => s.managed);
      return [
        [A.every((a) => a.on && a.ssid === OFFICE && a.sec !== 'OPN'), 'both access points are on the air'],
        [A.every((a) => a.pmf > 0), 'forged disconnects are ignored on both'],
        [A.every((a) => a.psk !== this._pass), 'the cracked password opens neither of them'],
        [A.every((a) => goodPass(a.psk, [this._pass])), 'the new password has 16 characters or more'],
        [!foe.bssid, 'the unknown device is out'],
        [D.every((s) => A.some((a) => fits(a, s))), 'every company laptop can connect'],
      ];
    },
    steps: [
      {
        do: 'Read what the sensor reports. The forged messages carry the address of one of our access points. Which one is being attacked first, **ap01** or **ap02**?',
        hint: 'tail -5 /var/log/syslog   then   cat access-points.csv   Compare the address in the message with the list.',
        ask: {
          accept() {
            return [this._ap, this._macs[this._ap === 'ap01' ? 0 : 1]];
          },
          why: 'The access point itself has done nothing. Somebody else is using its address, because nobody checks who really sent the message.',
          nope: 'Look for "in the name of" in the newest lines, and compare that address with the list.',
        },
      },
      {
        do: 'Make the access points **sign** their management messages, so that forged ones are ignored. Protect both. Watch the sensor after the first one.',
        hint: `ssh ops@ap01   then   sudo sed -i 's/ieee80211w=0/ieee80211w=2/' ${CONF}/office.conf   then   sudo systemctl restart hostapd   then   exit   Do the same on ap02.`,
        check: (p) => p._mission.audit(p.w)[1][0],
      },
      {
        do: 'It is quiet now. But what did they do with the handshakes they collected? Compare the devices on each access point with the list of ours. Which **address** is a stranger?',
        hint: 'ssh ops@ap01   then   sudo hostapd_cli all_sta   and the same on ap02. At home,   cat devices.csv   shows who belongs here.',
        ask: {
          accept(p) {
            return [this._foe, p.w.air.sta.find((s) => s.foe).mac];
          },
          why: 'The signal is weak as well, as if it came from the parking lot. They have cracked the password and are inside.',
          nope: 'Go through both access points. Six pairs that are not in devices.csv, that is the one.',
        },
      },
      {
        do: 'Blocking that address would stop them for five seconds, because an address is easy to change. Take away what they really have: set a **new password** with at least 16 characters on both access points, and the same one on **fleet01**, so that our own laptops come back.',
        hint: `sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=NEW-PASSWORD/' ${CONF}/office.conf   then   sudo systemctl restart hostapd   on ap01 and on ap02. On fleet01   sudo sed -i 's/^passphrase=.*/passphrase=NEW-PASSWORD/' ${FLEET}   then   sudo systemctl restart fleet`,
        check: (p) => p._mission.audit(p.w).every((r) => r[0]),
      },
      submitStep('Check everything and submit the flag.', check),
    ],
  },
];
