import { INTRUDER, OLD } from './case.js';
import { IMPLANT, SCRIPT, MIRA_KEY } from './network.js';
import { sudoRules } from '../engine/commands.js';
import { rand } from '../engine/util.js';

/* ---- the three ways in, and how each one can be shut ---- */
export function deployShut(web, c) {
  const u = web.users.deploy;
  if (!u || u.locked || u.nologin) return 'locked';
  if (web.sshConf?.passwordauthentication === 'no') return 'password-off';
  if (u.pass !== c.facts.deployPw) return 'changed';
  if (!sudoRules(web, u).some((r) => r.cmds.some((q) => q === 'ALL' || q.endsWith('/find')))) return 'sudo';
  if (!web.svc.ssh.active || !web.fwAllows('203.0.113.201', 22) || web.isolated) return 'firewall';
  return null;
}
export const implantGone = (web) =>
  !web.fs
    .read(IMPLANT)
    .split('\n')
    .some((l) => l[0] !== '#' && l.includes(SCRIPT)) ||
  !web.fs.get(SCRIPT) ||
  !web.fs.get('/root/.cache/id_sync');
export const keyShut = (files) =>
  !files.users.mira ||
  !!files.users.mira.nologin ||
  !files.fs.read('/home/mira/.ssh/authorized_keys').includes(MIRA_KEY) ||
  files.sshConf?.pubkeyauthentication === 'no' ||
  !files.svc.ssh.active ||
  !files.fwAllows(OLD, 22) ||
  !!files.isolated;
export const shopUp = (web) => web.svc.nginx.active && !web.isolated && web.fwAllows('198.51.100.14', 80);

export const PREP = { beginner: 300, standard: 210, expert: 120 };

/* The last chapter: the intruder tries every way in that is still open and gives up on one once it stays shut. */
export class NinthNight {
  constructor(w, net, c, { level = 'standard', say = () => {}, onTick = () => {}, onEnd = () => {} } = {}) {
    Object.assign(this, { w, web: net.web, files: net.files, c, say, onTick, onEnd });
    this.wary = c.choices.implant === 'pull';
    this.left = Math.round(PREP[level] * (this.wary ? 0.75 : 1));
    this.ip = INTRUDER;
    this.hops = this.wary ? 3 : 2;
    this.down = 0;
    this.over = false;
    this.lost = [];
    this.ways = {
      deploy: { at: 0, shut: 0, done: false },
      implant: { at: 0, shut: 0, done: this.wary },
      key: { at: 0, shut: 0, done: c.choices.mira === 'lock' },
    };
  }
  start() {
    this.run().catch((e) => {
      if (e?.name !== 'AbortError') console.error(e);
    });
  }
  async run() {
    while (this.left > 0) {
      await this.w.sleep(1000);
      this.left--;
      this.onTick(this.left);
      if (this.left === 60) this.say('One minute. Shut what you can reach.');
      this.watchShop();
    }
    this.say(
      this.wary
        ? 'They are here, and they are careful. They know someone pulled their script.'
        : 'They are here. Same hour as always.',
    );
    while (!Object.values(this.ways).every((x) => x.done)) {
      await this.w.sleep(5000 + rand(0, 1500));
      this.tick();
    }
    this.finish();
  }
  watchShop(n = 1) {
    if (!shopUp(this.web)) {
      this.down += n;
      if (this.down >= 20 && !this.warned) {
        this.warned = true;
        this.say('The shop is dark. Customers are being turned away. Bring it back.');
      }
    }
  }
  blocked(way, why) {
    if (++way.shut === 1) this.say(why);
    if (way.shut >= 3) way.done = true;
  }
  lose(what, line) {
    if (!this.lost.includes(what)) {
      this.lost.push(what);
      this.say(line, 'bad');
    }
  }
  tick() {
    const { w, web, files, c } = this,
      { deploy, implant, key } = this.ways;
    this.watchShop(6);
    if (!deploy.done) {
      if (deploy.pid && !web.procs.some((p) => p.pid === deploy.pid)) {
        deploy.pid = null;
        deploy.at = 0;
        this.say('You cut their session on web01. They are dialing back in.');
      }
      const shut = deployShut(web, c);
      if (shut && shut !== 'sudo') {
        if (shut !== 'firewall' && web.fwAllows(this.ip, 22))
          web.sshAuth('deploy', { pass: c.facts.deployPw + (shut === 'locked' ? '' : '!') }, this.ip);
        deploy.at = 0;
        this.blocked(deploy, "Jonas's account no longer opens web01 for them.");
      } else if (!web.fwAllows(this.ip, 22)) {
        if (this.hops-- > 0) {
          this.ip = `203.0.113.${rand(70, 240)}`;
          this.say(
            `You blocked their address. They came back as ${this.ip}. An address is cheap. Take away the way in.`,
          );
        } else this.blocked(deploy, 'They are out of addresses.');
      } else if (deploy.at === 0) {
        const a = web.sshAuth('deploy', { pass: c.facts.deployPw }, this.ip);
        if (a.ok) {
          deploy.pid = a.pid;
          deploy.at = 1;
          this.say(`Login on web01. deploy, from ${this.ip}. That is not Jonas.`, 'warn');
        }
      } else if (shut === 'sudo')
        this.blocked(deploy, 'They are in as deploy and cannot become root. The orders are out of their reach.');
      else if (deploy.at === 1) {
        w.log(web, 'proc', 'audit: uid change 1001 -> 0 exe=/bin/bash', {
          type: 'privesc',
          sev: 'high',
          user: 'deploy',
          ip: this.ip,
        });
        w.emit('priv', { host: 'web01', user: 'root' });
        web._owned = true;
        deploy.at = 2;
        this.say('They are root on web01. You have seconds. Kill the session or lose the orders.', 'warn');
      } else {
        web.addUser('support', { uid: 0 });
        w.log(web, 'auth', `useradd[4410]: new user: name=support, uid=0`, {
          ip: this.ip,
          user: 'support',
          type: 'useradd',
          sev: 'high',
        });
        w.emit('user', { host: 'web01', user: 'support' });
        deploy.done = true;
        this.lose('web', 'The ninth night of orders is gone, and they left an account behind on web01.');
      }
    }
    if (!implant.done) {
      if (implantGone(web)) this.blocked(implant, 'Their script on web01 never ran.');
      else if (keyShut(files)) {
        w.log(web, 'proc', `audit: EXECVE uid=0 a0="${SCRIPT}" exit=1`, {
          type: 'beacon',
          sev: 'med',
          user: 'root',
          ip: OLD,
        });
        this.blocked(implant, 'Their script ran on web01, but files01 would not take the delivery.');
      } else if (implant.at++ < 2) {
        w.log(web, 'proc', `audit: EXECVE uid=0 a0="${SCRIPT}" reports to ${OLD}:22`, {
          type: 'beacon',
          sev: 'high',
          user: 'root',
          ip: OLD,
        });
        this.say(
          implant.at === 1
            ? 'The script you left on web01 just woke up. It is packing the orders.'
            : 'It is about to send them.',
          'warn',
        );
      } else {
        implant.done = true;
        this.lose('web', 'The script finished. The ninth night of orders left web01.');
      }
    }
    if (!key.done) {
      if (key.pid && !files.procs.some((p) => p.pid === key.pid)) {
        key.pid = null;
        key.at = 0;
      }
      if (keyShut(files)) {
        if (files.fwAllows(OLD, 22))
          w.log(
            files,
            'auth',
            `sshd[7719]: Connection closed by authenticating user mira ${OLD} port 40990 [preauth]`,
            { ip: OLD, user: 'mira', type: 'ssh_fail', sev: 'low' },
          );
        key.at = 0;
        this.blocked(key, 'files01 refused the stolen key.');
      } else if (key.at === 0) {
        const a = files.sshAuth('mira', { key: MIRA_KEY }, OLD);
        if (a.ok) {
          key.pid = a.pid;
          key.at = 1;
          this.say(
            files.users.mira.locked
              ? 'Login on files01 as mira. You locked her password, but a key does not ask for one.'
              : `Login on files01. mira, from ${OLD}.`,
            'warn',
          );
        }
      } else if (key.at++ < 3)
        this.say(
          key.at === 2 ? 'They are moving the stolen archives off files01.' : 'Last archive. Now or never.',
          'warn',
        );
      else {
        files._owned = true;
        key.done = true;
        this.lose('files', 'The archives left files01. Eight nights of orders are in their hands.');
      }
    }
    this.onTick(0);
  }
  finish() {
    this.over = true;
    this.result = {
      lost: this.lost,
      shopDown: this.down >= 40,
      closed: { deploy: deployShut(this.web, this.c), implant: implantGone(this.web), key: keyShut(this.files) },
    };
    this.onEnd(this.result);
    this.w.emit('night', this.result);
  }
}
