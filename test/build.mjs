import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import fs from 'node:fs';
import { setSQL } from '../src/engine/web.js';
const SQL = await initSqlJs({
  wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)),
});
setSQL(SQL);
const { MISSIONS } = await import('../src/missions/missions.js');
const { newWorld } = await import('../src/engine/kit.js');
const { Progress } = await import('../src/missions/state.js');
let ok = 0;
for (const m of MISSIONS) {
  try {
    const w = newWorld({ speed: 0.001 });
    const r = m.build(w);
    const p = new Progress(w);
    m.steps.forEach((s) => s.check(p));
    if (r.entry && m.steps.length) ok++;
    else console.log('EMPTY', m.id);
    w.dispose();
  } catch (e) {
    console.log('BUILD FAIL', m.id, e.message);
  }
}
console.log(`${ok}/${MISSIONS.length} missions build and expose steps`);
const { buildSandbox } = await import('../src/missions/sandbox.js');
const sb = buildSandbox();
console.log(
  `sandbox: ${sb.targets.length} targets, ${sb.flags.length} flags, hosts: ${Object.keys(sb.w.hosts).join(',')}`,
);
sb.w.dispose();
const { buildLive, RedTeam } = await import('../src/missions/live.js');
const L = buildLive({ speed: 0.001 });
const rt = new RedTeam(L.w, L.web, {});
console.log('live hosts:', Object.keys(L.w.hosts).join(','));
L.w.dispose();
void rt;
process.exit(ok === MISSIONS.length ? 0 : 1);
