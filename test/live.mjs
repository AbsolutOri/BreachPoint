import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import fs from 'node:fs';
import { setSQL } from '../src/engine/web.js';
const SQL = await initSqlJs({
  wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)),
});
setSQL(SQL);
const { buildLive, RedTeam } = await import('../src/missions/live.js');
const { Shell } = await import('../src/engine/shell.js');
/* want: does the defender win? when: the moment of the attack at which the defender acts */
async function scenario(name, want, defend, when) {
  defend &&= [...defend];
  const L = buildLive({ speed: 0.02 });
  let result = null,
    acted = false;
  const sh = new Shell(L.w, L.w.hosts.soc, 'analyst', {}),
    io = { out: () => {}, prompt: async () => 'longpassword9', clear: () => {}, edit: () => {} };
  const act = async () => {
    acted = true;
    L.w.paused = true;
    for (const l of defend) await sh.exec(l, io);
    L.w.paused = false;
  };
  const rt = new RedTeam(L.w, L.web, {
    pace: 12,
    onEnd: (r) => (result = r),
    onNarrate: () => {
      if (when && !acted && rt?.narrated?.[when]) act();
    },
  });
  if (when && defend[0] === on) await sh.exec(defend.shift(), io); // log in first: the world stands still while the defender acts
  if (defend && !when) {
    for (const l of defend) await sh.exec(l, io);
  }
  rt.start();
  const t0 = Date.now();
  while (!result && Date.now() - t0 < 15000) await new Promise((r) => setTimeout(r, 50));
  rt.stop();
  L.w.dispose();
  const ok = !!result && result.win === want;
  console.log(
    `${ok ? 'ok    ' : 'FAILED'} ${name.padEnd(44)}: ${result ? (result.win ? 'defender wins' : 'attacker wins') + ' - ' + result.reason : 'the round never ended'}`,
  );
  return ok;
}
const on = 'ssh ops@web01',
  killAll = 'sudo pkill -u deploy';
const all = await Promise.all([
  scenario('Do nothing', false),
  scenario('Password login off', true, [
    on,
    `sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config && sudo systemctl restart ssh`,
  ]),
  scenario('Lock deploy', true, [on, 'sudo usermod -L deploy']),
  scenario('New password for deploy', true, [on, 'sudo passwd deploy']),
  scenario('Allow SSH only from the lab', true, [
    on,
    'sudo ufw allow from 10.10.0.0/16',
    'sudo ufw default deny incoming',
    'sudo ufw --force enable',
  ]),
  scenario('Stop the SSH service', true, [on, 'sudo systemctl stop ssh']),
  scenario('Remove the sudo rule', true, [on, "sudo sed -i '/find/d' /etc/sudoers"]),
  scenario('Isolate web01 once they are in', true, ['sudo isolate web01'], 'login'),
  scenario('Isolate web01 once they are root', true, ['sudo isolate web01'], 'privesc'),
  scenario('Kill the session and lock deploy', true, [on, 'sudo usermod -L deploy', killAll], 'login'),
  scenario('The same, once they are root', true, [on, 'sudo usermod -L deploy', killAll], 'privesc'),
  scenario('Kill the session but leave the hidden account', false, [on, 'sudo usermod -L deploy', killAll], 'persist'),
  scenario(
    'Kill it and delete the hidden account',
    true,
    [on, 'sudo usermod -L deploy', 'sudo deluser support', killAll],
    'persist',
  ),
]);
const good = all.every(Boolean);
console.log('\nLive mode behaves correctly:', good ? 'YES' : 'NO');
process.exit(good ? 0 : 1);
