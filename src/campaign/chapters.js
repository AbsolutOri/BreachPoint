import { INTRUDER, OLD, HOUR, archivePass, dayOf, has } from './case.js';
import { buildNetwork, IMPLANT, MIRA_KEY, STAGE } from './network.js';
import { deployShut, implantGone, keyShut } from './night.js';

/* The Ninth Night, in eight chapters. A chapter is a mission plus scenes, radio lines, evidence and sometimes a decision. */
export const TITLE = 'The Ninth Night';

export const EVIDENCE = {
  unknown: {
    name: 'A machine nobody listed',
    text: `${OLD} answers on the network. It is not on the client's list, and it refuses every port you try.`,
  },
  jonas: {
    name: "Jonas's note",
    text: 'The deploy password is a word and a year. Jonas asked for it to be kept from Mira.',
  },
  staff: {
    name: 'The staff list',
    text: 'Four people work here. A fifth, Elias Crane in systems, left six weeks ago. Access removed, it says.',
  },
  support: {
    name: 'An account called support',
    text: 'An admin account in the shop that belongs to nobody on the staff list.',
  },
  nights: {
    name: 'Eight logins at 02:17',
    text: `Someone logs in to web01 as deploy at the same minute every night, from ${INTRUDER}.`,
  },
  key: {
    name: "Mira's key in the script",
    text: "The hidden job on web01 sends the orders to files01 with a key that opens Mira's account.",
  },
  note: {
    name: 'A note signed hush',
    text: 'Eight nights are packed and locked. One more pull tonight, then both machines get wiped.',
  },
  relay: {
    name: "Mira's logins come from the wrong place",
    text: `Every night, Mira's account signs in to files01 from ${OLD}, the machine nobody listed.`,
  },
  rota: {
    name: "Mira's rota",
    text: 'Mira was away with no laptop on three of the eight nights. Her account logged in anyway.',
  },
  beacon: { name: 'The script reports home', text: `You left the script running. Each night it reports to ${OLD}.` },
  vpn: {
    name: 'A login from someone who left',
    text: `The day before it began, ecrane opened a VPN session from ${INTRUDER}, the intruder's address.`,
  },
  ticket: {
    name: 'A ticket closed by its own subject',
    text: 'The ticket to remove Elias Crane and switch off old01 was marked done. Elias Crane marked it.',
  },
  statement: {
    name: "Mira's statement",
    text: 'Mira kept her access and helped. The sync key was made by systems, years ago. She never held a copy.',
  },
  reuse: { name: 'One password, two names', text: "The support account's password also opens ecrane on old01." },
  draft: { name: 'A letter to the buyer', text: 'Nine nights for one price, signed E.C.' },
};
export const SUSPECTS = [
  {
    id: 'jonas',
    name: 'Jonas',
    role: 'Developer',
    why: 'Owns the deploy account. Kept the password simple and hid it from Mira.',
  },
  {
    id: 'mira',
    name: 'Mira',
    role: 'File server',
    why: 'Her account received the orders on every one of the eight nights.',
  },
  { id: 'nora', name: 'Nora', role: 'Customer care', why: 'Covers for Mira. Knows the customers behind the orders.' },
  {
    id: 'elias',
    name: 'Elias Crane',
    role: 'Systems, left six weeks ago',
    why: 'Ran the systems, including one that is still switched on.',
  },
];
export const CULPRIT = 'elias';
const PROOF = ['vpn', 'ticket', 'reuse', 'draft'];
/* three pieces of evidence and a name */
export function verdict(c, who, picks) {
  const strong = picks.filter((x) => PROOF.includes(x)).length,
    n = c.night || { lost: [] };
  if (who !== CULPRIT) return { ending: 'wrong', strong };
  return { ending: strong >= 2 && !n.lost.length && !n.shopDown && !c.wrong ? 'clean' : 'scarred', strong };
}

const keep = (net, path, text, mode = 0o644) => {
  const u = net.me.kind === 'you' && net.me.users.learner ? 'learner' : 'analyst',
    p = net.me.users[u].home + '/' + path;
  if (!net.me.fs.get(p)) net.me.fs.put(p, text, { owner: u, group: u, mode });
};
const staff = (c) =>
  `TAYRI GEAR, people with a shop account\n\nadmin    shared, kept by Mira\nnora     Nora, customer care\njonas    Jonas, developer\n\nMira runs the file server and has no shop account.\nElias Crane (systems) left on ${dayOf(c, 42)}. Access removed.\n`;
const scope = `SCOPE OF WORK\n\nClient    Tayri Gear\nAllowed   10.10.10.0/24, every machine in it that belongs to Tayri Gear\n\nMachines we know about\n  10.10.10.20   web01     the shop\n  10.10.10.30   files01   shared files\n  10.10.10.40   db01      database\n\nIf you find one of ours that is not on this list, it is in scope too.\n`;

/* build(w) returns { entry, net }. `c` is the case file. */
export const CHAPTERS = [
  (c) => ({
    id: 'camp-1',
    title: 'The list',
    level: 2,
    time: 10,
    practice: ['recon-1'],
    place: 'Tayri Gear network, from outside',
    intro: [
      'Tayri Gear sells rope and stoves. For eight nights, their shop has gone slow at the same minute.',
      'They think it is the backups. I watched the traffic. It is not the backups.',
      'They signed the papers this morning, so you may look, and you may touch. Only inside their network.',
      'Begin with what they believe they own. Then find out what is really there.',
    ],
    brief:
      'Tayri Gear hired you to test their network. The rules and their list of machines are in `~/case/scope.txt`.\n\nFind out what really answers in their range, and compare it with the list. Then see what the shop gives away for free.',
    goal: 'Read `~/case/scope.txt`. Map `10.10.10.0/24`, find the machine that is not on their list, and find what the shop left lying in the open. Save the address of the extra machine in `~/case/unknown.txt`.',
    must: [4],
    build(w) {
      const net = buildNetwork(w, c);
      keep(net, 'case/scope.txt', scope);
      net.live();
      return { entry: { host: 'tayri', user: 'learner' }, net };
    },
    steps: [
      {
        do: 'Read the rules of the job in ~/case/scope.txt.',
        hint: 'cat ~/case/scope.txt',
        check: (p) => p.out(/SCOPE OF WORK/),
      },
      {
        do: 'Find every machine that answers in 10.10.10.0/24.',
        hint: 'nmap -sn 10.10.10.0/24',
        check: (p) => p.out(/10\.10\.10\.77/, /nmap/),
        say: 'Four machines. Their list has three.',
      },
      {
        do: 'One address is not on their list. Scan it.',
        hint: 'nmap 10.10.10.77 shows every port as filtered: something drops your packets before they arrive.',
        check: (p) => p.out(/10\.10\.10\.77[\s\S]*filtered/, /nmap/),
        say: 'It hears you and says nothing. A machine that quiet was told to be. Leave it for now.',
      },
      {
        do: 'Look at the shop. Its robots.txt names a folder it wants kept out of sight. Read the notes in there.',
        hint: 'curl http://shop.tayri.lab/robots.txt, then: curl http://shop.tayri.lab/backup/notes.txt',
        check: (p) => p.out(/a word and the/),
        say: 'Jonas means well. That sentence is worth more to a thief than a crowbar.',
      },
      {
        do: 'Write the address of the extra machine to ~/case/unknown.txt. Your case folder comes with you to the next chapter.',
        hint: 'echo 10.10.10.77 > ~/case/unknown.txt',
        check: (p) => p.file('tayri', '/home/learner/case/unknown.txt', /10\.10\.10\.77/),
      },
    ],
    finds: [
      { id: 'unknown', check: (p) => p.out(/10\.10\.10\.77[\s\S]*filtered/, /nmap/) },
      { id: 'jonas', check: (p) => p.out(/a word and the/) },
    ],
    outro: [
      'A machine they forgot, and a password they are embarrassed about.',
      'Keep both. We are not the first to find them.',
    ],
  }),

  (c) => ({
    id: 'camp-2',
    title: 'One name too many',
    level: 3,
    time: 15,
    practice: ['web-sqli'],
    place: 'The shop, shop.tayri.lab',
    intro: [
      'The shop knows its users by name. So should we.',
      'The client sent a staff list. I put it in your case folder.',
      'Get the shop to show you its own list. Then lay one beside the other.',
    ],
    brief:
      'The shop pastes whatever you type straight into its database query, so it can be made to answer other questions.\n\nPull the list of accounts out of it and compare it with `~/case/staff.txt`. If an account belongs to nobody, find out what it was used for.',
    goal: 'Get the account list out of `shop.tayri.lab` and compare it with `~/case/staff.txt`. One account belongs to nobody. Get into the shop with it and read what its owner left in the admin area.',
    must: [4],
    build(w) {
      const net = buildNetwork(w, c);
      keep(net, 'case/staff.txt', staff(c));
      net.live();
      return { entry: { host: 'tayri', user: 'learner' }, net };
    },
    steps: [
      {
        do: 'Make the products page break by adding a single quote to the category.',
        hint: `curl -s "http://shop.tayri.lab/products?category=bags'"`,
        check: (p) => p.out(/SQL error/, /curl/),
      },
      {
        do: 'Use UNION SELECT to print the name, password hash and role of every account.',
        hint: `curl -s "http://shop.tayri.lab/products?category=x' UNION SELECT name,password,role FROM users -- -"`,
        check: (p) => p.out(/support[\s\S]*[a-f0-9]{32}/, /union/i),
        say: 'Now count them.',
      },
      {
        do: 'Compare the names with ~/case/staff.txt.',
        hint: 'cat ~/case/staff.txt',
        check: (p) => p.out(/people with a shop account/),
        say: 'support. An admin that nobody hired. Someone was here before you, and made themselves at home.',
      },
      {
        do: 'Crack the password hash of the account that belongs to nobody.',
        hint: 'echo "support:THEHASH" > ~/case/support.hash, then: john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt ~/case/support.hash',
        check: (p) => p.out(new RegExp(c.facts.supportPw), /john|hashcat/),
        say: 'Remember that password. People who break in are people. They reuse them too.',
      },
      {
        do: 'Log in to the shop as support and open the admin page.',
        hint: 'curl -s -i -d "user=support&pass=THEPASSWORD" http://shop.tayri.lab/login shows a session cookie. Then: curl -s -b "session=THECOOKIE" http://shop.tayri.lab/admin',
        check: (p) => p.out(/web01 does the pulling now/),
      },
    ],
    finds: [
      { id: 'staff', check: (p) => p.out(/Elias Crane \(systems\) left/) },
      { id: 'support', check: (p) => p.out(/support[\s\S]*[a-f0-9]{32}/, /union/i) },
    ],
    outro: [
      '02:17, every night. That is not a visitor. That is a routine.',
      'The note says web01 does the work. We need to be inside web01.',
    ],
  }),

  (c) => ({
    id: 'camp-3',
    title: 'Eight nights',
    level: 4,
    time: 18,
    practice: ['creds-1', 'privesc-1'],
    place: 'Inside web01',
    intro: [
      'You have a name from the first day. deploy. You know what its password looks like.',
      'Whoever comes at 02:17 worked that out as well.',
      'Go in the way they went in. Then find what they left behind.',
    ],
    brief:
      'Jonas wrote that the **deploy** password on web01 is a word and a year. That is enough to guess it.\n\nGet in, see who else has been using the account, and find what runs on web01 at 02:17.',
    goal: 'Get into **web01** as **deploy**. Find out who else uses that account, become root, and find what runs at 02:17 and which key it uses to send the orders on.',
    must: [1, 5],
    build(w) {
      const net = buildNetwork(w, c);
      net.live();
      return { entry: { host: 'tayri', user: 'learner' }, net };
    },
    steps: [
      {
        do: 'Guess the deploy password and log in to web01 over SSH.',
        hint: 'hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01, then: ssh deploy@web01',
        check: (p) => p.cmds.some((x) => x.now?.host === 'web01'),
        say: 'You are in. You were loud about it. They were not.',
      },
      {
        do: 'Read the login log and find who else signs in as deploy, and when.',
        hint: `grep "Accepted password for deploy" /var/log/auth.log`,
        check: (p) => p.out(/Accepted password for deploy from 203\.0\.113\.66/),
        say: 'Eight nights, one address, always 02:17. Tonight would be the ninth.',
      },
      {
        do: 'Become root. Check what deploy may run with sudo.',
        hint: 'sudo -l shows find is allowed. Then: sudo find . -maxdepth 0 -exec /bin/bash -p \\;',
        check: (p) => p.cmds.some((x) => x.now?.host === 'web01' && x.now?.user === 'root'),
      },
      {
        do: 'Find the scheduled job that runs at 02:17.',
        hint: 'ls /etc/cron.d, then: cat /etc/cron.d/logrotate-2',
        check: (p) => p.out(/17 2 \* \* \* root/),
        say: 'Named like something boring. That is how you hide in a list.',
      },
      {
        do: 'Read the script it runs.',
        hint: 'cat /root/.cache/.sync',
        check: (p) => p.out(/collect the day, hand it on/),
        say: 'It packs the orders and hands them to files01. To an account called mira.',
      },
      {
        do: 'Read the key it uses to get into files01.',
        hint: 'cat /root/.cache/id_sync',
        check: (p) => p.out(new RegExp(MIRA_KEY)),
      },
    ],
    finds: [
      { id: 'nights', check: (p) => p.out(/Accepted password for deploy from 203\.0\.113\.66/) },
      { id: 'key', check: (p) => p.out(/mira@files01/) },
    ],
    outro: [
      'The key belongs to Mira. I would not decide anything about Mira yet.',
      'I put a copy in your case folder.',
      'That leaves the script. You are root, and nobody is looking.',
    ],
    choice: {
      id: 'implant',
      ask: 'What do you do with the script?',
      options: [
        {
          id: 'pull',
          label: 'Pull it out now',
          text: 'It never runs again. But they will notice, and they will come faster and more careful.',
          reply: 'Gone. They will know by tonight.',
        },
        {
          id: 'watch',
          label: 'Leave it and watch',
          text: 'They suspect nothing, and you may learn where it reports. But it is still there when they return.',
          reply: 'Then we let it talk. Do not forget that it is there.',
        },
      ],
    },
    after(cc) {
      cc.home['case/id_sync'] ??= {
        c: `-----BEGIN OPENSSH PRIVATE KEY-----\n${MIRA_KEY}\n-----END OPENSSH PRIVATE KEY-----\n`,
        m: 0o644,
      };
    },
  }),

  (c) => ({
    id: 'camp-4',
    title: "Mira's door",
    level: 3,
    time: 14,
    practice: ['privesc-1'],
    place: 'files01, the file server',
    intro: [
      'The orders leave web01 and arrive on files01. You have the key they arrive with.',
      'Use it. See what is waiting on the other side.',
      'And look at Mira properly while you are in there. Keys do not have hands.',
    ],
    brief:
      'The key from web01 is in your case folder as `~/case/id_sync`. It opens the account **mira** on **files01**.\n\nFind the stolen orders, find out who has been using this account, and bring one of the archives home.',
    goal: 'Use `~/case/id_sync` to get into **files01** as **mira**. Find where the stolen orders are kept and where the nightly logins come from. Copy `orders-n8.enc` into `~/case/`.',
    must: [3, 4],
    build(w) {
      const net = buildNetwork(w, c);
      net.live();
      return { entry: { host: 'tayri', user: 'learner' }, net };
    },
    steps: [
      {
        do: 'SSH ignores a private key that others can read. Fix its permissions, then log in to files01 as mira.',
        hint: 'chmod 600 ~/case/id_sync, then: ssh -i ~/case/id_sync mira@files01',
        check: (p) => p.cmds.some((x) => x.now?.host === 'files01'),
      },
      {
        do: 'Find the hidden folder where the orders are collected.',
        hint: 'ls -la /srv/share, then: ls -la /srv/share/.stage',
        check: (p) => p.out(/orders-n8\.enc/),
        say: 'Locked. Whoever did this does not trust their own hiding place.',
      },
      {
        do: 'Read the note next to the archives.',
        hint: 'cat /srv/share/.stage/note.txt',
        check: (p) => p.out(/last pull tonight/),
        say: 'Tonight, and then they wipe both machines. So we have until 02:17.',
      },
      {
        do: 'Check where the nightly logins to this account come from.',
        hint: `grep "Accepted publickey for mira" /var/log/auth.log`,
        check: (p) => p.out(/Accepted publickey for mira from 10\.10\.10\.77/),
        say: 'There it is again. The machine nobody listed. Mira sits at .41. Someone else sits at .77.',
      },
      {
        do: 'Bring one archive home: copy orders-n8.enc into your own ~/case folder.',
        hint: 'exit, then: scp -i ~/case/id_sync mira@files01:/srv/share/.stage/orders-n8.enc ~/case/',
        check: (p) => p.file('tayri', '/home/learner/case/orders-n8.enc', /\S{40}/),
      },
    ],
    finds: [
      { id: 'note', check: (p) => p.out(/last pull tonight/) },
      { id: 'relay', check: (p) => p.out(/Accepted publickey for mira from 10\.10\.10\.77/) },
      { id: 'rota', check: (p) => p.out(/MIRA AWAY/) },
    ],
    outro: [
      'You broke in well. Now you stop.',
      'I have told the client. They gave you a chair in their operations room, and every log they have.',
      'From here you are on the other side of the glass.',
    ],
    after(cc) {
      cc.home['case/orders-n8.enc'] ??= { c: cc.facts.archives[8], m: 0o644 };
      if (cc.home['case/id_sync']) cc.home['case/id_sync'].m = 0o600;
    },
  }),

  (c) => ({
    id: 'camp-5',
    title: 'The other side of the glass',
    level: 3,
    time: 15,
    practice: ['def-hunt'],
    siem: true,
    place: 'Operations room',
    intro: [
      'Every machine you walked through wrote down that you were there. It wrote them down as well.',
      'You have one address from web01 and one from files01. Ask the logs what else those two have done.',
      'Somebody opened the first door. Find the night before the first night.',
    ],
    brief:
      'You now sit in the **operations room** with the logs of every machine. The log search is on workspace 2.\n\nTwo addresses matter: `203.0.113.66`, which visits web01, and `10.10.10.77`, the machine nobody listed. Follow both back to where it started. Old tickets are in `~/tickets`.',
    goal: 'Use the log search to follow `203.0.113.66` and `10.10.10.77` back to the day before the first night. Find whose account opened the door, then find out in `~/tickets` why that account still worked.',
    must: [2, 3],
    build(w) {
      const net = buildNetwork(w, c, { seat: 'analyst' });
      const t = c.facts.ticket,
        put = (n, s) => net.me.fs.put(`/home/analyst/tickets/${n}`, s, { owner: 'analyst', group: 'analyst' });
      net.me.fs.mkdirp('/home/analyst/tickets', { owner: 'analyst', group: 'analyst' });
      put(
        `${t}-offboarding.txt`,
        `TICKET ${t}\nOpened by   Nora, ${dayOf(c, 42)}\n\nElias Crane has left. Please:\n  1. disable the account ecrane everywhere, VPN included\n  2. switch off old01 (${OLD}), nothing uses it any more\n\nStatus      closed, "all done"\nClosed by   ecrane\n`,
      );
      put(
        `${t + 12}-printer.txt`,
        `TICKET ${t + 12}\nOpened by   Nora\n\nThe printer is on fire again. Not a figure of speech.\n\nStatus      closed\nClosed by   mira\n`,
      );
      put(
        `${t + 19}-slow-shop.txt`,
        `TICKET ${t + 19}\nOpened by   Jonas\n\nShop is slow for a few minutes around 02:15 at night. Probably backups.\n\nStatus      closed, "probably backups"\nClosed by   jonas\n`,
      );
      net.live();
      return { entry: { host: 'soc', user: 'analyst' }, net };
    },
    onLogQuery(q, r, p) {
      const saw = (fn) => r.hits.some(fn);
      if (/203\.0\.113\.66|ssh_ok/.test(q) && saw((e) => e.ip === INTRUDER && e.type === 'ssh_ok'))
        p.marks.intruder = true;
      if (/mira|10\.10\.10\.77/.test(q) && saw((e) => e.ip === OLD && e.user === 'mira')) p.marks.mira = true;
      if (q && r.hits.length < 60 && !r.groups && saw((e) => e.type === 'vpn')) p.marks.vpn = true;
      if (q && saw((e) => e.type === 'beacon')) p.marks.beacon = true;
    },
    steps: [
      {
        do: 'In the log search, find the successful logins from the address that visits web01.',
        hint: 'On workspace 2, search: type:ssh_ok ip:203.0.113.66',
        check: (p) => p.marks.intruder,
      },
      {
        do: "See which addresses Mira's account has logged in from.",
        hint: 'Search: type:ssh_ok user:mira | count by ip',
        check: (p) => p.marks.mira,
        say: 'Two addresses, one name. One of them is Mira.',
      },
      {
        do: 'Now find what that outside address did on the day before the first night. Look past the deploy logins.',
        hint: 'Search: ip:203.0.113.66 -user:deploy',
        check: (p) => p.marks.vpn,
        say: 'ecrane. That name is on the staff list, under people who are gone.',
      },
      {
        do: 'Find out in ~/tickets why that account still works.',
        hint: 'grep -r ecrane ~/tickets, then cat the ticket that mentions it',
        check: (p) => p.out(/Closed by\s+ecrane/),
        say: 'He was asked to remove himself. He said he had.',
      },
    ],
    finds: [
      { id: 'vpn', check: (p) => p.marks.vpn },
      { id: 'ticket', check: (p) => p.out(/Closed by\s+ecrane/) },
      ...(c.choices.implant === 'watch' ? [{ id: 'beacon', check: (p) => p.marks.beacon }] : []),
      ...(has(c, 'relay') ? [] : [{ id: 'relay', check: (p) => p.marks.mira }]),
    ],
    outro: [
      'A login is not a person. Not yet. You learned that from Mira.',
      'And Mira is the problem now. The stolen key opens her account, and she is asleep.',
    ],
    choice: {
      id: 'mira',
      ask: "What do you do about Mira's account?",
      options: [
        {
          id: 'lock',
          label: 'Shut her out now',
          text: 'The stolen key stops working before tonight. So does everything Mira could have helped you with.',
          reply: 'Done. One way in fewer. She will not thank you.',
        },
        {
          id: 'call',
          label: 'Call her first',
          text: 'She keeps her access and tells you what she knows. But the key still works, and closing it is on you tonight.',
          reply: 'She picked up on the second ring. She is angry, and not at you.',
        },
      ],
    },
    after(cc) {
      if (cc.choices.mira === 'call' && !has(cc, 'statement')) cc.evidence.push('statement');
    },
  }),

  (c) => {
    const watch = c.choices.implant !== 'pull',
      key = c.choices.mira !== 'lock';
    const steps = [
      {
        do: "Shut Jonas's account as a way into web01. Blocking one address will not be enough.",
        hint: 'ssh ops@web01, then: sudo usermod -L deploy',
        check: (p) => !!deployShut(p.w.hosts.web01, c),
        say: 'Good. That one stays shut, whatever address they use.',
      },
      watch && {
        do: 'Remove the script you left running on web01.',
        hint: `ssh ops@web01, then: sudo rm ${IMPLANT}`,
        check: (p) => implantGone(p.w.hosts.web01),
        say: 'It told us what it knew. Good riddance.',
      },
      key && {
        do: "Stop the stolen key from opening Mira's account on files01.",
        hint: `ssh ops@files01, then: sudo sed -i '/KEY-mira-sync/d' /home/mira/.ssh/authorized_keys`,
        check: (p) => keyShut(p.w.hosts.files01),
        say: 'files01 no longer knows that key.',
      },
      {
        do: 'Keep the shop open and hold until they give up.',
        hint: 'Watch the alerts. If they get in, find the session with: ps aux, then: sudo kill PID',
        check: (p) => !!p.w.data.night?.over,
      },
    ].filter(Boolean);
    return {
      id: 'camp-6',
      title: '02:17',
      level: 4,
      time: 8,
      practice: ['def-harden'],
      live: true,
      siem: true,
      place: 'Operations room, the ninth night',
      intro: [
        'It is nearly time.',
        watch
          ? 'Their script is still on web01, where you left it.'
          : 'They know you pulled their script. They will be early.',
        key
          ? 'The stolen key still opens files01.'
          : 'The stolen key is dead. That is one door you do not have to hold.',
        'Shut what is open. Do not switch off the shop. It is the busiest week of their year.',
        'If you lose something, we go on. This does not end tonight either way.',
      ],
      brief: `The intruder returns when the clock runs out. Your account on every machine is **ops**, and your key is already in place: \`ssh ops@web01\`, \`ssh ops@files01\`.\n\nClose each way in before they use it. The shop on web01 has to stay open for customers, so cutting that machine off is not an answer.`,
      goal: `Hold **web01** and **files01** until the intruder gives up. Your account is **ops** on both. The shop has to stay open.`,
      must: [steps.length - 1],
      steps,
      build(w) {
        const net = buildNetwork(w, c, { seat: 'analyst' });
        net.live();
        return { entry: { host: 'soc', user: 'analyst' }, net };
      },
      finds: [],
      outro: (cc) =>
        cc.night.lost.length
          ? [
              'They got through. Look at it, and remember what it looked like.',
              cc.night.lost.includes('files')
                ? 'Eight nights of orders are gone. We cannot take that back.'
                : 'The ninth night is gone. We cannot take that back.',
              'We can still take the name.',
            ]
          : cc.night.shopDown
            ? [
                'Nothing left the building. Nothing got in either, for a while. The shop was dark too long.',
                'They hung up. And when they did, they went quiet on .77 as well.',
              ]
            : [
                'Nothing left the building.',
                'They hung up. And when they did, they went quiet on .77 as well.',
                'So let us go and see who lives there.',
              ],
    };
  },

  (c) => ({
    id: 'camp-7',
    title: 'The machine nobody switched off',
    level: 4,
    time: 15,
    practice: ['creds-1'],
    place: `old01, ${OLD}`,
    intro: [
      'old01. It should have been switched off six weeks ago.',
      'It dropped every packet you sent on the first day. But the stolen logins went from there to files01, so those two talk.',
      'It belongs to Tayri Gear, so it is in scope. Go through files01, and knock from the inside.',
    ],
    brief: `**old01** (\`${OLD}\`) only accepts connections from files01, so you go through files01. Your own key now works there: \`ssh ops@files01\`.\n\nYou know whose machine this was, and you have already cracked one of the intruder's passwords. Back home, the archive you took is still locked. The note on files01 said how: the shop password, a dash, and the hour as 4 digits.`,
    goal: `Get into **old01** (\`${OLD}\`), which only listens to files01. Your account on files01 is **ops**. Find out who uses it, then open \`~/case/orders-n8.enc\` on your own machine. The note on files01 said how it is locked.`,
    must: [2, 4],
    build(w) {
      const net = buildNetwork(w, c, { ops: true, scars: true });
      keep(net, 'case/orders-n8.enc', c.facts.archives[8]);
      net.live();
      return { entry: { host: 'tayri', user: 'learner' }, net };
    },
    steps: [
      {
        do: 'Log in to files01 with your own key, as ops.',
        hint: 'ssh ops@files01',
        check: (p) => p.cmds.some((x) => x.now?.host === 'files01'),
      },
      {
        do: 'From files01, log in to old01. The ticket named the account. You already have the password.',
        hint: `ssh ecrane@${OLD}, with the password you cracked for the support account in the shop`,
        check: (p) => p.cmds.some((x) => x.now?.host === 'old01'),
        say: 'The password you cracked on the second day. Same hands, both doors.',
      },
      {
        do: 'Find the hidden folder in the home directory and read the log.',
        hint: 'ls -la, then: cat ~/.hush/log.txt',
        check: (p) => p.out(/support on the shop is me/),
        say: 'Jonas was careless. Mira was useful. That is all they were.',
      },
      {
        do: 'Read the draft next to it.',
        hint: 'cat ~/.hush/draft.txt',
        check: (p) => p.out(/To: the buyer/),
        say: 'He was right about the machine. He was right three times. It does not make this his to sell.',
      },
      {
        do: 'Go home and unlock the archive you copied from files01. Its password is the shop one, a dash, and the hour.',
        hint: `exit twice, then: openssl enc -d -aes-256-cbc -pbkdf2 -a -in ~/case/orders-n8.enc -pass pass:THEPASSWORD-${HOUR}`,
        check: (p) => p.out(/# pulled night \d/, /openssl/),
      },
    ],
    finds: [
      { id: 'reuse', check: (p) => p.cmds.some((x) => x.now?.host === 'old01') },
      { id: 'draft', check: (p) => p.out(/To: the buyer/) },
    ],
    outro: [
      'Real names. Real cards. That is what was in the box.',
      'You have everything you need. Do not hand it over with the doors still open.',
    ],
  }),

  (c) => {
    const n = c.night || { lost: [], closed: {} },
      d = n.closed;
    const steps = [
      (!d.deploy || d.deploy === 'firewall') && {
        do: 'web01: the deploy password is still known to the intruder. Lock the account.',
        hint: 'ssh ops@web01, then: sudo usermod -L deploy',
        check: (p) => {
          const k = deployShut(p.w.hosts.web01, c);
          return !!k && k !== 'firewall' && k !== 'sudo';
        },
      },
      d.deploy !== 'sudo' && {
        do: 'web01: deploy may still run find as root. Take that line out of /etc/sudoers.',
        hint: `ssh ops@web01, then: sudo sed -i '/usr.bin.find/d' /etc/sudoers`,
        check: (p) => !/^deploy .*find/m.test(p.w.hosts.web01.fs.read('/etc/sudoers')),
      },
      n.lost.includes('web') && {
        do: 'web01: the intruder left an account with root power. Delete it.',
        hint: 'cat /etc/passwd shows support with user number 0. Then: sudo userdel support',
        check: (p) => !p.w.hosts.web01.users.support,
      },
      c.choices.implant !== 'pull' &&
        !d.implant && {
          do: 'web01: the script that runs at 02:17 is still there. Remove it.',
          hint: `sudo rm ${IMPLANT}`,
          check: (p) => implantGone(p.w.hosts.web01),
        },
      c.choices.mira !== 'lock' &&
        !d.key && {
          do: "files01: the stolen key still opens Mira's account. Remove it.",
          hint: `ssh ops@files01, then: sudo sed -i '/KEY-mira-sync/d' /home/mira/.ssh/authorized_keys`,
          check: (p) => keyShut(p.w.hosts.files01),
        },
      {
        do: 'files01: delete the stolen archives from the hidden folder. Your copy is the evidence.',
        hint: `ssh ops@files01, then: sudo rm -r ${STAGE}`,
        check: (p) => !p.w.hosts.files01.fs.walk(STAGE).some((x) => x.endsWith('.enc')),
      },
      {
        do: 'old01: cut the forgotten machine off the network from your console.',
        hint: 'exit back to your console, then: sudo isolate old01',
        check: (p) => !!p.w.hosts.old01.isolated,
        say: 'Six weeks late.',
      },
    ].filter(Boolean);
    return {
      id: 'camp-8',
      title: 'The name',
      level: 3,
      time: 12,
      practice: ['def-webfix'],
      siem: true,
      final: true,
      place: 'Operations room, morning',
      intro: [
        'It is light outside. The client wants a name.',
        'First, the doors. Everything the intruder used, and everything you left open last night.',
        'Then you will tell me who it was, and show me how you know.',
      ],
      brief:
        'Clean up before you report. Your account on every machine is **ops**.\n\nClose what is still open after last night, on **web01**, **files01** and **old01**. When it is done, you name the intruder.',
      goal: 'Close every way in that the intruder used on **web01** and **files01**, remove what was left behind, and cut **old01** off the network. Your account is **ops**.',
      must: steps.map((_, i) => i),
      steps,
      build(w) {
        const net = buildNetwork(w, c, { seat: 'analyst', ops: true, scars: true });
        net.live();
        return { entry: { host: 'soc', user: 'analyst' }, net };
      },
      finds: [],
      outro: [
        'The doors are shut. Sit down.',
        'Four people could have done this. Give me one name, and three things that prove it.',
      ],
    };
  },
];

export const ENDINGS = {
  clean: {
    title: 'Nothing left the building',
    lines: [
      'Elias Crane. Yes.',
      'Your proof stands on its own. They will pick him up before lunch.',
      'The orders are safe, the shop never closed, and a machine that should have been switched off six weeks ago is finally dark.',
      'He warned them three times and nobody wrote it down. Put that in the report too.',
      'You did this properly. I will not need to watch this network tonight.',
    ],
  },
  scarred: { title: 'The right name, and a bill' },
};
export function endingLines(c, v) {
  if (v.ending === 'clean') return ENDINGS.clean.lines;
  if (v.ending === 'scarred') {
    const L = ['Elias Crane. Yes.'],
      n = c.night || { lost: [] };
    if (v.strong < 2)
      L.push(
        'But your proof is thin. A good lawyer walks him out by the evening. The name was right. The case was not.',
      );
    if (n.lost.includes('files'))
      L.push('Eight nights of orders reached the buyer. Tayri Gear is calling every customer today, one by one.');
    else if (n.lost.includes('web'))
      L.push('The last night of orders reached the buyer. Tayri Gear is calling those customers today.');
    if (c.wrong)
      L.push('You gave me an innocent name first. The client heard it. That person will not forget it either.');
    if (n.shopDown) L.push('And the shop was dark in the busiest week of the year. They will remember that part.');
    L.push(
      'He warned them three times and nobody wrote it down. Put that in the report too.',
      'It is over. It could have cost less. You know where.',
    );
    return L;
  }
  return [];
}
export const wrongLines = {
  jonas: [
    'Jonas kept a bad password and told the wrong person about it. That is a mistake, not a crime.',
    'Whoever came at 02:17 was not in the building. Jonas was, every morning, at his own desk.',
    'Look again.',
  ],
  mira: [
    "It was Mira's account. It was never Mira.",
    'Her name came from one machine, and she sits at another. You saw both addresses.',
    'Someone wanted you to say that name. Look again.',
  ],
  nora: [
    'Nora opened the ticket that would have prevented all of this.',
    'You have nothing on Nora. You know that. Look again.',
  ],
};
