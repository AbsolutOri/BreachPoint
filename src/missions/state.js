import { strip } from '../engine/util.js';
/* Tracks what the learner has done, so a step's check() can be one short line.
   The UI feeds it 'cmd' events (a finished command) and flag submissions. */
export class Progress {
  constructor(w) {
    this.w = w;
    this.cmds = [];
    this.flags = new Set();
    this.marks = {};
    this.answered = new Set();
    this.off = w.on((e) => {
      if (e.type === 'cmd') this.cmds.push(e);
      if (e.type === 'flag' && e.ok) this.flags.add(e.v);
      if (e.type === 'answer') e.reply = this.answer(e.v);
    });
  }
  /* steps with an `ask` are questions: { accept, why, nope }. accept is a string, a list, or a
     function of the mission. Answers count for the first question that is still open. */
  answer(v) {
    const m = this.w._mission;
    const i = m ? m.steps.findIndex((s, k) => s.ask && !this.answered.has(k)) : -1;
    if (i < 0) return null;
    const { accept, why, nope } = m.steps[i].ask;
    const tidy = (s) =>
      String(s)
        .toLowerCase()
        .trim()
        .replace(/^["'\[(]+|["'\])]+$/g, '')
        .replace(/([^.\s]{2,})\.$/, '$1')
        .replace(/\s+/g, ' ');
    const ok = [].concat(typeof accept === 'function' ? accept.call(m, this) : accept).some((a) => tidy(a) === tidy(v));
    if (ok) this.answered.add(i);
    return {
      ok,
      step: i,
      msg: ok
        ? `Correct. ${why || ''}`.trim()
        : `Not quite (step ${i + 1}). ${nope || 'Look at the output again, or open the hint.'}`,
    };
  }
  dispose() {
    this.off?.();
  }
  ran(re) {
    return this.cmds.some((c) => re.test(c.line));
  }
  okRan(re) {
    return this.cmds.some((c) => re.test(c.line) && c.code === 0);
  }
  out(re, lineRe) {
    return this.cmds.some((c) => (!lineRe || lineRe.test(c.line)) && re.test(strip(c.out)));
  }
  onHost(name, re) {
    return this.cmds.some((c) => c.now?.host === name && re.test(c.line));
  }
  asUser(name, re) {
    return this.cmds.some((c) => c.now?.user === name && (!re || re.test(c.line)));
  }
  flag(f) {
    return this.flags.has(f);
  }
  file(host, path, re) {
    const c = this.w.hosts[host]?.fs.read(path) || '';
    return re ? re.test(c) : c;
  }
  conf(host, key) {
    return this.w.hosts[host] ? this.w.hosts[host].parseConf('/etc/ssh/sshd_config')[key.toLowerCase()] : null;
  }
  host(n) {
    return this.w.hosts[n];
  }
  events(re, f) {
    return this.w.events.some(
      (e) => (!f || Object.entries(f).every(([k, v]) => e[k] === v)) && (!re || re.test(e.msg)),
    );
  }
  alert(re) {
    return this.w.alerts.some((a) => re.test(a.rule));
  }
  svcOff(host, n) {
    return this.w.hosts[host] && !this.w.hosts[host].svc[n]?.active;
  }
  banned(host, ip) {
    return this.w.hosts[host]?.fw.bans.has(ip);
  }
}
