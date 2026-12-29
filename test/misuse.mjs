/* Commands typed wrongly: a missing word, the wrong kind of file, a machine without an address.
   Every one must answer in plain words, and none may stop the window. Run: node test/misuse.mjs */
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { byId } = await import('../src/missions/missions.js');
const { strip } = await import('../src/engine/util.js');
const m = byId('for-image'),
  w = newWorld({ speed: 0.001 }),
  { entry } = m.build(w);
let bad = 0,
  broke = null;
console.error = (e) => {
  broke = e?.message || String(e);
};
const run = async (line) => {
  const sh = new Shell(w, w.hosts[entry.host], entry.user, {});
  let out = '';
  broke = null;
  const t = performance.now();
  await sh.exec(line, { out: (s) => (out += s), prompt: async () => null });
  return { out: strip(out), code: sh.last, ms: performance.now() - t };
};
const CASES = [
  ['sudo /dev/sdb', /Permission denied/],
  ['sudo bash /dev/sdb', /cannot execute binary file/],
  ['sudo /etc/shadow', /Permission denied/],
  ['service', /usage/],
  ['diff', /missing operand/],
  ['diff case/label.txt', /missing operand/],
  ['sudo chown', /missing operand/],
  ['sudo chown root', /missing operand/],
  ['scp a b', /needs a machine/],
  ['sudo useradd', /usage/],
  ['sudo userdel', /usage/],
  ['sudo usermod', /usage/],
  ['sudo useradd a/b', /invalid user name/],
  ['find / -name', /missing argument/],
  ['find / -perm', /missing argument/],
  ['sudo mount case /mnt', /is a folder/],
  ['openssl rand 100000000000', /1 to 65536/],
  ['openssl rand -hex 8', /^[0-9a-f]{16}\n$/],
  ['python3 -m http.server abc', /not a port number/],
  ['sha256sum -c case/label.txt', /no checksum|No such file/],
  ['curl http://127.0.0.1/%zz', /curl: \(7\)/],
  ['curl -H', /curl/],
  ['tshark -r', /requires an argument/],
  ['sudo ufw allow from 10.0.0.1 to any port', /port/],
];
for (const [line, want] of CASES) {
  const r = await run(line);
  const ok = want.test(r.out) && !broke && r.ms < 1500 && !/undefined|NaN|internal error/.test(r.out);
  if (!ok) {
    bad++;
    console.log('FAILED', line, JSON.stringify(r.out.slice(0, 160)), broke || '', Math.round(r.ms) + ' ms');
  }
}
/* the name of a new user may stand before or after the options */
for (const [line, name] of [
  ['sudo useradd -m -s /bin/bash ann', 'ann'],
  ['sudo useradd bob -m -s /bin/bash', 'bob'],
  ['sudo adduser cleo', 'cleo'],
]) {
  await run(line);
  if (!w.hosts[entry.host].users[name]) {
    bad++;
    console.log('FAILED', line);
  }
}
await run('sudo usermod bob -L');
if (!w.hosts[entry.host].users.bob?.locked) {
  bad++;
  console.log('FAILED sudo usermod bob -L');
}
w.dispose();
console.log(bad ? `${bad} problem(s)` : `misuse: ${CASES.length + 4} wrong or unusual lines, all answered`);
process.exit(bad ? 1 : 0);
