import { soc, opsUser, opsSudo, strong } from '../engine/kit.js';
import {
  addInbox,
  addMail,
  compose,
  deliver,
  mailHost,
  mailLogin,
  orderLog,
  sortedRows,
  takes,
} from '../engine/mail.js';
import { pick, rand } from '../engine/util.js';

const STAFF = ['ada', 'bo', 'dana', 'ines', 'marek', 'oleg', 'priya', 'sam', 'tove', 'yusuf'],
  LAB = 'tayri.lab',
  VOICE = `security@${LAB}`,
  cap = (n) => n[0].toUpperCase() + n.slice(1);
const server = (f) => f.w.hosts.mail01;
const inside = (f) => {
  const h = server(f),
    u = h.users[f.s.voice];
  return !!u && !u.locked && u.pass === f.s.pass;
};
const session = (f) => server(f).procs.some((p) => p.user === f.s.voice);
/* every message it sends as the security desk comes from the address it uses at the moment */
const sing = (f) =>
  deliver(f.w, server(f), { ip: f.s.ip, from: VOICE, to: pick(f.standing().length ? f.standing() : f.units).id });
const gone = (f, text) => {
  const u = pick(f.standing());
  if (u) f.lose(u, text(u.label));
};

const message = (w, { ip, host, minutes = 5, ...m }) => {
  const t = Date.now() - minutes * 60000;
  return compose({
    to: `Staff <staff@${LAB}>`,
    t,
    route: [{ from: host, name: host, ip, by: `mail01.${LAB}`, t: t + 1500 }],
    ...m,
  });
};
const held = (s) => {
  const fake = { ip: s.ip, fake: true },
    good = { fake: false };
  return [
    {
      ...fake,
      host: 'mail.paydesk-service.example',
      from: 'Paydesk <no-reply@paydesk-service.example>',
      subject: 'Your payslip is ready',
      text: 'The payslip for last month is ready.\n\n[Open the payslip](https://paydesk-service.example/documents)',
    },
    {
      ...fake,
      host: 'tayri.lab.door-plan.example',
      from: `Front desk <desk@${LAB}>`,
      returnPath: 'desk@door-plan.example',
      subject: 'New door codes from Monday',
      text: `The door codes change on Monday. Get yours with your work password: [https://intranet.tayri.lab/doors](https://intranet.tayri.lab.door-plan.example/doors)`,
    },
    {
      ...fake,
      host: 'web.quickpost.example',
      from: 'Rhea Sand <rhea.sand@quickpost.example>',
      subject: 'Small favor',
      text: 'I am travelling and locked out. Send me the number of the company card, please. I need it within the hour.\n\nRhea',
    },
    {
      ...fake,
      host: 'track.swiftcrate.parcel-stop.example',
      from: 'Swiftcrate <noreply@track.swiftcrate.parcel-stop.example>',
      subject: 'Delivery at 14:00',
      text: '[Confirm the delivery](https://track.swiftcrate.parcel-stop.example/77)\n\nThere is nothing to pay.',
    },
    {
      ...good,
      ip: '198.51.100.44',
      host: 'mail.paydesk.example',
      from: 'Paydesk <no-reply@paydesk.example>',
      subject: 'ACTION REQUIRED: confirm your address',
      text: 'We need your current address for the yearly statement.\n\n[Sign in to Paydesk](https://paydesk.example/address)',
    },
    {
      ...good,
      ip: '10.10.20.31',
      host: `desk-rhea.${LAB}`,
      from: `Rhea Sand <rhea@${LAB}>`,
      subject: 'Call me back, quickly',
      text: 'The bank is asking about the offer. Call me before you answer them, whatever they say.\n\nRhea',
    },
    {
      ...good,
      ip: '198.51.100.31',
      host: 'out.swiftcrate.example',
      from: 'Swiftcrate <noreply@track.swiftcrate.example>',
      subject: 'We could not deliver your parcel',
      text: 'Nobody was at the door. We will try again tomorrow, or you can choose [another day](https://track.swiftcrate.example/4502-11).',
    },
  ]
    .map((m) => [Math.random(), m])
    .sort((a, b) => a[0] - b[0])
    .map((p) => p[1]);
};

export const SIREN = {
  id: 'siren',
  track: 'Phishing',
  name: 'Siren',
  line: 'It sounds like someone you trust.',
  limit: 600,
  floor: 3,
  unit: 'colleagues safe',
  time: 9,
  brief: [
    'Ten colleagues, and one voice that calls them by name.',
    'Siren never breaks in. It writes as the payroll office, as the boss, and in the end as you. Whoever believes it is lost.',
    'Silence it one voice at a time, and let the real messages through.',
  ],
  goal: 'First sort the held messages with `report NUMBER` and `keep NUMBER`. Then find the colleague whose mailbox Siren has taken and lock it out on **mail01** (`ssh ops@mail01`). Last, stop the mail it sends in the name of `security@tayri.lab`, whatever address it comes from. Normal mail has to keep flowing.',
  win: 'The line is quiet. Everybody you hear now is real.',
  lose: {
    units: 'They all answered. None of them was talking to you.',
    time: 'You are still sorting. It is already on the phone with the next one.',
  },
  build(w, f) {
    const s = f.s;
    s.ip = `203.0.113.${rand(20, 220)}`;
    s.voice = pick(STAFF);
    s.pass = strong();
    s.trip = pick(STAFF.filter((n) => n !== s.voice));
    s.home = `192.0.2.${rand(20, 220)}`;
    w.routes['192.0.2'] = ['10.10.10'];
    w.zone = {
      [LAB]: [
        ['MX', `10 mail01.${LAB}`],
        ['TXT', 'v=spf1 ip4:10.10.10.26 -all'],
      ],
      [`_dmarc.${LAB}`]: [['TXT', 'v=DMARC1; p=reject']],
    };
    soc(w, {
      files: {
        '/home/analyst/contacts.txt': {
          c: `Ourselves   tayri.lab              the intranet is intranet.tayri.lab\nParcels     swiftcrate.example     tracking is at track.swiftcrate.example\nPayslips    paydesk.example\n\nRhea Sand runs the company and writes from rhea@tayri.lab.\n`,
          owner: 'analyst',
          group: 'analyst',
        },
      },
    });
    const h = mailHost(w, {
      name: 'mail01',
      ips: ['10.10.10.26', '10.10.20.26'],
      dns: [`mail01.${LAB}`],
      rejects: false,
      users: {
        ...opsUser,
        ...Object.fromEntries(
          STAFF.map((n) => [n, { pass: n === s.voice ? s.pass : strong(), shell: '/usr/sbin/nologin' }]),
        ),
      },
      sudoers: opsSudo,
    });
    const now = Date.now();
    STAFF.forEach((n, i) => mailLogin(w, h, n, `10.10.20.${40 + i}`, now - (90 - i * 3) * 60000));
    mailLogin(w, h, s.trip, '198.51.100.77', now - 21 * 60000);
    mailLogin(w, h, s.voice, s.home, now - 12 * 60000);
    orderLog(w, h);
    h.proc(s.voice, `dovecot/imap [${s.voice} ${s.home}]`);
    h.proc(s.trip, `dovecot/imap [${s.trip} 198.51.100.77]`);
    addInbox(
      w,
      w.hosts.soc,
      'analyst',
      held(s).map(({ fake, ...m }, i) => ({ fake, raw: message(w, { ...m, minutes: 30 - i * 3 }) })),
      { sort: true },
    );
    return { entry: { host: 'soc', user: 'analyst' }, units: STAFF.map((n) => ({ id: n, label: cap(n) })) };
  },
  on(f, e) {
    const s = f.s;
    if (e.type === 'mail' && e.verdict && f.at === 0) {
      const m = f.w.inbox.list[e.n - 1];
      if (m.fake && e.verdict === 'keep')
        gone(f, (n) => `You let message ${m.n} through. ${n} believed every word of it.`);
      if (!m.fake && e.verdict === 'report')
        f.fine(15, `Message ${m.n} was real. Somebody is waiting for an answer, and Siren enjoys that.`);
    }
    if (e.type === 'user' && e.host === 'mail01' && f.at === 1 && STAFF.includes(e.user) && e.user !== s.voice)
      f.fine(15, `${cap(e.user)} did nothing wrong, and cannot work now.`);
  },
  tick(f, dt) {
    const s = f.s,
      h = server(f);
    if (!takes(f.w, h, { ip: '198.51.100.44', from: 'no-reply@paydesk.example' }).ok) {
      if (f.every('mute', 14, dt))
        f.fine(
          12,
          s.mute ? 'Real mail still does not get in.' : 'Real mail does not get in any more. That suits Siren.',
        );
      s.mute = true;
    } else f.rest('mute');
    if (f.over) return;
    if (f.at === 0 && f.every('wait', 58, dt))
      gone(f, (n) => `${n} did not want to wait for you, and answered one of the held messages.`);
    if (f.at === 1 && (inside(f) || session(f)) && f.every('call', 44, dt))
      gone(f, (n) => `${n} got a message from a colleague, answered it, and is gone. It came from a real mailbox.`);
    if (f.at >= 2 && f.every('sing', 34, dt)) {
      if (f.at === 3) s.ip = `192.0.2.${rand(20, 220)}`;
      if (sing(f).ok)
        gone(f, (n) => `${n} did what the security desk asked. The security desk is you, and you never asked.`);
    }
  },
  phases: [
    {
      do: 'Seven messages are held back, and your colleagues are waiting. They are in the **Mail** window (**Alt+2**). Look at each address and link, then `report` the fake ones and `keep` the real ones. `contacts.txt` shows who you work with.',
      how: 'cat contacts.txt   then   grep -E "^From|href" inbox/*.eml   then   report NUMBER   or   keep NUMBER',
      done: (f) => sortedRows(f.w).every((r) => r[0]),
      land: 'It cannot pretend from outside any more.',
    },
    {
      do: 'The next message really comes from a **colleague**: Siren is sitting in a real mailbox. Compare the address in the new message with the logins on **mail01**, then lock that account and end its session.',
      how: 'grep Originating inbox/8.eml   then   ssh ops@mail01   then   sudo grep Login /var/log/mail.log   then   sudo passwd -l NAME   then   sudo pkill -u NAME',
      start: (f) => {
        const s = f.s;
        f.rest('call', 6);
        addMail(f.w, {
          fake: true,
          verdict: 'report',
          raw: message(f.w, {
            ip: '10.10.10.26',
            host: `mail01.${LAB}`,
            minutes: 0,
            origin: s.home,
            from: `A colleague <staff@${LAB}>`,
            returnPath: `staff@${LAB}`,
            subject: 'Can you look at this for me?',
            text: 'You know my voice. You know how I write. I only need your password for a minute.',
          }),
        });
        f.react('It has stopped pretending. Message 8 was written in the mailbox of somebody you know.');
      },
      done: (f) => !inside(f) && !session(f),
      land: 'The mailbox is quiet. Its owner is upset, and safe.',
    },
    {
      do: 'Now it writes as **you**, the security desk. The mail log shows which address delivers those messages. Block it in `/etc/postfix/client_access.cidr` and reload postfix.',
      how: 'sudo tail -5 /var/log/mail.log   shows client=[ADDRESS]. Then   echo "ADDRESS REJECT" | sudo tee -a /etc/postfix/client_access.cidr   then   sudo systemctl reload postfix',
      start: (f) => {
        f.rest('sing', 12);
        for (let i = 0; i < 3; i++) sing(f);
        f.react('Three colleagues have just received a message from the security desk. You did not write it.');
      },
      done: (f) => !takes(f.w, server(f), { ip: f.s.ip, from: VOICE }).ok,
      land: null,
    },
    {
      do: 'It takes a new address for every message, so blocking is over. What stays is the lie: **From** says `tayri.lab`. The DMARC check on mail01 sees that and only watches. Set `RejectFailures` to `true` in `/etc/opendmarc.conf` and restart opendmarc.',
      how: "sudo sed -i 's/RejectFailures false/RejectFailures true/' /etc/opendmarc.conf   then   sudo systemctl restart opendmarc",
      start: (f) => {
        f.s.ip = `192.0.2.${rand(20, 220)}`;
        f.rest('sing', 10);
        f.react('You blocked one address. It has a thousand.');
      },
      done: (f) =>
        ['192.0.2.9', '203.0.113.9', '198.51.100.200'].every((ip) => !takes(f.w, server(f), { ip, from: VOICE }).ok) &&
        takes(f.w, server(f), { ip: '198.51.100.44', from: 'no-reply@paydesk.example' }).ok,
    },
  ],
};
