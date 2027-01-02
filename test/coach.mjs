/* The mistake coach: types wrong commands into real labs and prints what the knight would say.
   Also replays the commands from every mission hint, to be sure the coach never interrupts a learner who does it right. */
import './sql.mjs';
const { newWorld, attacker, shopHost, soc, opsUser, opsSudo } = await import('../src/engine/kit.js');
const { coach } = await import('../src/engine/coach.js');
const { Shell } = await import('../src/engine/shell.js');
let bad = 0;
const show = process.argv.includes('-v');
function lab() {
  const w = newWorld({ speed: 0.001 });
  attacker(w, {
    files: {
      '/home/learner/notes.txt': { c: 'Alpha beta\n', owner: 'learner' },
      '/home/learner/.secret': { c: 'x', owner: 'learner' },
      '/home/learner/loot/a.txt': { c: '1\n', owner: 'learner' },
      '/home/learner/run.sh': { c: 'echo hi\n', owner: 'learner' },
    },
  });
  shopHost(w, {
    site: { users: [] },
    users: { ...opsUser, deploy: { pass: 'dragon2025', keys: ['KEY-learner'] } },
    sudoers: opsSudo,
  });
  return w;
}
async function type(w, sh, line, answers = []) {
  let ev = null;
  const off = w.on((e) => {
    if (e.type === 'cmd') ev = e;
  });
  await sh.exec(line, { out() {}, prompt: async () => answers.shift() ?? null });
  off();
  return coach(ev, w);
}
async function say(line, want, o = {}) {
  const w = lab(),
    sh = new Shell(w, w.hosts.tayri, 'learner');
  for (const l of o.first || []) await sh.exec(l, { out() {}, prompt: async () => null });
  const t = await type(w, sh, line, o.answers);
  const ok = want === null ? !t : !!t && want.test(t.text) && t.text.length < 130;
  if (!ok) bad++;
  if (!ok || show) console.log(ok ? 'ok    ' : 'FAILED', line, '->', t?.text ?? '(quiet)');
  w.dispose();
}
await say('nmpa web01', /mean `nmap`/);
await say('sl', /no command `sl`/);
await say('Ls', /small letters/);
await say('cd..', /space missing/);
await say('ls-la', /space missing/);
await say('dir', /`ls`/);
await say('ipconfig', /ip addr/);
await say('notes.txt', /is a file/);
await say('10.10.10.20', /is an address/);
await say('FLAG{abc}', /`submit`/);
await say('$ ls', /prompt/);
await say('blorp', /`help`/);
await say('nmap web01', /own machine/, { first: ['ssh deploy@web01'] });
await say('cat note.txt', /mean `notes.txt`/);
await say('cat Notes.txt', /Capital letters/);
await say('cat secret', /There is no/);
await say('cat .secre', /There is no/);
await say('cd etc', /starts with/);
await say('cat notes.txt', /home folder/, { first: ['cd /tmp'] });
await say('cat notes.txt', /own machine/, { first: ['ssh deploy@web01'] });
await say('cat /var/log/auht.log', /auth\.log/);
await say('cat loot', /is a folder/);
await say('cd notes.txt', /only goes into folders/);
await say('rm loot', /`-r`/);
await say('cat /etc/shadow', /`sudo`/);
await say('cat /etc/shadow', /ls -l/, { first: ['ssh deploy@web01'] });
await say('cd /root', /sudo ls/);
await say('./run.sh', /not marked/);
await say('sudo echo hi > /etc/motd', /sudo tee/);
await say('echo "hi', /pairs/);
await say('ls >', /file name/);
await say('| wc', /both sides/);
await say('curl http://shop.tayri.lab/search?q=a&x=1', /quotes/);
await say('curl "http://shop.tayri.lab/search?q=a&x=1"', null);
await say('grep alpha notes.txt', /`-i`/);
await say('grep zeta notes.txt', null);
await say('grep -i alpha notes.txt', null);
await say('ssh web01', /USER@web01/, { answers: ['a', 'b', 'c'] });
await say('ssh deploy@web1', /mean `web01`/);
await say('ssh nora@web01', /did not accept/, { answers: ['a', 'b', 'c'] });
await say('ssh deploy@db77', /No machine/);
await say('ping shop.tayri.lb', /shop\.tayri\.lab/);
await say('sudo ls', /no sudo rights/, { first: ['ssh deploy@web01'] });
await say('nmap', /man nmap/);
await say('man nmp', /`nmap`/);
await say('kill 99999', /Nothing runs/);
await say('kill 1', /belongs to root/);
await say('systemctl status ngnix', /`nginx`/, { first: ['ssh deploy@web01'] });
await say('submit abc', null);
await say('chmod foo notes.txt', /640/);
await say('nc -zv web01 81', null);
await say('ls', null);
await say('echo $HOME', null);
/* scripts */
await say('for i in 1 2; echo $i; done', /`do`/);
await say('if [ 1 = 1 ] then echo hi; fi', /missing `then`/);
await say('then echo hi', /too early.*`if`/);
await say('do echo hi', /too early.*`for`/);
await say('bash -c "for i in 1 2; do echo"', /never closed/);
await say('[1 = 1]', /space behind/);
await say('[ 1 = 1', /at the end/);
await say('x = 5', /No spaces/);
await say('bash a.sh', /Line 1.*`echo`/, { first: ['echo "ehco hi" > a.sh'] });
await say('bash a.sh', /Line 1.*`=`/, { first: ['echo "x = 5" > a.sh'] });
await say('bash run.sh', null);
await say('for i in 1 2; do echo $i; done', null);
await say('find / -nmae x', /-name/);
/* nothing the coach says may name a hidden file */
{
  const w = lab(),
    sh = new Shell(w, w.hosts.tayri, 'learner');
  for (const l of ['cat secret', 'cat .secrt', 'cat secre', 'ls secret', 'cd secret']) {
    const t = await type(w, sh, l);
    if (/\.secret/.test(t?.text || '')) {
      bad++;
      console.log('FAILED names a hidden file:', l, t.text);
    }
  }
  w.dispose();
}
/* the forensics bench */
{
  const { bench } = await import('../src/engine/kit.js'),
    { buildDisk } = await import('../src/engine/disk.js');
  const w = newWorld({ speed: 0.001 }),
    img = buildDisk([{ path: '/a.jpg', c: '\xff\xd8\xff\0\xff\xd9' }]);
  bench(w, { disks: { sdb: img }, files: { '~/s.dd': img } });
  const sh = new Shell(w, w.hosts.bench, 'analyst');
  for (const [l, want] of [
    ['fls s.dd', /`mmls`/],
    ['fls -o 63 s.dd', /sector 63/],
    ['sudo mount s.dd /mnt', /by 512/],
    ['sudo mount -o ro,offset=512 s.dd /mnt', /times 512/],
    ['icat -o 2048 s.dd 99', /`fls`/],
    ['cat s.dd', /`strings`/],
    ['dd /dev/sdb', /NAME=VALUE/],
    ['cat /dev/sdb', /`sudo`/],
    ['vol -f s.dd windows.pslist', /`mmls`/],
    ['sudo blockdev --setro /dev/sdb', null],
    ['sudo dd if=s.dd of=/dev/sdb', /locked/],
    ['sudo mount -o ro,loop,offset=1048576 s.dd /mnt', null],
    ['sudo rm /mnt/a.jpg', /read-only/],
    ['mkdir f', null],
    ['touch f/x', null],
    ['foremost -i s.dd -o f', /new folder/],
    ['fsl s.dd', /`fls`/],
  ]) {
    const t = await type(w, sh, l),
      ok = want === null ? !t : !!t && want.test(t.text) && t.text.length < 140;
    if (!ok) bad++;
    if (!ok || show) console.log(ok ? 'ok    ' : 'FAILED', l, '->', t?.text ?? '(quiet)');
  }
  w.dispose();
}
void soc;
console.log(bad ? `\n${bad} problem(s)` : 'coach: ok');
process.exit(bad ? 1 : 0);
