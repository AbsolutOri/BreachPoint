/* What a player's own windows work with: a copy of the part of the lab that this player may see, and shells whose
   other end is in the lab. Host and guest use the same code. */
export class View {
  constructor(round, send) {
    this.round = round;
    this.sendRaw = send;
    this.hosts = {};
    this.cables = [];
    this.events = [];
    this.alerts = [];
    this.packets = [];
    this.subs = new Set();
    this.shells = new Map();
    this.dead = false;
    this.ids = 0;
  }
  send(m) {
    if (!this.dead) this.sendRaw(m);
  }
  on(fn) {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
  emit(type, data = {}) {
    for (const f of [...this.subs]) f({ type, ...data });
  }
  routable(_from, ip) {
    return Object.values(this.hosts).some((h) => h.near && h.ips[0] === ip);
  }
  /* the end of the round: whatever still runs gets its prompt back */
  dispose() {
    this.dead = true;
    for (const s of this.shells.values()) s.over();
    this.subs.clear();
  }
  receive(m) {
    const sh = this.shells.get(m.term);
    if (m.t === 'hosts') {
      this.hosts = Object.fromEntries(m.list.map((h) => [h.name, { ...h, _owned: h.owned, sessions: [] }]));
      this.cables = m.cables.filter((c) => c.length === 2 && c.every((n) => Object.hasOwn(this.hosts, n)));
      this.emit('hosts');
    } else if (m.t === 'logs')
      for (const ev of m.list) {
        this.events.push(ev);
        if (this.events.length > 6000) this.events.splice(0, 1000);
        this.emit('log', { ev });
      }
    else if (m.t === 'alert') {
      this.alerts.push(m);
      this.emit('alert', { alert: m });
    } else if (m.t === 'saved') this.emit('saved', m);
    else sh?.receive(m);
  }
}

export class FarShell {
  constructor(view, entry) {
    this.view = view;
    this.id = ++view.ids;
    this.ps1 = { ...entry, dir: '~', root: false };
    this.hist = [];
    this.frames = [0];
    this.q = 0;
    this.tabs = new Map();
    view.shells.set(this.id, this);
    view.send({ t: 'open', term: this.id });
  }
  exec(line, io) {
    if (this.view.dead) return io.out('The round is over.\n');
    this.io = io;
    io.signal.addEventListener('abort', () => this.view.send({ t: 'stop', term: this.id }));
    return new Promise((done) => {
      this.done = done;
      this.view.send({ t: 'line', term: this.id, line: line.slice(0, 4000) });
    });
  }
  complete(line) {
    if (this.view.dead) return { word: '', opts: [] };
    return new Promise((done) => {
      this.tabs.set(++this.q, done);
      this.view.send({ t: 'tab', term: this.id, q: this.q, line: line.slice(0, 4000) });
    });
  }
  async receive(m) {
    if (m.t === 'out') this.io?.out(m.s);
    else if (m.t === 'clear') this.io?.clear();
    else if (m.t === 'tabs') {
      this.tabs.get(m.q)?.(m);
      this.tabs.delete(m.q);
    } else if (m.t === 'ask') {
      const v = await this.io?.prompt(m.text, m.hidden);
      this.view.send({ t: 'reply', term: this.id, q: m.q, v: v ?? null });
    } else if (m.t === 'edit')
      this.io?.edit({
        host: { name: m.host },
        path: m.path,
        user: { name: m.user },
        far: true,
        fs: {
          canCreate: () => m.ok,
          read: () => m.text,
          get: () => true,
          put: (_p, text) => this.view.send({ t: 'save', edit: m.edit, text }),
        },
      });
    else if (m.t === 'done') {
      this.ps1 = m.ps1;
      this.frames = Array(Math.max(1, Math.min(m.depth, 50))).fill(0);
      this.end();
    }
  }
  end() {
    const { done } = this;
    this.done = null;
    done?.();
  }
  over() {
    for (const f of this.tabs.values()) f({ word: '', opts: [] });
    this.tabs.clear();
    if (this.done) this.io.out('\nThe round is over.\n');
    this.end();
  }
  close() {
    this.view.shells.delete(this.id);
    this.view.send({ t: 'close', term: this.id });
  }
}
