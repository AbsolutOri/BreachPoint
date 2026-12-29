/* Glossary checks: full coverage of the shell, no dead links, and every mission
   text links to something. Prints what each mission links with --show. */
import initSqlJs from '../node_modules/sql.js/dist/sql-wasm.js';
import fs from 'node:fs';
import { setSQL } from '../src/engine/web.js';
import { COMMANDS } from '../src/engine/commands.js';
import { MAN } from '../src/engine/man.js';
import { ENTRIES, CATEGORIES, breakdown, byId, findTerms, define, search } from '../src/glossary/match.js';
setSQL(
  await initSqlJs({
    wasmBinary: fs.readFileSync(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url)),
  }),
);
const { MISSIONS } = await import('../src/missions/missions.js');
const { CHAPTERS } = await import('../src/campaign/chapters.js');
const { newWorld } = await import('../src/engine/kit.js');
const { HINTS, forHint } = await import('../src/glossary/hints.js');
const { default: LESSONS } = await import('../src/glossary/lessons.js');
let bad = 0;
const check = (ok, msg) => {
  if (!ok) {
    bad++;
    console.log('FAIL', msg);
  }
};

for (const n of new Set([...Object.keys(COMMANDS), ...Object.keys(MAN)]))
  check(byId.has('cmd:' + n), `command without an entry: ${n}`);
for (const e of ENTRIES)
  if (e.command) check(COMMANDS[e.title], `entry for a command the shell does not have: ${e.title}`);
check(byId.size === ENTRIES.length, 'duplicate ids');
const owner = new Map();
for (const e of ENTRIES) {
  check(CATEGORIES.includes(e.cat), `unknown category on ${e.id}`);
  check(e.text && e.text.length < 420, `text missing or too long: ${e.id}`);
  for (const s of e.see) check(byId.has(s) && s !== e.id, `${e.id} points to ${s}`);
  /* a command and a term may share a spelling (host, service); two terms may not */
  for (const n of e.names) {
    const k = (e.command ? '$ ' : '') + n;
    check(!owner.has(k), `"${n}" belongs to ${owner.get(k)} and ${e.id}`);
    owner.set(k, e.id);
  }
}

const ids = (s, o) =>
  findTerms(s, o)
    .map((x) => x.entry.id)
    .join(' ');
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

/* lessons: every term teaches, and every command shown can be taken apart without gaps */
const gaps = (line, where) => {
  for (const r of breakdown(line)) check(r.means, `${where}: nothing explains "${r.part}" in: ${line}`);
};
for (const id of Object.keys(LESSONS)) check(byId.has(id), `lesson without an entry: ${id}`);
for (const e of ENTRIES) {
  check(e.command || e.how, `no lesson for ${e.id}`);
  for (const c of [...(e.examples || []), ...e.use.map((u) => u[0])]) gaps(c, e.id);
}

/* hints: every one leads to entries that teach, in missions and in campaign chapters */
let hints = 0;
const { newCase } = await import('../src/campaign/case.js'),
  chapters = [];
for (const choices of [{}, { implant: 'watch', mira: 'watch' }, { implant: 'pull', mira: 'lock' }]) {
  const c = await newCase();
  c.choices = choices;
  CHAPTERS.forEach((f) => chapters.push(f(c)));
}
for (const m of [...MISSIONS, ...chapters]) {
  const w = newWorld({ speed: 0.001 });
  m.build(w);
  const texts = [m.brief, ...m.steps.flatMap((s) => [s.do, s.hint || ''])],
    found = new Set();
  texts.forEach((s) =>
    String(s)
      .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
      .forEach((p) =>
        findTerms(p.replace(/[`*]/g, ''), { code: /^[`*]/.test(p) }).forEach((x) => found.add(x.entry.id)),
      ),
  );
  if (HINTS[m.id])
    check(
      HINTS[m.id].length === m.steps.length,
      `${m.id}: ${m.steps.length} steps but ${HINTS[m.id].length} hint links`,
    );
  m.steps.forEach((st, step) => {
    if (!st?.hint) return;
    hints++;
    const f = forHint(st.hint, { missionId: m.id, step }),
      at = `${m.id} step ${step + 1}`;
    check(f.entries.length, `${at}: the hint leads nowhere: ${st.hint}`);
    f.entries.forEach((e) => check(e.how, `${at}: ${e.id} has no lesson`));
    f.commands.forEach((c) => gaps(c, at));
    if (process.argv.includes('--show'))
      console.log(`${at}: ${f.entries.map((e) => e.title).join(', ')} | ${f.commands.join('  ##  ') || '-'}`);
  });
  w.dispose();
  check(found.size >= 3, `${m.id} links only ${found.size} terms`);
  if (process.argv.includes('--show')) console.log(`${m.id}: ${[...found].join(', ')}`);
}
console.log(
  `${ENTRIES.length} entries (${ENTRIES.filter((e) => e.command).length} commands), ${MISSIONS.length} missions, ${CHAPTERS.length} chapters, ${hints} hints checked, ${bad} problems`,
);
process.exit(bad ? 1 : 0);
