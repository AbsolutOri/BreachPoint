import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import fs from 'node:fs';
import { setSQL } from '../src/engine/web.js';
const SQL = await initSqlJs({ wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)) });
setSQL(SQL);
const { buildLive, RedTeam } = await import('../src/missions/live.js');
const { Shell } = await import('../src/engine/shell.js');
async function scenario(name, defend) {
  const L = buildLive({ speed: 0.02 });
  let result = null;
  const rt = new RedTeam(L.w, L.web, { pace: 20, onEnd: (r) => (result = r), onNarrate: () => {} });
  const sh = new Shell(L.w, L.w.hosts.soc, 'analyst', {});
  const io = { out: () => {}, prompt: async () => null, clear: () => {}, edit: () => {} };
  if (defend) await defend(sh, io, L);
  rt.start();
  const t0 = Date.now(); while (!result && Date.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 50));
  rt.stop(); L.w.dispose();
  console.log(`${name.padEnd(26)}: ${result ? (result.win ? 'DEFENDER WINS' : 'ATTACKER WINS') : 'timeout'}`);
  return result;
}
const r1 = await scenario('Do nothing', null);
const r2 = await scenario('Disable password auth', async (sh, io) => { await sh.exec('ssh ops@web01', io); await sh.exec(`sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config && sudo systemctl restart ssh`, io); });
const r3 = await scenario('Lock the deploy account', async (sh, io) => { await sh.exec('ssh ops@web01', io); await sh.exec('sudo usermod -L deploy', io); });
const r4 = await scenario('Isolate web01 after breach', async (sh, io, L) => { L.w.after(4000, async () => { await sh.exec('sudo isolate web01', io); }); });
const ok = r1 && !r1.win && r2?.win && r3?.win;
console.log('\nLive mode behaves correctly:', ok ? 'YES' : 'NO (r4 isolate=' + (r4?.win) + ')');
process.exit(ok ? 0 : 1);
