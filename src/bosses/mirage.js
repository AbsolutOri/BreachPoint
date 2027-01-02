import { soc, opsUser, opsSudo, WORDS } from '../engine/kit.js';
import {
  addAir,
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
} from '../engine/wifi.js';
import { pick, rand } from '../engine/util.js';

const STAFF = ['ada', 'bo', 'dana', 'ines', 'marek', 'oleg', 'priya', 'tove'],
  OFFICE = 'Tayri-Office',
  cap = (n) => n[0].toUpperCase() + n.slice(1);
const ap = (f) => f.w.air.aps.find((a) => a.host === 'ap01'),
  laptops = (f) => f.w.air.sta.filter((s) => s.managed),
  laptop = (f, id) => f.w.air.sta.find((s) => s.name === `lap-${id}`);
const gone = (f, text) => {
  const u = pick(f.standing());
  if (u) f.lose(u, text(u.label));
};

export const MIRAGE = {
  id: 'mirage',
  track: 'Wireless',
  name: 'Mirage',
  line: 'It looks exactly like home.',
  limit: 600,
  floor: 2,
  unit: 'laptops connected',
  time: 9,
  brief: [
    'Eight laptops and one network that they all trust. They trust it by its name.',
    'Mirage knows that name. First it pushes people away from the real access point, and then it waits for them with a copy.',
    'If that does not help, it comes in through the front door, with your own password.',
  ],
  goal: 'Make **ap01** (`ssh ops@ap01`) ignore forged disconnects. Then make the laptops refuse open copies of `Tayri-Office`, on **fleet01** (`ssh ops@fleet01`). Last, find the stranger on the real network and lock it out for good, with a new password on both. The laptops have to stay connected.',
  win: 'One network is left with that name, and it is yours.',
  lose: {
    units: 'They are all online. None of them is on your network.',
    time: 'The signal is perfect. You just cannot say any more whose it is.',
  },
  build(w, f) {
    const s = f.s;
    s.pass = pick(WORDS.filter((v) => /[a-z]{5,}\d{4}$/.test(v)));
    s.macs = Object.fromEntries(STAFF.map((n) => [n, newMac('02:5a:11')]));
    soc(w, {
      files: {
        '/home/analyst/devices.csv': {
          c: 'name,address\n' + STAFF.map((n) => `lap-${n},${s.macs[n]}\n`).join(''),
          owner: 'analyst',
          group: 'analyst',
        },
      },
    });
    addAir(w).watch = true;
    apHost(w, {
      name: 'ap01',
      ip: '10.10.10.51',
      users: opsUser,
      sudoers: opsSudo,
      nets: {
        office: {
          bssid: newMac('a4:2b:b0'),
          sig: -56,
          conf: `interface=wlan0\nbridge=br-office\nssid=${OFFICE}\nchannel=6\nwpa=2\nwpa_key_mgmt=WPA-PSK\nrsn_pairwise=CCMP\nwpa_passphrase=${s.pass}\n# signed management frames: 0 = never, 1 = if the device can, 2 = always\nieee80211w=0\nwps_state=0\ndeny_mac_file=${DENY}\n`,
        },
      },
    });
    STAFF.forEach((n) =>
      addStation(w, { name: `lap-${n}`, mac: s.macs[n], ssid: OFFICE, psk: s.pass, managed: true, sig: -rand(42, 66) }),
    );
    fleetHost(w, { name: 'fleet01', ip: '10.10.10.40', users: opsUser, sudoers: opsSudo, ssid: OFFICE, pass: s.pass });
    return { entry: { host: 'soc', user: 'analyst' }, units: STAFF.map((n) => ({ id: n, label: cap(n) })) };
  },
  on(f, e) {
    /* somebody of ours on the list of blocked devices */
    if (e.type !== 'svc' || e.host !== 'ap01' || !e.active) return;
    const hit = laptops(f).find((q) => ap(f).deny.includes(q.mac) && !f.s.fined?.has(q.mac));
    if (!hit) return;
    (f.s.fined ??= new Set()).add(hit.mac);
    f.fine(15, `${cap(hit.name.slice(4))} did nothing wrong, and is blocked now.`);
  },
  tick(f, dt) {
    const s = f.s,
      a = ap(f);
    /* nobody can work without a network */
    const out = f.standing().filter((u) => !laptop(f, u.id).safe || fits(a, laptop(f, u.id))).length;
    if (!a.on || !out) {
      if (f.every('mute', 26, dt))
        f.fine(12, 'The laptops cannot find the real network any more. Mirage is happy to help them.');
    } else f.rest('mute');
    if (f.over) return;
    if (f.at === 0) {
      if (f.every('push', 7, dt)) deauth(f.w, a.bssid, pick(laptops(f)).mac);
      if (!a.pmf && f.every('flood', 36, dt))
        gone(f, (n) => `${n} was thrown off once too often, and now sits in the cafe across the street.`);
    }
    if (f.at === 1 && f.every('lure', 36, dt))
      gone(f, (n) => `${n} joined the other ${OFFICE}. It asked for a password, and got one.`);
    if (f.at >= 2 && s.foe?.bssid && f.every('inside', 38, dt))
      gone(f, (n) => `${n} got an update from a machine in your own network. It was not an update.`);
  },
  phases: [
    {
      do: 'Laptops are losing the Wi-Fi. Mirage sends forged disconnects in the name of **ap01**, and nobody checks them. Make the access point sign its management frames: `ieee80211w` in `/etc/hostapd/office.conf`.',
      how: `ssh ops@ap01   then   sudo sed -i 's/ieee80211w=0/ieee80211w=2/' ${CONF}/office.conf   then   sudo systemctl restart hostapd`,
      start: (f) => {
        f.rest('flood', 14);
        deauth(f.w, ap(f).bssid);
      },
      done: (f) => ap(f).on && ap(f).pmf > 0,
      land: 'Nobody listens to its voice any more.',
    },
    {
      do: 'There are two networks called `Tayri-Office` now, and one of them is open. The laptops join it because **fleet01** tells them that the name is enough. Change `security` in `/etc/fleet/wifi.conf` and restart fleet.',
      how: `ssh ops@fleet01   then   sudo sed -i 's/security=any/security=wpa/' ${FLEET}   then   sudo systemctl restart fleet`,
      start: (f) => {
        f.rest('lure', 12);
        f.w.air.aps.push({
          ssid: OFFICE,
          bssid: newMac('a4:2b:b0'),
          ch: 11,
          sig: -36,
          sec: 'OPN',
          cipher: '',
          auth: '',
          pmf: 0,
          on: true,
          deny: [],
        });
        f.react('It stopped pushing. Look at the air: your network is there twice.');
        settle(f.w);
      },
      done: (f) => laptops(f).every((s) => s.safe),
      land: 'The copy is still there. Nobody goes in.',
    },
    {
      do: 'One more device is connected to **ap01** than you own. Compare the connected devices with `devices.csv`. Block the stranger in `/etc/hostapd/deny` and restart hostapd.',
      how: `cat devices.csv   then   ssh ops@ap01   then   sudo hostapd_cli all_sta   then   echo "ADDRESS" | sudo tee -a ${DENY}   then   sudo systemctl restart hostapd`,
      start: (f) => {
        f.rest('inside', 20);
        f.s.foe = addStation(f.w, {
          foe: true,
          mac: newMac('3c:5a:b4'),
          ssid: OFFICE,
          psk: f.s.pass,
          safe: true,
          sig: -77,
        });
        f.react('It took a handshake with it when the laptops came back. Your password was on a list.');
      },
      done: (f) => !f.s.foe.bssid,
      land: null,
    },
    {
      do: 'It came back with the address of a laptop, so you cannot block it any more. What lets it in is the **password**. Set a new one with at least 12 characters, the same in `/etc/hostapd/office.conf` on ap01 and in `/etc/fleet/wifi.conf` on fleet01.',
      how: `sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=NEW-PASSWORD/' ${CONF}/office.conf   then   sudo systemctl restart hostapd   then on fleet01   sudo sed -i 's/^passphrase=.*/passphrase=NEW-PASSWORD/' ${FLEET}   then   sudo systemctl restart fleet`,
      start: (f) => {
        const s = f.s;
        f.rest('inside', 22);
        s.foe.mac = s.macs[pick(f.standing()).id];
        settle(f.w);
        f.react('The same address is connected twice. One of them is a laptop.');
      },
      done: (f) => {
        const a = ap(f);
        return (
          a.on &&
          !f.s.foe.bssid &&
          a.sec !== 'OPN' &&
          a.psk !== f.s.pass &&
          a.psk.length >= 12 &&
          !WORDS.includes(a.psk) &&
          laptops(f).every((s) => a.ssid === s.ssid && a.psk === s.psk)
        );
      },
    },
  ],
};
