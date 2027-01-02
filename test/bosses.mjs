/* Plays every boss on every level: a good player wins, doing nothing loses, and the coach stays quiet.
   node test/bosses.mjs [boss] [-v] */
import './sql.mjs';
import { coach } from '../src/engine/coach.js';
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { strip } = await import('../src/engine/util.js');
const { TRACKS } = await import('../src/missions/missions.js');
const { BOSSES } = await import('../src/bosses/index.js');
const { Fight, PACE, howParts, record, records } = await import('../src/bosses/fight.js');

const V = process.argv.includes('-v'),
  only = process.argv.slice(2).find((a) => a[0] !== '-');
let bad = 0;
const fail = (id, t) => {
  bad++;
  console.log(`  [${id}] ${t}`);
};
/* seconds a player needs for one command, reading included */
const HAND = { beginner: 20, standard: 12, expert: 8 };

const texts = new Set(); /* every how-to that was on screen */
async function fight(boss, level, script, hand = HAND[level]) {
  const w = newWorld({ speed: 0.002 }),
    said = [],
    hits = [],
    f = new Fight(boss, w, {
      level,
      onSay: (t, k) => {
        said.push(t);
        if (V) console.log(`      ${Math.round(f.t)}s ${k || 'say'}: ${t}`);
      },
      onHit: (k) => hits.push(k),
      onChange() {
        if (this.phase) texts.add(boss.id + '|' + this.text('how'));
      },
    });
  await w.ready;
  let answers = [],
    out = '',
    all = '',
    nag = [];
  w.on((e) => {
    if (e.type === 'cmd') {
      const c = coach(e, w);
      if (c) nag.push(`${e.line ?? e.cmd}: ${c.text}`);
    }
  });
  const mk = () => {
    const s = new Shell(w, w.hosts[f.entry.host], f.entry.user, {});
    return s;
  };
  const sh = mk(),
    sh2 = mk();
  const io = (say) => ({
    out: say,
    prompt: async () => (answers.length ? answers.shift() : null),
    clear() {},
    edit() {},
  });
  const wait = async (s) => {
    for (let i = 0; i < s && !f.over; i++) {
      f.step(1);
      if (i % 4 === 0) await new Promise((r) => setTimeout(r, 1));
    }
  };
  const g = {
    f,
    w,
    wait,
    sh,
    said,
    hits,
    nag,
    get out() {
      return out;
    },
    get all() {
      return all;
    },
    async run(line, ...a) {
      if (f.over) return '';
      await wait(hand);
      if (f.over) return '';
      if (V) console.log(`    ${Math.round(f.t)}s $ ${line}`);
      answers = a;
      out = '';
      const p = sh.exec(
        line,
        io((s) => {
          out += strip(String(s));
        }),
      );
      await Promise.race([
        p,
        new Promise((r) => setTimeout(r, 4000)).then(() => {
          out += '[still running]';
        }),
      ]);
      all += out;
      if (V)
        console.log(
          out
            .split('\n')
            .slice(0, 14)
            .map((l) => '      | ' + l)
            .join('\n'),
        );
      return out;
    },
    bg(line) {
      sh2.exec(
        line,
        io((s) => {
          all += strip(String(s));
        }),
      );
      return sh2;
    },
    grab(re, from = out) {
      const m = from.match(re);
      return m ? (m[1] ?? m[0]) : 'NOT-FOUND';
    },
  };
  const p0 = f.phase;
  f.phase.start?.(f);
  if (!p0.do || !p0.how) fail(boss.id, 'first phase has no text');
  for (let i = 0; i < boss.phases.length; i++)
    for (const k of ['do', 'how']) if (!boss.phases[i][k]) fail(boss.id, `phase ${i + 1} has no "${k}"`);
  try {
    await script(g);
  } finally {
    f.dispose();
    w.dead = true;
  }
  return g;
}

/* what a good player types, reading only what the screen shows */
const WIN = {
  async moth(g) {
    const kill = async () => {
      await g.run('ps aux');
      await g.run(`sudo kill ${g.grab(/^\S+\s+(\d+).*--watch/m)}`);
    };
    await kill();
    await g.run('systemctl');
    await g.run('sudo systemctl disable --now font-cache');
    await kill();
    if (g.f.at < 2) await kill();
    await g.run('ls -ld archive');
    await g.run('chmod o-w archive');
    await g.run('sha256sum -c archive.sha256');
    await g.run(`rm ${g.grab(/(\S+): FAILED\n/)}`);
  },
  async blackout(g) {
    await g.run('cat network-card.txt');
    const mend = async () => {
      await g.run('ip link');
      if (/eth0:.*state DOWN/.test(g.out)) return g.run('sudo ip link set eth0 up');
      await g.run('ip route');
      if (/default via 10\.50\.1\.254/.test(g.out)) return g.run('sudo ip route replace default via 10.50.1.1');
      await g.run('getent hosts ward.tayri.lab');
      if (/10\.50\.1\.66/.test(g.out)) return g.run("sudo sed -i '/ward/d' /etc/hosts");
      if (!/10\.50\.2\.10/.test(g.out)) {
        await g.run('cat /etc/resolv.conf');
        return g.run('echo "nameserver 10.50.1.53" | sudo tee /etc/resolv.conf');
      }
      await g.run('traceroute 10.50.2.10');
      if (!/!N/.test(g.out)) return null;
      await g.run('ssh netadmin@10.50.1.1');
      await g.run('sudo ip route add 10.50.2.0/24 via 10.50.9.2');
      return g.run('exit');
    };
    for (let i = 0; i < 3 && !g.f.over; i++) {
      while (g.f.s.wait != null && !g.f.over) await g.wait(1);
      await mend();
    }
    for (let i = 0; i < 4 && !g.f.over; i++) {
      if (!g.f.s.up) await mend();
      await g.run('nmap -p- 10.50.1.1');
      if (!/\/tcp\s+open/.test(g.out)) continue;
      await g.run('ssh netadmin@10.50.1.1');
      if (g.sh.f.h.name !== 'r1') continue;
      await g.run('sudo ss -tulpn');
      await g.run(`sudo kill ${g.grab(/netmgmt-helper",pid=(\d+)/)}`);
      if (!g.f.over) {
        await g.run('exit');
        await mend();
      }
    }
  },
  async whisper(g) {
    const hear = async () => {
      while (g.f.s.hush && !g.f.over) await g.wait(1);
      await g.wait(16);
    };
    await hear();
    await g.run("tcpdump -n -r tap.pcap 'tcp[tcpflags] == tcp-syn and not dst net 198.51.100.0/24'");
    await g.run(`answer ${g.grab(/IP (10\.60\.0\.\d+)\.\d+ >/)}`);
    await hear();
    await g.run("tshark -r tap.pcap -Y 'dns.flags.response == 0' -T fields -e ip.src -e dns.qry.name");
    await g.run(`answer ${g.grab(/(10\.60\.0\.\d+)\s+[0-9a-f]{18}\./)}`);
    await hear();
    await g.run(`tshark -r tap.pcap -Y 'http.request.method == "POST"' -T fields -e ip.src -e http.request.uri`);
    await g.run(`answer ${g.grab(/(10\.60\.0\.\d+)/)}`);
    await hear();
    await g.run(g.f.text('how').split('   ')[0]);
    await g.run(`answer ${g.grab(/[a-z]+-[a-z]+-\d+/)}`);
  },
  async warden(g) {
    const up = async () => {
      if (g.f.s.sudoCut && g.suid) {
        await g.run('bash -p');
        if (g.sh.f.u.uid === 0) return;
      }
      await g.run('sudo find /tmp -maxdepth 0 -exec bash \\;');
      if (g.sh.f.u.uid === 0) return;
      await g.run('cat /etc/cron.d/*');
      await g.run('ls -l /opt/backup.sh');
      await g.run('echo "chmod u+s /bin/bash" >> /opt/backup.sh');
      await new Promise((r) => setTimeout(r, 80));
      g.suid = true;
      await g.run('bash -p');
    };
    await g.run('curl "http://shop.tayri.lab/download?file=../config.php"');
    const pw = g.grab(/pass\w*['"]?\s*(?:=>|=|,)\s*['"]([^'"]+)/i);
    await g.run('ssh deploy@shop.tayri.lab', pw);
    await g.run('sudo -l');
    await up();
    for (let i = 0; i < 3 && !g.f.over; i++) {
      await g.run('passwd -l warden');
      await g.run('ps aux');
      await g.run(`kill ${g.grab(/^\S+\s+(\d+).*sshd: warden/m)}`);
      if (g.f.at < 3 && /closed/.test(g.out)) {
        await g.run('ssh deploy@shop.tayri.lab', pw);
        await up();
      }
      if (g.f.at >= 3) break;
    }
    for (let i = 0; i < 3 && !g.f.over; i++) {
      if (g.sh.f.h.name !== 'web01') {
        await g.run('ssh deploy@shop.tayri.lab', pw);
        await up();
      }
      await g.run('cat /root/.ssh/authorized_keys');
      if (g.sh.f.h.name !== 'web01') continue;
      await g.run('rm /root/.ssh/authorized_keys');
      await g.run('ps aux');
      if (g.sh.f.h.name !== 'web01') continue;
      await g.run(`kill ${g.grab(/^\S+\s+(\d+).*sshd: root@pts\/7/m)}`);
    }
  },
  async tenant(g) {
    await g.run('ssh ops@web01');
    await g.run('ss -tnp');
    await g.run('sudo ss -tnp');
    const ip = g.grab(/(203\.0\.113\.\d+):443/);
    await g.run(`sudo ufw status`);
    await g.run(`sudo ufw insert 1 deny from ${ip}`);
    if (g.f.at === 0) {
      await g.run('sudo ufw allow 22');
      await g.run('sudo ufw allow 80');
      await g.run('sudo ufw enable');
    }
    for (let i = 0; i < 4 && g.f.at < 2 && !g.f.over; i++) {
      await g.run('cat /etc/cron.d/*');
      await g.run('sudo rm /etc/cron.d/logrotate-daily');
      await g.run('sudo pkill -f agent');
      await g.run("sudo sed -i '/tenant/d' /home/backup/.ssh/authorized_keys");
      await g.run("awk -F: '$3 == 0' /etc/passwd");
      const n = g.grab(/^(?!root)(\S+?):/m);
      if (n !== 'NOT-FOUND') await g.run(`sudo userdel ${n}`);
      if (g.f.at < 2) {
        const m = g.f.s.ip;
        await g.run(`sudo ufw insert 1 deny from ${m}`);
      }
    }
    await g.run("sudo sed -i 's/ping_tool = on/ping_tool = off/' /etc/shop/shop.conf");
    await g.run('sudo systemctl restart nginx');
    if (!g.f.over) {
      await g.run('sudo rm /etc/cron.d/logrotate-daily');
      await g.run('sudo pkill -f agent');
    }
  },
  async rot(g) {
    await g.run('ssh netadmin@router');
    await g.run('sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80');
    await g.run('sudo ufw default deny routed');
    await g.run('exit');
    const inv = await g.run('cat inventory.csv');
    const name = (x) =>
      inv
        .split('\n')
        .find((l) => l.split(',').includes(x))
        ?.split(',')[0];
    for (let i = 0; i < 8 && g.f.at < 2 && !g.f.over; i++) {
      for (const u of g.f.units.filter((x) => x.state === 'lost' && !g.w.hosts[x.id].isolated))
        await g.run(`sudo isolate ${u.id}`);
      if (g.f.at < 2) {
        g.bg("sudo tcpdump -n -c 15 'tcp[tcpflags] == tcp-syn and not port 80'");
        const from = g.all.length;
        await g.wait(12);
        await new Promise((r) => setTimeout(r, 60));
        for (const m of new Set([...g.all.slice(from).matchAll(/IP (10\.30\.\d+\.\d+)\.\d+ >/g)].map((x) => x[1]))) {
          const n = name(m);
          if (n && !g.w.hosts[n].isolated) await g.run(`sudo isolate ${n}`);
        }
      }
    }
    await g.run('ping -c 1 10.30.10.1');
    await g.run('ip neigh');
    const liar = name(g.grab(/10\.30\.10\.1 .*lladdr (\S+)/));
    const mac = inv.match(/^router,\S+?,(\S+)/m)?.[1];
    await g.run(`sudo ip neigh replace 10.30.10.1 lladdr ${mac} dev eth0 nud permanent`);
    await g.run(`sudo isolate ${liar}`);
  },
  async echo(g) {
    await g.run('ssh ops@web01');
    await g.run("sudo sed -i 's/ping_tool = on/ping_tool = off/' /etc/shop/shop.conf");
    await g.run('sudo systemctl restart nginx');
    await g.run('exit');
    await g.run('curl -d "host=127.0.0.1; cat /srv/core-1.txt" http://mirror.tayri.lab/admin/ping');
    const pass = g.grab(/web01, is (\S+)/);
    await g.run('ssh ops@web01');
    await g.run('sudo passwd deploy', 'a-better-one-41', 'a-better-one-41');
    await g.run('exit');
    await g.run('ssh deploy@mirror.tayri.lab', pass);
    await g.run('cat core-2.txt');
    await g.run('exit');
    await g.run('ssh ops@web01');
    await g.run("sudo sed -i '/^deploy/d' /etc/sudoers");
    await g.run('exit');
    await g.run('ssh deploy@mirror.tayri.lab', pass);
    await g.run('sudo find . -maxdepth 0 -exec /bin/bash \\;');
    await g.run('cat /root/core-3.txt');
  },
  async mirage(g) {
    await g.run('ssh ops@ap01');
    await g.run("sudo sed -i 's/ieee80211w=0/ieee80211w=2/' /etc/hostapd/office.conf");
    await g.run('sudo systemctl restart hostapd');
    await g.run('exit');
    await g.run('ssh ops@fleet01');
    await g.run("sudo sed -i 's/security=any/security=wpa/' /etc/fleet/wifi.conf");
    await g.run('sudo systemctl restart fleet');
    await g.run('exit');
    await g.run('cat devices.csv');
    const ours = g.out;
    await g.run('ssh ops@ap01');
    await g.run('sudo hostapd_cli all_sta');
    const foe = [...g.out.matchAll(/(\S+) {2}signal/g)].map((m) => m[1]).find((m) => !ours.includes(m));
    await g.run(`echo "${foe}" | sudo tee -a /etc/hostapd/deny`);
    await g.run('sudo systemctl restart hostapd');
    await g.run("sudo sed -i 's/wpa_passphrase=.*/wpa_passphrase=seven-slow-green-boats/' /etc/hostapd/office.conf");
    await g.run('sudo systemctl restart hostapd');
    await g.run('exit');
    await g.run('ssh ops@fleet01');
    await g.run("sudo sed -i 's/^passphrase=.*/passphrase=seven-slow-green-boats/' /etc/fleet/wifi.conf");
    await g.run('sudo systemctl restart fleet');
  },
  async legion(g) {
    const all = (c) => g.run(`for m in $(cat machines.txt); do ssh ops@$m ${c}; done`);
    const save = (t) => g.w.hosts.soc.fs.put('/home/analyst/clean.sh', t, { owner: 'analyst' });
    for (let i = 0; i < 4 && g.f.at === 0; i++) await all('sudo pkill -f legion');
    await g.run('ssh ops@ws01 "cat /etc/agent.id; ps aux"');
    await g.run('nano clean.sh');
    await g.wait(30);
    save(g.f.text('script'));
    for (let i = 0; i < 4 && g.f.at === 1; i++) await all('bash -s < clean.sh');
    await g.run(`ssh ops@${g.f.standing()[0].id} cat /etc/cron.d/*`);
    await g.run('nano clean.sh');
    save(g.f.text('script').replace('ADDRESS', g.grab(/http:\/\/([\d.]+)/, g.all)));
    for (let i = 0; i < 4 && g.f.at === 2; i++) await all('bash -s < clean.sh');
  },
  async siren(g) {
    await g.run('cat contacts.txt');
    await g.run('grep -E "^From|href" inbox/*.eml');
    const nums = (fake) =>
      g.w.inbox.list
        .filter((m) => m.fake === fake)
        .map((m) => m.n)
        .join(' ');
    await g.run(`report ${nums(true)}`);
    await g.run(`keep ${nums(false)}`);
    await g.run('grep Originating inbox/8.eml');
    const from = g.grab(/\[([\d.]+)\]/);
    await g.run('ssh ops@mail01');
    await g.run('sudo grep Login /var/log/mail.log');
    const who = g.grab(new RegExp(`user=<(\\w+)>, [^\\n]*rip=${from},`));
    await g.run(`sudo passwd -l ${who}`);
    await g.run(`sudo pkill -u ${who}`);
    await g.run('sudo tail -5 /var/log/mail.log');
    await g.run(`echo "${g.grab(/client=\[(203[\d.]+)\]/)} REJECT" | sudo tee -a /etc/postfix/client_access.cidr`);
    await g.run('sudo systemctl reload postfix');
    await g.run("sudo sed -i 's/RejectFailures false/RejectFailures true/' /etc/opendmarc.conf");
    await g.run('sudo systemctl restart opendmarc');
  },
  async mimic(g) {
    await g.run('sha256sum -c baseline.sha256');
    await g.run(`answer ${g.grab(/bin\/(\w+): FAILED/)}`);
    await g.run('strings caught/* | sort | uniq -c | sort -rn | head');
    const line = g.grab(/2 ((?:i am|we are) .*)/);
    await g.run(`sed 's/TEXT/${line}/' template.yar > mimic.yar`);
    const sweep = async () => {
      await g.run('yara mimic.yar /usr/local/bin');
      for (const [, n] of g.out.matchAll(/mimic \/usr\/local\/bin\/(\w+)/g))
        await g.run(`sudo cp /var/backups/bin/${n} /usr/local/bin/${n}`);
    };
    for (let i = 0; i < 4 && g.f.at < 3; i++) await sweep();
    await g.run('strings caught/first | grep seal');
    const key = g.grab(/seal key: (\w+)/);
    await g.run(`echo ${g.grab(/seal: ([0-9a-f]+)/)} | xxd -r -p > seal`);
    await g.run(`xortool-xor -r ${key} -f seal`);
    await g.run(`sudo touch ${g.grab(/(\/run\/\S+)/)}`);
    await sweep();
  },
  async ash(g) {
    await g.run('lsblk');
    await g.run('sudo blockdev --setro /dev/sdb');
    await g.run('sudo dd if=/dev/sdb of=copy.dd bs=1M');
    for (let i = 0; i < 3 && g.f.at === 1; i++) await g.run('sudo dd if=/dev/sdb of=copy.dd bs=1M');
    await g.run('sudo pkill -f feed');
    await g.run('fls -r -d -o 2048 copy.dd');
    await g.run(`icat -o 2048 copy.dd ${g.grab(/\* (\d+):\torders/)}`);
    await g.run(`answer ${g.grab(/-- (\w+)/)}`);
    await g.run('sudo pkill -f feed');
    await g.run('fls -r -m / -o 2048 copy.dd | mactime | tail -5');
    await g.run(`answer ${g.grab(/ [.m][.a][.c]b r\S+ .*letters\/(\S+)/)}`);
  },
};

if (BOSSES.length !== TRACKS.length || BOSSES.some((b, i) => b.track !== TRACKS[i]))
  fail('all', 'there must be one boss for every category, in the same order');
for (const b of BOSSES.filter((x) => !only || x.id === only))
  for (const level of Object.keys(PACE)) {
    if (V) console.log(`\n== ${b.name}, ${level}`);
    const g = await fight(b, level, WIN[b.id]),
      r = g.f.result;
    if (!r?.win)
      fail(
        b.id,
        `${level}: a good player did not win (${r ? 'lost by ' + r.why : `stopped in phase ${g.f.at + 1}: ${g.f.text('do')}`}) at ${Math.round(g.f.t)}s`,
      );
    if (!g.hits.includes('react')) fail(b.id, `${level}: it never reacted`);
    if (g.nag.length) fail(b.id, `${level}: the coach spoke about right commands: ${g.nag.join(' | ')}`);
    if (level !== 'expert') {
      const s = (await fight(b, level, WIN[b.id], HAND[level] * 1.8)).f;
      if (!s.result?.win)
        fail(
          b.id,
          `${level}: a slow player did not win (${s.result?.why || 'stopped in phase ' + (s.at + 1)} at ${Math.round(s.t)}s)`,
        );
    }
    const idle = await fight(b, level, (x) => x.wait(2000)),
      i = idle.f.result;
    if (!i || i.win) fail(b.id, `${level}: doing nothing does not lose`);
    console.log(
      `${b.name.padEnd(11)} ${level.padEnd(9)} ${r?.win ? `won in ${String(r.secs).padStart(3)}s of ${g.f.limit}, ${String(r.kept).padStart(2)}/${r.of} kept, ${r.grade}` : 'NOT WON'}   idle: lost by ${i?.why} at ${i?.secs}s`,
    );
  }
for (const x of texts) {
  const [id, how] = x.split(/\|(.*)/s),
    P = howParts(how);
  if (V) console.log(id, P);
  if (!P.some((p) => p.cmd)) fail(id, `no command in the how-to: ${how}`);
  if (P.some((p) => !p.cmd && /(^|: )(sudo|ssh|curl|ps|kill|rm|echo|tcpdump|tshark|ip) \S/.test(p.t)))
    fail(id, `a command hides in the prose: ${how}`);
  if (/undefined|\[object/.test(how)) fail(id, how);
}
/* the record book */
{
  const m = new Map(),
    st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) },
    r = (secs, grade) => ({ secs, grade, kept: 5, of: 5 });
  const t = [
    record('x', 'standard', r(100, 'Clean'), st),
    record('x', 'standard', r(120, 'Clean'), st),
    record('x', 'expert', r(200, 'Scarred'), st),
    record('x', 'beginner', r(10, 'Untouched'), st),
  ];
  if (t.join() !== 'true,false,true,false' || records(st).x.wins !== 4 || records(st).x.level !== 'expert')
    fail('records', 'the best run is not kept');
  m.set('bp-bosses', '{broken');
  if (Object.keys(records(st)).length) fail('records', 'a damaged save is not ignored');
}
console.log(bad ? `${bad} problems` : 'All boss fights ok');
process.exit(bad ? 1 : 0);
