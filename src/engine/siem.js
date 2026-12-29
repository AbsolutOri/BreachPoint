/* Search language used by the log viewer and by detection rules.
   source:auth "Failed password" ip:203.0.113.66 -user:root | count by ip > 5 in 60s */
export function parseQuery(q) {
  const [left, right] = q.split('|').map((s) => s.trim());
  const terms = [];
  for (const m of (left || '').matchAll(/(-?)(?:(\w+):)?(?:"([^"]*)"|(\S+))/g))
    terms.push({ not: !!m[1], f: m[2], v: (m[3] ?? m[4]).toLowerCase() });
  let agg = null;
  if (right) {
    const m = right.match(/^count(?:\s+by\s+(\w+))?\s*(?:(>=|>)\s*(\d+))?(?:\s+in\s+(\d+)\s*(s|m)?)?$/i);
    if (!m) throw new Error('After | write for example: count by ip > 5 in 60s');
    agg = {
      by: m[1]?.toLowerCase() || null,
      n: m[3] ? +m[3] + (m[2] === '>=' ? 0 : 1) : 1,
      win: m[4] ? +m[4] * (m[5] === 'm' ? 60 : 1) * 1000 : Infinity,
    };
  }
  return { terms, agg };
}
const field = (e, f) => {
  if (f === 'src') f = 'ip';
  if (f === 'severity') f = 'sev';
  return e[f];
};
export const match = (e, terms) =>
  terms.every((t) => {
    let ok;
    if (
      t.f &&
      ['source', 'src', 'ip', 'user', 'host', 'type', 'sev', 'severity', 'status', 'ua', 'path', 'method'].includes(t.f)
    ) {
      const v = String(field(e, t.f) ?? '').toLowerCase();
      ok = t.v.includes('*')
        ? new RegExp('^' + t.v.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(v)
        : v === t.v;
    } else {
      const s = (t.f ? t.f + ':' : '') + t.v;
      let m = e.msg.toLowerCase();
      ok = m.includes(s);
      if (!ok && m.includes('%')) {
        try {
          ok = decodeURIComponent(m.replace(/\+/g, ' ')).includes(s);
        } catch {
          /* not encoded */
        }
      }
    }
    return ok !== t.not;
  });
export function runQuery(q, events) {
  const { terms, agg } = parseQuery(q);
  const hits = events.filter((e) => match(e, terms));
  if (!agg) return { hits, groups: null, alerts: hits.length ? [{ key: '', events: hits }] : [] };
  const G = new Map();
  for (const e of hits) {
    const k = agg.by ? String(field(e, agg.by) ?? '-') : 'all';
    if (!G.has(k)) G.set(k, []);
    G.get(k).push(e);
  }
  const alerts = [];
  for (const [k, L] of G) {
    for (let i = 0, j = 0; i < L.length; i++) {
      while (L[i].t - L[j].t > agg.win) j++;
      if (i - j + 1 >= agg.n) {
        alerts.push({ key: k, events: L.slice(j, i + 1) });
        break;
      }
    }
  }
  return { hits, groups: [...G].map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]), alerts };
}
/* live rules: each fires once per group value every 45s */
export class Detector {
  constructor(w) {
    this.w = w;
    this.last = {};
    this.off = w.on((e) => {
      if (e.type === 'log') this.check(e.ev);
    });
  }
  check(ev) {
    for (const r of this.w.rules) {
      if (!r.on) continue;
      let p;
      try {
        p = r.p ??= parseQuery(r.q);
      } catch {
        continue;
      }
      if (!match(ev, p.terms)) continue;
      const a = p.agg,
        key = a?.by ? String(field(ev, a.by) ?? '-') : ev.host;
      if (a && a.n > 1) {
        const since = a.win === Infinity ? 0 : Date.now() - a.win;
        let n = 0;
        for (let i = this.w.events.length - 1; i >= 0 && n < a.n; i--) {
          const e = this.w.events[i];
          if (e.t < since) break;
          if (match(e, p.terms) && (!a.by || String(field(e, a.by) ?? '-') === key)) n++;
        }
        if (n < a.n) continue;
      }
      const id = r.name + '|' + key;
      if (Date.now() - (this.last[id] || 0) < 45000) continue;
      this.last[id] = Date.now();
      const al = {
        id: this.w.alerts.length + 1,
        t: Date.now(),
        rule: r.name,
        sev: r.sev || 'med',
        ip: ev.ip,
        host: ev.host,
        user: ev.user,
        msg: ev.msg,
        tip: r.tip,
      };
      this.w.alerts.push(al);
      this.w.emit('alert', { alert: al });
    }
  }
}
export const STOCK_RULES = [
  {
    name: 'Many failed SSH logins',
    q: 'type:ssh_fail | count by ip > 5 in 60s',
    sev: 'high',
    tip: 'Someone is guessing passwords. Block the address, then remove the weakness they are guessing at.',
  },
  {
    name: 'Port scan',
    q: 'type:scan',
    sev: 'low',
    tip: 'Someone is mapping the host. Note the address and watch what it does next.',
  },
  {
    name: 'Web path guessing',
    q: 'source:web status:404 | count by ip > 12 in 60s',
    sev: 'med',
    tip: 'A tool is looking for hidden pages.',
  },
  {
    name: 'SQL injection attempt',
    q: 'source:web "union select"',
    sev: 'high',
    tip: 'Database text inside a web address. Check whether the server answered 200.',
  },
  {
    name: 'Command run by the web server',
    q: 'type:webcmd',
    sev: 'crit',
    tip: 'The website started a shell command. Treat the host as compromised.',
  },
  {
    name: 'Reverse shell',
    q: 'type:revshell',
    sev: 'crit',
    tip: 'A shell on this host is connected to an outside machine. Find it with ss -tnp and kill it.',
  },
  { name: 'Privilege escalation', q: 'type:privesc', sev: 'crit', tip: 'A normal user became root.' },
  {
    name: 'Login after failures',
    q: 'type:ssh_ok ip:203.0.113.*',
    sev: 'crit',
    tip: 'An outside address logged in. Close the session and change that password.',
  },
  { name: 'New user created', q: 'type:useradd', sev: 'high', tip: 'Attackers add accounts to get back in later.' },
  {
    name: 'Files renamed in bulk',
    q: 'type:encrypt | count by host > 2 in 60s',
    sev: 'crit',
    tip: 'Looks like ransomware. Cut the source off the network first.',
  },
].map((r) => ({ on: true, ...r }));
