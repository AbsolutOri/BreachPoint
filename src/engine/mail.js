import { c, pad, lpad, inCidr, isIp, rand, esc, syslogDate } from './util.js';

/* Email: messages as real text with headers, the SPF and DMARC checks, and the mail server that refuses or accepts. */
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  p2 = (n) => String(n).padStart(2, '0');
export const mailDate = (t) => {
  const d = new Date(t);
  return `${DAY[d.getDay()]}, ${p2(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} +0000`;
};
const ID = '0123456789ABCDEF';
const queueId = () => Array.from({ length: 10 }, () => ID[rand(0, 15)]).join('');
export const domainOf = (address) => (String(address).match(/@([\w.-]+)/)?.[1] || '').toLowerCase();

/* One line of the route: { from, name, ip, by, t }. `from` is what the sender calls itself. */
const received = (r) =>
  `Received: from ${r.from} (${r.name || 'unknown'} [${r.ip}])\n\tby ${r.by} with ESMTPS id ${queueId()};\n\t${mailDate(r.t)}`;

/* text: paragraphs, with links written as [what you see](where it goes) */
const toHtml = (text) =>
  text
    .split('\n\n')
    .map(
      (p) =>
        `<p>${esc(p)
          .replace(/&#39;/g, "'")
          .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
          .replace(/\n/g, '<br>\n')}</p>`,
    )
    .join('\n');

/* o: { from, to, subject, t, text, route, returnPath, replyTo, auth, origin, agent, id, answers } */
export function compose(o) {
  const H = [`Return-Path: <${o.returnPath || o.from.match(/<([^>]+)>/)?.[1] || o.from}>`];
  (o.route || []).forEach((r) => H.push(received(r)));
  if (o.auth) H.push(`Authentication-Results: ${o.auth.join(';\n\t')}`);
  if (o.origin) H.push(`X-Originating-IP: [${o.origin}]`);
  H.push(`From: ${o.from}`);
  if (o.replyTo) H.push(`Reply-To: ${o.replyTo}`);
  H.push(`To: ${o.to}`, `Subject: ${o.subject}`, `Date: ${mailDate(o.t)}`);
  H.push(`Message-ID: <${o.id || `${queueId().toLowerCase()}@${domainOf(o.returnPath || o.from)}`}>`);
  if (o.answers) H.push(`In-Reply-To: <${o.answers}>`);
  if (o.agent) H.push(`X-Mailer: ${o.agent}`);
  H.push('Content-Type: text/html; charset=utf-8');
  return `${H.join('\n')}\n\n${toHtml(o.text)}\n`;
}
const plain = (s) =>
  s
    .replace(/<br>\n?/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
/* what a mail program makes of a message: { head(name), name, address, subject, date, body: [[{ text, href }]] } */
export function readMail(raw) {
  const cut = raw.indexOf('\n\n'),
    top = (cut < 0 ? raw : raw.slice(0, cut)).replace(/\n[ \t]+/g, ' '),
    head = (n) => top.match(new RegExp(`^${n}: *(.*)$`, 'im'))?.[1] || '';
  const from = head('From'),
    m = from.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
  const body = [...(cut < 0 ? '' : raw.slice(cut + 2)).matchAll(/<p>([\s\S]*?)<\/p>/g)].map((p) =>
    p[1]
      .split(/(<a href="[^"]*">[\s\S]*?<\/a>)/)
      .filter(Boolean)
      .map((s) => {
        const a = s.match(/^<a href="([^"]*)">([\s\S]*)<\/a>$/);
        return a ? { text: plain(a[2]), href: plain(a[1]) } : { text: plain(s) };
      }),
  );
  return { head, name: m?.[1] || from, address: m?.[2] || from, subject: head('Subject'), date: head('Date'), body };
}

/* ---- the inbox of the learner: real files in ~/inbox, plus what was decided about each ----
   list: [{ raw, fake }]. sort: the learner decides which are fake. */
export function addInbox(w, h, user, list, { sort = false } = {}) {
  w.inbox = { h, dir: `${h.users[user].home}/inbox`, user, sort, list: [] };
  h.fs.mkdirp(w.inbox.dir, { owner: user, group: user });
  list.forEach((m) => addMail(w, m));
  return w.inbox;
}
export function addMail(w, m) {
  const box = w.inbox,
    n = box.list.length + 1,
    path = `${box.dir}/${n}.eml`;
  box.h.fs.put(path, m.raw, { owner: box.user, group: box.user });
  box.list.push({ verdict: '', ...m, n, path });
  w.emit('mail', { n });
  return n;
}
export const rawOf = (w, m) => w.inbox.h.fs.read(m.path) || m.raw;
export function decide(w, n, verdict) {
  const m = w.inbox?.list.find((q) => q.n === +n);
  if (!m) return null;
  m.verdict = verdict;
  w.emit('mail', { n: m.n, verdict });
  return m;
}
/* the three rows that say whether an inbox was sorted well, without saying where a mistake is */
export const sortedRows = (w) => {
  const L = w.inbox.list;
  return [
    [L.every((m) => m.verdict), 'every message has been decided'],
    [L.every((m) => !m.fake || m.verdict !== 'keep'), 'no fake message was kept'],
    [L.every((m) => m.fake || m.verdict !== 'report'), 'no genuine message was reported'],
  ];
};

/* ---- who may send for a domain ---- */
const txt = (w, name, start) =>
  (w.zone?.[name] || []).filter((r) => r[0] === 'TXT' && r[1].toLowerCase().startsWith(start)).map((r) => r[1]);
/* -> pass, fail, softfail, neutral, none or permerror */
export function spf(w, domain, ip, depth = 0) {
  const R = txt(w, domain, 'v=spf1');
  if (!R.length) return 'none';
  if (R.length > 1 || depth > 5) return 'permerror';
  for (const t of R[0].trim().split(/\s+/).slice(1)) {
    const [, q, k, v] = t.match(/^([+\-~?]?)(\w+)(?:[:=](.+))?$/) || [];
    if (!k) return 'permerror';
    let hit;
    if (k === 'all') hit = true;
    else if (k === 'ip4') hit = inCidr(ip, v || '');
    else if (k === 'a') hit = w.resolve(v || domain) === ip;
    else if (k === 'mx')
      hit = (w.zone?.[v || domain] || []).some((r) => r[0] === 'MX' && w.resolve(r[1].split(' ').pop()) === ip);
    else if (k === 'include') hit = spf(w, v, ip, depth + 1) === 'pass';
    else if (k === 'redirect') return spf(w, v, ip, depth + 1);
    else return 'permerror';
    if (hit) return { '-': 'fail', '~': 'softfail', '?': 'neutral' }[q] || 'pass';
  }
  return 'neutral';
}
/* the wish of the domain owner: none, quarantine or reject */
export function dmarcPolicy(w, domain) {
  const R = txt(w, `_dmarc.${domain}`, 'v=dmarc1');
  return (R.length === 1 && R[0].match(/;\s*p\s*=\s*(none|quarantine|reject)\b/i)?.[1].toLowerCase()) || 'none';
}

/* ---- the mail server ---- */
export const CLIENTS = '/etc/postfix/client_access.cidr',
  DMARC_CONF = '/etc/opendmarc.conf';
const CLIENTS_TOP = `# Who may not deliver mail here. One rule per line:  ADDRESS or RANGE, then REJECT
# Read when postfix starts or reloads:  sudo systemctl reload postfix
`;
export function mailHost(w, { files = {}, blocked = [], rejects = true, ...x }) {
  const h = w.addHost({
    role: 'Mail server',
    os: 'Debian GNU/Linux 12',
    ...x,
    services: [
      { name: 'ssh' },
      { name: 'postfix', product: 'Postfix', version: '3.7.11', port: 25, cmd: '/usr/lib/postfix/sbin/master -w' },
      { name: 'opendmarc', product: 'OpenDMARC', version: '1.4.2', user: 'opendmarc', cmd: '/usr/sbin/opendmarc' },
      ...(x.services || []),
    ],
    files: {
      [CLIENTS]: CLIENTS_TOP + blocked.map((b) => `${b} REJECT\n`).join(''),
      '/etc/postfix/main.cf': `myhostname = ${x.dns?.[0] || x.name}\nmydestination = tayri.lab\nsmtpd_client_restrictions = check_client_access cidr:${CLIENTS}\nsmtpd_milters = inet:localhost:8893\n`,
      [DMARC_CONF]: `# Compares the From line with what SPF and DKIM prove.\n# RejectFailures true: refuse a message when the owner of the domain asks for it (p=reject)\n# Read when opendmarc starts:  sudo systemctl restart opendmarc\nAuthservID ${x.dns?.[0] || x.name}\nRejectFailures ${rejects}\n`,
      ...files,
    },
  });
  h.fs.put('/var/log/mail.log', h.fs.read('/var/log/mail.log'), { mode: 0o640, group: 'adm' });
  const load = (name) => {
    if (name === 'postfix')
      h.clients = h.fs
        .read(CLIENTS)
        .split('\n')
        .map((l) => l.trim().match(/^([\d.]+(?:\/\d+)?)\s+(REJECT|OK)\b/i))
        .filter((m) => m && isIp(m[1].split('/')[0]))
        .map((m) => ({ range: m[1], ok: m[2].toUpperCase() === 'OK' }));
    if (name === 'opendmarc') h.strict = /^\s*RejectFailures\s+(true|yes|1)\s*$/im.test(h.fs.read(DMARC_CONF));
  };
  load('postfix');
  load('opendmarc');
  w.on((e) => {
    if (e.type === 'svc' && e.host === h.name && e.active) load(e.name);
  });
  return h;
}
/* would this server take the message? from: the address in the From line, envelope: in the Return-Path */
export function takes(w, h, { ip, from, envelope = from }) {
  if (!h.svc.postfix.active || h.down || h.isolated) return { ok: false, why: 'down' };
  const r = h.clients.find((q) => inCidr(ip, q.range));
  if ((r && !r.ok) || !h.fwAllows(ip, 25)) return { ok: false, why: 'client' };
  const d = domainOf(from);
  if (h.svc.opendmarc.active && h.strict && dmarcPolicy(w, d) === 'reject') {
    const same = domainOf(envelope) === d || domainOf(envelope).endsWith('.' + d);
    if (!same || spf(w, domainOf(envelope), ip) !== 'pass') return { ok: false, why: 'dmarc' };
  }
  return { ok: true };
}
/* hand a message to the server and write its log */
export function deliver(w, h, m) {
  const r = takes(w, h, m);
  if (r.why === 'down') return r;
  const meta = { type: r.ok ? 'mail_in' : 'mail_refused', ip: m.ip, user: m.to, ...(m.t ? { t: m.t } : {}) };
  w.log(
    h,
    'mail',
    r.ok
      ? `postfix/lmtp[${rand(2000, 9000)}]: ${queueId()}: client=[${m.ip}], from=<${m.envelope || m.from}>, to=<${m.to}@tayri.lab>, status=sent`
      : `postfix/smtpd[${rand(2000, 9000)}]: NOQUEUE: reject: from [${m.ip}]: ${r.why === 'dmarc' ? '550 5.7.1 rejected by DMARC policy for ' + domainOf(m.from) : '554 5.7.1 Client host rejected: Access denied'}; from=<${m.envelope || m.from}> to=<${m.to}@tayri.lab>`,
    meta,
  );
  if (r.ok && m.raw) h.fs.put(`/var/mail/${m.to}/${m.file}`, m.raw, { owner: m.to, group: m.to, mode: 0o600 });
  return r;
}
/* a line in the log of the mailbox server: somebody opened a mailbox */
export const mailLogin = (w, h, user, ip, t) =>
  w.log(h, 'mail', `dovecot: imap-login: Login: user=<${user}>, method=PLAIN, rip=${ip}, lip=${h.ips[0]}, TLS`, {
    type: 'mail_login',
    user,
    ip,
    t,
  });

/* a history that was written out of order, sorted by time again */
export function orderLog(w, h) {
  w.events.sort((a, b) => a.t - b.t);
  h.fs.get('/var/log/mail.log').content = w.events
    .filter((e) => e.host === h.name && e.source === 'mail')
    .map((e) => `${syslogDate(e.t)} ${h.name} ${e.msg}\n`)
    .join('');
}

export function installMail({ def, E }) {
  const box = (x) => {
    if (!x.w.inbox) throw E(`${x.name}: there is no inbox in this lab`);
    return x.w.inbox;
  };
  const MARK = { '': '  ', keep: c.green('ok'), report: c.red('!!') };
  def(
    'inbox',
    (x) => {
      const b = box(x),
        n = x.args[0];
      if (n == null) {
        x.out(`${b.sort ? '   ' : ''}${lpad('No', 3)}  ${pad('From', 24)} Subject\n`);
        for (const m of b.list) {
          const v = readMail(rawOf(x.w, m));
          x.out(
            `${b.sort ? MARK[m.verdict] + ' ' : ''}${lpad(m.n, 3)}  ${pad(v.name.slice(0, 23), 24)} ${v.subject}\n`,
          );
        }
        return;
      }
      const m = b.list.find((q) => q.n === +n);
      if (!m) throw E(`inbox: there is no message ${n}. The numbers go from 1 to ${b.list.length}`);
      const v = readMail(rawOf(x.w, m));
      x.out(`${c.bold('From:')}    ${v.name}\n${c.bold('Subject:')} ${v.subject}\n${c.bold('Date:')}    ${v.date}\n\n`);
      x.out(
        v.body.map((p) => p.map((s) => (s.href ? c.cyan(`[ ${s.text} ]`) : s.text)).join('')).join('\n\n') + '\n\n',
      );
      x.out(c.dim(`The full message, with its headers and links: cat ${m.path.replace(/^\/home\/\w+/, '~')}`) + '\n');
    },
    { builtin: 1 },
  );
  for (const [name, verdict, done] of [
    ['report', 'report', 'reported as phishing'],
    ['keep', 'keep', 'kept as genuine'],
  ])
    def(
      name,
      (x) => {
        const b = box(x);
        if (!b.sort) throw E(`${name}: there is nothing to sort in this lab`);
        if (!x.args.length || !x.args.every((a) => /^\d+$/.test(a))) throw E(`usage: ${name} NUMBER...`);
        for (const a of x.args) {
          const m = decide(x.w, a, verdict);
          if (!m) throw E(`${name}: there is no message ${a}. The numbers go from 1 to ${b.list.length}`);
          x.out(`Message ${m.n} ${done}.\n`);
        }
        const left = b.list.filter((m) => !m.verdict).length;
        if (left) x.out(c.dim(`${left} to go.`) + '\n');
      },
      { builtin: 1 },
    );
}
