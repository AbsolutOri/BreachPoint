import { strip } from '../engine/util.js';
/* Tracks what the learner has done, so a step's check() can be one short line.
   The UI feeds it 'cmd' events (a finished command) and flag submissions. */
export class Progress {
  constructor(w) { this.w = w; this.cmds = []; this.flags = new Set(); this.marks = {}; this.off = w.on((e) => { if (e.type === 'cmd') this.cmds.push(e); if (e.type === 'flag' && e.ok) this.flags.add(e.v); }); }
  dispose() { this.off?.(); }
  ran(re) { return this.cmds.some((c) => re.test(c.line)); }
  okRan(re) { return this.cmds.some((c) => re.test(c.line) && c.code === 0); }
  out(re, lineRe) { return this.cmds.some((c) => (!lineRe || lineRe.test(c.line)) && re.test(strip(c.out))); }
  onHost(name, re) { return this.cmds.some((c) => c.now?.host === name && re.test(c.line)); }
  asUser(name, re) { return this.cmds.some((c) => c.now?.user === name && (!re || re.test(c.line))); }
  flag(f) { return this.flags.has(f); }
  file(host, path, re) { const c = this.w.hosts[host]?.fs.read(path) || ''; return re ? re.test(c) : c; }
  conf(host, key) { return this.w.hosts[host] ? this.w.hosts[host].parseConf('/etc/ssh/sshd_config')[key.toLowerCase()] : null; }
  host(n) { return this.w.hosts[n]; }
  events(re, f) { return this.w.events.some((e) => (!f || Object.entries(f).every(([k, v]) => e[k] === v)) && (!re || re.test(e.msg))); }
  alert(re) { return this.w.alerts.some((a) => re.test(a.rule)); }
  svcOff(host, n) { return this.w.hosts[host] && !this.w.hosts[host].svc[n]?.active; }
  banned(host, ip) { return this.w.hosts[host]?.fw.bans.has(ip); }
}
