/* Wi-Fi missions done wrong or in another way, commands typed wrong, and the radio behind them.
   node test/wifi.mjs */
import './sql.mjs';
const { byId } = await import('../src/missions/missions.js');
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { Progress } = await import('../src/missions/state.js');
const { coach } = await import('../src/engine/coach.js');
const { strip } = await import('../src/engine/util.js');
const { confError, deauth, readConf, wpsPin } = await import('../src/engine/wifi.js');

let n = 0,
  bad = 0;
const check = (ok, what) => {
  n++;
  if (ok) return;
  bad++;
  console.log('FAILED', what);
};
const open = (id) => {
  const w = newWorld({ speed: 0.001 }),
    m = byId(id),
    { entry } = m.build(w),
    p = new Progress(w),
    sh = new Shell(w, w.hosts[entry.host], entry.user, {});
  p._mission = m;
  let answers = [];
  const nag = [];
  w.on((e) => e.type === 'cmd' && coach(e, w) && nag.push(`${e.line}: ${coach(e, w).text}`));
  const run = async (line, ...a) => {
    let out = '';
    answers = a;
    await sh.exec(line, { out: (s) => (out += s), prompt: async () => answers.shift() ?? null, clear() {}, edit() {} });
    return strip(out);
  };
  const says = async (line, re) => {
    const out = await run(line);
    check(re.test(out) && !/undefined|NaN|internal error/.test(out), `${id}: "${line}" says: ${out.slice(0, 200)}`);
    return out;
  };
  return {
    w,
    m,
    p,
    nag,
    run,
    says,
    rows: () => m.audit(w).map((r) => r[0]),
    pass: () => m.audit(w).every((r) => r[0]),
  };
};
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const AP = '/etc/hostapd';

/* settings */
{
  const c = (x) => confError(readConf(`ssid=a\nchannel=1\nwpa=2\nwpa_passphrase=long enough\n${x}`));
  check(c('') === null, 'plain WPA2 starts');
  check(/length 5/.test(c('wpa_passphrase=short')), 'a short passphrase is refused');
  check(/80211w/.test(c('wpa_key_mgmt=SAE')), 'WPA3 wants signed management frames');
  check(c('wpa_key_mgmt=SAE WPA-PSK\nieee80211w=1') === null, 'WPA3 next to WPA2');
  check(/key_mgmt/.test(c('wpa_key_mgmt=WPA3')), 'an unknown key_mgmt');
  check(wpsPin(1234567) === '12345670', 'the checksum of the best known PIN');
}
/* commands typed wrong */
{
  const t = open('wifi-survey');
  await t.says('airmon-ng start wlan0', /root|sudo/);
  await t.says('sudo airodump-ng wlan0', /not in monitor mode/);
  await t.says('sudo airodump-ng', /not in monitor mode/);
  await t.says('sudo airmon-ng start eth0', /called wlan0/);
  await t.says('nmcli dev wifi connect', /usage/);
  await t.says('nmcli dev wifi connect Nobody', /No network/);
  await t.says('nmcli dev wifi connect Tayri-Guest', /Secrets were required/);
  await t.says('nmcli dev wifi connect Tayri-Guest password wrong-one', /not accepted/);
  await t.says(`nmcli dev wifi connect ${t.m._hidden}`, /No network/);
  await t.says('nmcli d w', /SECURITY/);
  await t.says('nmcli nonsense', /usage/);
  await t.says('iw', /usage/);
  await t.says('iw dev wlan0 link', /Not connected/);
  await t.says('nmcli dev wifi connect Tayri-Setup', /successfully/);
  await t.says('ip route', /192\.168\.88\.0\/24 dev wlan0/);
  check(t.p.w.hosts.tayri.ips.length === 2, 'the card has an address');
  await t.says('sudo airmon-ng start wlan0', /enabled/);
  check(t.p.w.hosts.tayri.ips.length === 1, 'monitor mode ends the connection');
  await t.says('sudo airmon-ng start wlan0', /already/);
  await t.says('nmcli dev wifi list', /No Wi-Fi device/);
  await t.says('sudo airodump-ng wlan1', /wlan0mon/);
  await t.says('sudo airodump-ng --bssid nothing wlan0mon', /not an address/);
  await t.says('sudo airodump-ng -w x wlan0mon', /--bssid/);
  await t.says('sudo airodump-ng -c 13 wlan0mon', /Nothing heard/);
  await t.says('sudo aireplay-ng wlan0mon', /usage/);
  await t.says('sudo aireplay-ng --deauth 5 wlan0mon', /-a/);
  await t.says('sudo aireplay-ng -0 2 -a 00:11:22:33:44:55 wlan0mon', /No such BSSID/);
  await t.says('sudo reaver -i wlan0mon', /-b/);
  const guest = t.w.air.aps.find((a) => a.ssid === 'Tayri-Guest').bssid;
  await t.says(`sudo reaver -i wlan0mon -b ${guest}`, /switched off/);
  await t.says('aircrack-ng', /usage/);
  await t.says('aircrack-ng scope.txt', /not a recording/);
  await t.says('sudo hostapd_cli status', /Failed to connect to hostapd/);
  await t.says('sudo airmon-ng stop wlan0', /called wlan0mon/);
  await t.says('sudo airmon-ng stop wlan0mon', /disabled/);
  t.w.dispose();
}
/* a recording needs somebody who connects, and the right network */
{
  const t = open('wifi-handshake'),
    b = t.m._bssid,
    step = () => t.m.steps[1].check(t.p);
  t.w.timers.forEach(clearTimeout); // nobody comes back from lunch during this test
  await t.run('sudo airmon-ng start wlan0');
  await t.run(`sudo aireplay-ng --deauth 5 -a ${b} wlan0mon`);
  await nap(20);
  check(!step(), 'pushing without recording gives nothing');
  const office = t.w.air.aps.find((a) => a.ssid === 'Tayri-Office').bssid;
  await t.says(`sudo aireplay-ng --deauth 5 -a ${office} wlan0mon`, /signs its management frames/);
  const mac = t.w.air.sta[1].mac,
    rec = t.run(`sudo airodump-ng -c ${t.m._ch} --bssid ${b} -w /tmp/x wlan0mon`);
  await nap(40);
  await t.says('aircrack-ng -w /usr/share/wordlists/common.txt /tmp/x-01.cap', /No handshake/);
  check(deauth(t.w, b, mac) === 1, 'one device can be pushed off alone');
  check(/WPA handshake/.test(await rec), 'the recording ends with the handshake');
  check(step(), 'a recording in another folder counts');
  await t.says('aircrack-ng /tmp/x-01.cap', /option -w/);
  await t.says('aircrack-ng -w /usr/share/wordlists/dirs.txt /tmp/x-01.cap', /NOT FOUND/);
  await t.says('file /tmp/x-01.cap', /capture|data/);
  await t.says('tcpdump -r /tmp/x-01.cap', /not a capture file|unknown file format/);
  t.w.dispose();
}
/* WPS: the locked one, and a repair that breaks the network */
{
  const t = open('wifi-wps'),
    conf = `${AP}/annex.conf`;
  await t.run('sudo airmon-ng start wlan0');
  const depot = t.w.air.aps.find((a) => a.ssid === 'Tayri-Depot').bssid;
  await t.says(`sudo reaver -i wlan0mon -b ${depot}`, /rate limiting/);
  await t.run('sudo airmon-ng stop wlan0mon');
  await t.run(`nmcli dev wifi connect Tayri-Annex password ${t.m._pass}`);
  const pass = t.w.hosts['ap-annex'].users.admin.pass;
  await t.run('ssh admin@192.168.60.1', pass);
  await t.run(`sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=short/' ${conf}`);
  await t.says('sudo systemctl restart hostapd', /failed[\s\S]*passphrase length 5/);
  check(!t.rows()[0], 'a broken file takes the network off the air');
  await t.run(`sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=dragon2025/' ${conf}`);
  await t.says('sudo systemctl restart hostapd', /^$/);
  check(t.rows().join() === 'true,false,true,false', 'back on the air, WPS still on, password too weak');
  await t.run(`sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=an orange boat at night/;s/^wps_state=2//' ${conf}`);
  check(!t.pass(), 'nothing counts before the restart');
  await t.run('sudo systemctl restart hostapd');
  check(t.pass(), 'a line that is gone counts as off');
  check(t.w.hosts.tayri.wlan.bssid === null, 'the old password throws the learner off too');
  t.w.dispose();
}
/* the twin: one victim, and locking the account is fine */
for (let i = 0; i < 12; i++) {
  const t = open('wifi-twin'),
    at = t.w.air.sta.filter((s) => s.bssid === t.m._twin);
  check(at.length === 1 && at[0].name === `lap-${t.m._who}`, 'exactly one laptop is on the twin');
  const room = ['reception', 'workshop', 'canteen']
    .map((r) => [r, +t.w.hosts.soc.fs.read(`/home/analyst/sensors/${r}.csv`).match(`${t.m._twin}.*,(-\\d+)`)[1]])
    .sort((a, b) => b[1] - a[1])[0][0];
  check(room === t.m._room, 'the loudest sensor is the room');
  await t.run('ssh ops@fleet01');
  await t.run(`sudo passwd -l ${t.m._who}`);
  check(!t.pass(), 'the laptops still trust the name');
  await t.run("sudo sed -i 's/security=any/security=wep/' /etc/fleet/wifi.conf");
  await t.says('sudo systemctl restart fleet', /security must be/);
  await t.run("sudo sed -i 's/security=wep/security=wpa2/' /etc/fleet/wifi.conf");
  await t.run('sudo systemctl restart fleet');
  check(t.pass(), 'the laptops are back on the real network: ' + t.rows());
  t.w.dispose();
}
/* hardening too much locks out the scanner */
{
  const t = open('wifi-harden'),
    o = `${AP}/office.conf`;
  await t.run('ssh ops@ap01');
  await t.run(
    `sudo sed -i 's/^wpa=3/wpa=2/;s/^wpa_key_mgmt=.*/wpa_key_mgmt=SAE/;s/^rsn_pairwise=.*/rsn_pairwise=CCMP/;s/^ieee80211w=0/ieee80211w=2/' ${o}`,
  );
  await t.run('sudo systemctl restart hostapd');
  check(t.rows().slice(0, 4).join() === 'true,true,true,false', 'WPA3 alone stops the old scanner');
  await t.run(`sudo sed -i 's/^wpa_key_mgmt=.*/wpa_key_mgmt=WPA-PSK SAE/' ${o}`);
  await t.run('sudo systemctl restart hostapd');
  check(!t.rows()[3], 'so does forcing signed management frames');
  await t.run(`sudo sed -i 's/^ieee80211w=2/ieee80211w=1/' ${o}`);
  await t.run('sudo service hostapd restart');
  check(t.rows().slice(0, 4).every(Boolean), 'both together work');
  await t.run(`sudo sed -i 's/^wpa_passphrase=.*/wpa_passphrase=tayri-tayri-tayri/' ${o}`);
  await t.run('sudo systemctl restart hostapd');
  check(!t.rows()[5], 'the company name is no password');
  t.w.dispose();
}
/* the live attack: blocking an address, and half a repair */
{
  const t = open('wifi-jam'),
    foe = () => t.w.air.sta.find((s) => s.foe);
  await t.run(`ssh ops@${t.m._ap}`);
  await t.run(`sudo sed -i 's/ieee80211w=0/ieee80211w=1/' ${AP}/office.conf`);
  await t.run('sudo systemctl restart hostapd');
  await nap(60);
  const other = t.w.air.aps.find((a) => a.host !== t.m._ap).bssid;
  check(
    t.w.events.some((e) => e.type === 'deauth' && e.msg.includes(other)),
    'the flood moves to the other one',
  );
  await t.run('exit');
  for (const h of ['ap01', 'ap02']) {
    await t.run(`ssh ops@${h}`);
    await t.run(`echo "${foe().mac}" | sudo tee -a ${AP}/deny`);
    await t.run('sudo systemctl restart hostapd');
    await t.run('exit');
    await nap(40);
  }
  check(foe().mac !== t.m._foe && foe().bssid, 'a blocked stranger comes back with another address');
  for (const h of ['ap01', 'ap02']) {
    await t.run(`ssh ops@${h}`);
    await t.run(
      `sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=an-orange-boat-at-night/;s/ieee80211w=0/ieee80211w=2/' ${AP}/office.conf`,
    );
    await t.run('sudo systemctl restart hostapd');
    await t.run('exit');
  }
  await nap(40);
  check(t.rows().join() === 'true,true,true,true,true,false', 'the laptops are locked out too: ' + t.rows());
  await t.run('ssh ops@fleet01');
  await t.run("sudo sed -i 's/^passphrase=.*/passphrase=an-orange-boat-at-night/' /etc/fleet/wifi.conf");
  await t.run('sudo systemctl restart fleet');
  check(t.pass(), 'and fleet01 brings them back');
  check(!t.nag.length, 'the coach spoke about right commands: ' + t.nag.join(' | '));
  t.w.dispose();
}
/* nothing in a mission depends on luck */
for (let i = 0; i < 60; i++)
  for (const id of ['wifi-survey', 'wifi-handshake', 'wifi-wps', 'wifi-harden', 'wifi-jam']) {
    const t = open(id),
      macs = [...t.w.air.aps.map((a) => a.bssid), ...t.w.air.sta.map((s) => s.mac)];
    check(new Set(macs).size === macs.length, `${id}: an address appears twice`);
    if (id === 'wifi-handshake') check(t.m._pass.length >= 8, `a password of ${t.m._pass.length} characters`);
    t.w.dispose();
  }
console.log(bad ? `${bad} of ${n} checks failed` : `Wi-Fi: ${n} checks ok`);
process.exit(bad ? 1 : 0);
