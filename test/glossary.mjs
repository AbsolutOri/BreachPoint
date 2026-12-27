/* Glossary checks: full coverage of the shell, no dead links, and every mission
   text links to something. Prints what each mission links with --show. */
import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import fs from 'node:fs';
import { setSQL } from '../src/engine/web.js';
import { COMMANDS } from '../src/engine/commands.js';
import { MAN } from '../src/engine/man.js';
import { ENTRIES, CATEGORIES, byId, findTerms, define, search } from '../src/glossary/match.js';
setSQL(await initSqlJs({ wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)) }));
const { MISSIONS } = await import('../src/missions/missions.js');
let bad = 0; const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL', msg); } };

for (const n of new Set([...Object.keys(COMMANDS), ...Object.keys(MAN)])) check(byId.has('cmd:' + n), `command without an entry: ${n}`);
for (const e of ENTRIES) if (e.command) check(COMMANDS[e.title], `entry for a command the shell does not have: ${e.title}`);
check(byId.size === ENTRIES.length, 'duplicate ids');
const owner = new Map();
for (const e of ENTRIES) {
  check(CATEGORIES.includes(e.cat), `unknown category on ${e.id}`);
  check(e.text && e.text.length < 420, `text missing or too long: ${e.id}`);
  for (const s of e.see) check(byId.has(s) && s !== e.id, `${e.id} points to ${s}`);
  /* a command and a term may share a spelling (host, service); two terms may not */
  for (const n of e.names) { const k = (e.command ? '$ ' : '') + n; check(!owner.has(k), `"${n}" belongs to ${owner.get(k)} and ${e.id}`); owner.set(k, e.id); }
}

const ids = (s, o) => findTerms(s, o).map((x) => x.entry.id).join(' ');
const is = (s, want, o) => check(ids(s, o) === want, `"${s}" -> ${ids(s, o)} (want ${want})`);
is('Find every live host in 10.10.10.0/24', 'host cidr');
is('hint: find / -perm -4000', 'cmd:find');
is('sort | uniq -c', 'cmd:sort cmd:uniq', { code: true });
is('type:ssh_fail', '', { code: true });
is('Log in over SSH, then ssh deploy@shop.tayri.lab', 'ssh-protocol cmd:ssh');
is('cat ~/user.txt', 'cmd:cat');
is('sudo cat /root/root.txt', 'cmd:sudo cmd:cat', { code: true });
is('whichever man you ask for help', '');
check(define('NMAP')?.id === 'cmd:nmap' && define('dns')?.id === 'dns', 'define ignores case');
check(search('sql inj')[0].id === 'sql-injection' && search('nmap')[0].id === 'cmd:nmap', 'search order');

for (const m of MISSIONS) {
  const texts = [m.brief, ...m.steps.flatMap((s) => [s.do, s.hint || ''])], found = new Set();
  texts.forEach((s) => s.split(/(`[^`]+`|\*\*[^*]+\*\*)/).forEach((p) => findTerms(p.replace(/[`*]/g, ''), { code: /^[`*]/.test(p) }).forEach((x) => found.add(x.entry.id))));
  check(found.size >= 3, `${m.id} links only ${found.size} terms`);
  if (process.argv.includes('--show')) console.log(`${m.id}: ${[...found].join(', ')}`);
}
console.log(`${ENTRIES.length} entries (${ENTRIES.filter((e) => e.command).length} commands), ${MISSIONS.length} missions checked, ${bad} problems`);
process.exit(bad ? 1 : 0);
