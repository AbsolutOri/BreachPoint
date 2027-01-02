import { Link, forLab, forPlayer, nonce, parse, proof } from './protocol.js';
import { makeCode, newSecret, readCode } from './code.js';

/* Getting two copies together and keeping them together. `net` is window.bpNet, see src/preload.cjs; the tests pass
   their own. The match itself does not know how messages travel. */
const APP = 'breachpoint',
  BEAT = 2000,
  SILENT = 9000, // nothing heard for this long: the connection is gone
  PATIENCE = 90000, // how long a match waits for somebody to come back
  TRIES = 5;

/* What was sent last still has to get out, so the network closes a moment later, or as soon as it is needed again. */
const closing = new WeakMap();
function stopSoon(net) {
  clearTimeout(closing.get(net));
  closing.set(
    net,
    setTimeout(() => settle(net), 300),
  );
}
async function settle(net) {
  if (!closing.has(net)) return;
  clearTimeout(closing.get(net));
  closing.delete(net);
  await net.stop();
}

export class Host {
  /* on: { joined(name), message(m), lost(), back(), gone() } */
  constructor(net, { name, on, patience = PATIENCE, silent = SILENT }) {
    Object.assign(this, { net, name, on, patience, silent });
    this.secret = String(newSecret());
    this.wires = new Map(); // connections that have not said the code yet, and the one that has
    this.wrong = {};
    this.token = null;
    this.guest = null; // the id of the connection in use
  }
  async open(address) {
    this.version = await this.net.version();
    await settle(this.net);
    const r = await this.net.host(address);
    if (!r || r.error) return { error: r?.error || 'failed' };
    this.beat = setInterval(() => this.look(), BEAT);
    return { code: makeCode({ address, port: r.port, secret: +this.secret }) };
  }
  event(e) {
    if (e.type === 'open') {
      const c = { from: e.from, nonce: nonce(), at: Date.now() };
      this.wires.set(e.id, c);
      this.tell(e.id, { app: APP, version: this.version, nonce: c.nonce });
    } else if (e.type === 'close') {
      this.wires.delete(e.id);
      if (e.id === this.guest) this.drop();
    } else if (e.id === this.guest) {
      this.heard = Date.now();
      this.link.receive(e.text);
    } else if (this.wires.has(e.id)) this.knock(e.id, parse(e.text.slice(0, 2000)));
  }
  tell(id, m) {
    this.net.send(id, JSON.stringify(m));
  }
  refuse(id, no) {
    this.tell(id, { no, version: this.version });
    this.wires.delete(id);
    this.net.close(id);
  }
  knock(id, m) {
    const c = this.wires.get(id);
    if (m.version !== this.version) return this.refuse(id, 'version');
    if ((this.wrong[c.from] || 0) >= TRIES) return this.refuse(id, 'tries');
    if (typeof m.nonce !== 'string' || m.proof !== proof(this.secret, 'guest', c.nonce, m.nonce)) {
      this.wrong[c.from] = (this.wrong[c.from] || 0) + 1;
      return this.refuse(id, 'code');
    }
    const again = this.token && m.token === this.token;
    if (this.token && !again) return this.refuse(id, 'full');
    const old = this.guest;
    this.guest = id;
    if (old && old !== id) this.net.close(old);
    this.heard = Date.now();
    this.left = null;
    if (!again) {
      this.token = nonce();
      this.link = new Link(
        (x) => {
          const ok = forLab(x);
          if (ok) this.on.message(ok);
        },
        () => this.net.close(this.guest),
      );
    }
    this.tell(id, {
      yes: proof(this.secret, 'host', m.nonce, c.nonce),
      name: this.name,
      token: this.token,
      got: this.link.got,
    });
    this.link.attach((s) => this.net.send(id, s), again && Number.isSafeInteger(m.got) ? m.got : 0);
    if (again) this.on.back();
    else this.on.joined(String(m.name || '').slice(0, 24));
  }
  send(m) {
    this.link?.send(m);
  }
  drop() {
    this.guest = null;
    this.link.detach();
    this.left = Date.now();
    this.on.lost();
  }
  look() {
    const now = Date.now();
    for (const [id, c] of this.wires)
      if (id !== this.guest && now - c.at > this.silent) {
        this.wires.delete(id);
        this.net.close(id);
      }
    if (this.guest) {
      this.link.beat();
      if (now - this.heard > this.silent) {
        const id = this.guest;
        this.wires.delete(id);
        this.drop();
        this.net.close(id);
      }
    } else if (this.left && now - this.left > this.patience) {
      this.left = null;
      this.on.gone();
    }
  }
  close() {
    clearInterval(this.beat);
    stopSoon(this.net);
  }
}

export class Guest {
  /* on: { message(m), lost(), back(), gone() } */
  constructor(net, { name, on, patience = PATIENCE, silent = SILENT }) {
    Object.assign(this, { net, name, on, patience, silent });
    this.link = new Link(
      (x) => {
        const ok = forPlayer(x);
        if (ok) this.on.message(ok);
      },
      () => this.net.close(this.id),
    );
    this.early = new Map(); // what arrives before join() has told us the number of the connection
  }
  async join(code) {
    const c = readCode(code);
    if (!c) return { error: 'typo' };
    this.to = c;
    this.version = await this.net.version();
    await settle(this.net);
    const r = await this.dial();
    if (!r.error) this.beat = setInterval(() => this.look(), BEAT);
    return r;
  }
  async dial() {
    const r = await this.net.join(this.to.address, this.to.port);
    if (!r || r.error) return { error: r?.error === 'ECONNREFUSED' ? 'closed' : 'unreachable' };
    if (this.over) return (this.net.close(r.id), { error: 'closed' });
    this.id = r.id;
    return new Promise((done) => {
      const timer = setTimeout(() => this.finish({ error: 'stranger' }), this.silent);
      this.hello = { done, timer };
      for (const e of this.early.get(r.id) || []) this.event(e);
      this.early.clear();
    });
  }
  finish(r) {
    const h = this.hello;
    if (!h) return;
    this.hello = null;
    clearTimeout(h.timer);
    if (r.error) {
      this.net.close(this.id);
      this.id = null;
    }
    h.done(r);
  }
  event(e) {
    if (e.id !== this.id) {
      if (e.type !== 'open' && !this.id) this.early.set(e.id, [...(this.early.get(e.id) || []), e].slice(-4));
      return;
    }
    if (this.hello) return e.type === 'close' ? this.finish({ error: 'closed' }) : this.greet(parse(e.text));
    if (e.type === 'close') return this.drop();
    this.heard = Date.now();
    this.link.receive(e.text);
  }
  greet(m) {
    const secret = String(this.to.secret);
    if (m.no) return this.finish({ error: String(m.no), version: String(m.version || '?').slice(0, 24) });
    if (m.app) {
      if (m.app !== APP || typeof m.nonce !== 'string') return this.finish({ error: 'stranger' });
      if (m.version !== this.version) return this.finish({ error: 'version', version: String(m.version).slice(0, 24) });
      this.mine = nonce();
      this.theirs = m.nonce;
      this.net.send(
        this.id,
        JSON.stringify({
          version: this.version,
          nonce: this.mine,
          proof: proof(secret, 'guest', m.nonce, this.mine),
          name: this.name,
          token: this.token,
          got: this.link.got,
        }),
      );
    } else if (this.mine && m.yes === proof(secret, 'host', this.mine, this.theirs)) {
      this.token = String(m.token);
      this.heard = Date.now();
      const id = this.id;
      this.link.attach((s) => this.net.send(id, s), m.got);
      this.finish({ name: String(m.name || '').slice(0, 24) });
    } else this.finish({ error: 'stranger' });
  }
  send(m) {
    this.link.send(m);
  }
  drop() {
    if (this.over || this.left) return;
    this.id = null;
    this.link.detach();
    this.left = Date.now();
    this.on.lost();
    this.again();
  }
  async again() {
    while (!this.over && this.left) {
      const r = await this.dial();
      if (this.over) return;
      if (!r.error) {
        this.left = null;
        return this.on.back();
      }
      if (Date.now() - this.left > this.patience || ['code', 'full', 'version', 'tries'].includes(r.error)) {
        this.left = null;
        return this.on.gone();
      }
      await new Promise((next) => setTimeout(next, 1500));
    }
  }
  look() {
    if (!this.id || this.hello) return;
    this.link.beat();
    if (Date.now() - this.heard > this.silent) {
      const id = this.id;
      this.drop();
      this.net.close(id);
    }
  }
  close() {
    this.over = true;
    clearInterval(this.beat);
    stopSoon(this.net);
  }
}
