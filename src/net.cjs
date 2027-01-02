/* The only part of the app that touches a real network, and only for a multiplayer match: lines of text over TCP
   between two copies of Breachpoint. It listens while somebody hosts, and never looks at what the lines say. */
const net = require('net');
const os = require('os');

const PORTS = [47610, 47611, 47612, 47613, 47614, 47615, 47616, 47617];
const MAX_LINE = 2e6,
  MAX_WAITING = 32e6,
  MAX_GUESTS = 6;
const VIRTUAL = /vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|loopback|bluetooth/i;

/* this computer's addresses, the most likely one first */
function addresses(list = os.networkInterfaces()) {
  const all = Object.entries(list).flatMap(([name, l]) =>
    l.filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address })),
  );
  const rank = ({ name, address }) =>
    (VIRTUAL.test(name) ? 10 : 0) +
    (/^169\.254\./.test(address) ? 20 : 0) +
    (/^192\.168\./.test(address) ? 0 : /^(10|172\.(1[6-9]|2\d|3[01]))\./.test(address) ? 1 : 2);
  return all.sort((a, b) => rank(a) - rank(b));
}

/* tell(event): { type: 'open' | 'line' | 'close', id, from?, text? } */
function createNet(tell, { own = addresses, timeout = 7000 } = {}) {
  let server = null,
    ids = 0;
  const wires = new Map();

  function adopt(socket, from) {
    const id = ++ids;
    let parts = [],
      size = 0;
    wires.set(id, socket);
    socket.setEncoding('utf8');
    socket.setNoDelay(true);
    socket.on('data', (s) => {
      const lines = s.split('\n');
      for (let i = 0; i < lines.length; i++) {
        parts.push(lines[i]);
        size += lines[i].length;
        if (size > MAX_LINE) return socket.destroy();
        if (i === lines.length - 1) break;
        const text = parts.join('');
        parts = [];
        size = 0;
        if (text) tell({ type: 'line', id, text });
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => {
      if (wires.delete(id)) tell({ type: 'close', id });
    });
    if (from) tell({ type: 'open', id, from });
    return id;
  }

  const listen = (address, port) =>
    new Promise((done) => {
      const s = net.createServer((socket) => {
        if (s !== server || wires.size >= MAX_GUESTS) return socket.destroy();
        adopt(socket, socket.remoteAddress || '?');
      });
      s.once('error', (e) => done({ error: e.code || 'failed' }));
      s.listen({ host: address, port, exclusive: true }, () => {
        s.removeAllListeners('error');
        s.on('error', () => {});
        done({ s });
      });
    });

  function stop() {
    server?.close();
    server = null;
    for (const [id, socket] of [...wires]) {
      wires.delete(id);
      socket.destroy();
    }
  }

  return {
    addresses: () => own(),
    async host(address) {
      stop();
      if (!own().some((a) => a.address === address)) return { error: 'address' };
      let last;
      for (let i = 0; i < PORTS.length; i++) {
        last = await listen(address, PORTS[i]);
        if (last.s) {
          server = last.s;
          return { port: i };
        }
        if (last.error !== 'EADDRINUSE' && last.error !== 'EACCES') break;
      }
      return { error: last.error };
    },
    join(address, port) {
      if (!net.isIPv4(String(address)) || !PORTS[port]) return Promise.resolve({ error: 'address' });
      return new Promise((done) => {
        const socket = net.connect({ host: address, port: PORTS[port] });
        const fail = (error) => {
          clearTimeout(timer);
          socket.destroy();
          done({ error });
        };
        const timer = setTimeout(() => fail('ETIMEDOUT'), timeout);
        socket.on('error', (e) => fail(e.code || 'failed'));
        socket.once('connect', () => {
          clearTimeout(timer);
          done({ id: adopt(socket) });
        });
      });
    },
    send(id, text) {
      const socket = wires.get(id);
      if (!socket || typeof text !== 'string' || text.length > MAX_LINE || text.includes('\n')) return;
      if (socket.writableLength > MAX_WAITING) socket.destroy();
      else socket.write(text + '\n');
    },
    close: (id) => void wires.get(id)?.end(),
    stop,
  };
}
module.exports = { createNet, addresses, PORTS };
