/* The script language of the simulated shell. Every expected output below comes from a real bash 5.
   node test/script.mjs [--real] compares with the bash of this computer instead. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import './sql.mjs';
const { newWorld, attacker } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { strip } = await import('../src/engine/util.js');
const { unfinished, mistake } = await import('../src/engine/syntax.js');

const FILES = {
  'list.txt': 'one\ntwo words\nthree\n',
  'users.csv': 'nora,admin,3\nsam,guest,12\nines,guest,7\n',
  'log.txt': 'fail 10.0.0.1\nok 10.0.0.2\nfail 10.0.0.1\nfail 10.0.0.3\n',
};
const CASES = [
  ['for', 'for i in 1 2 3; do echo "n $i"; done'],
  ['range', 'for i in {8..11} {a..c} x{1,2}y {03..01}; do printf "%s " $i; done; echo'],
  ['words of a variable', 'l="a b  c"; for x in $l; do echo "[$x]"; done; for x in "$l"; do echo "[$x]"; done'],
  ['files', 'for f in *.txt; do echo "$f"; done'],
  ['C style', 'for ((i=0; i<6; i+=2)); do echo $i; done'],
  ['while and math', 'n=3; while [ $n -gt 0 ]; do echo $n; n=$((n-1)); done; echo "end $n"'],
  ['until', 'n=0; until (( n >= 3 )); do ((n++)); done; echo $n'],
  ['break continue', 'for i in 1 2 3 4 5; do [ $i = 2 ] && continue; [ $i = 4 ] && break; echo $i; done'],
  ['break 2', 'for a in 1 2; do for b in 1 2; do echo $a$b; [ $b = 1 ] && break 2; done; done; echo out'],
  [
    'if',
    'for n in 1 5 9; do if [ $n -lt 3 ]; then echo small; elif [ $n -lt 7 ]; then echo mid; else echo big; fi; done',
  ],
  ['if command', 'if grep -q fail log.txt; then echo yes; fi; if ! grep -q zzz log.txt; then echo no; fi'],
  [
    'case',
    'for x in start-1 stop 7 zz; do case $x in start*) echo A;; stop|halt) echo B;; [0-9]) echo C;; *) echo D;; esac; done',
  ],
  ['case lines', 'x=b\ncase "$x" in\n  a)\n    echo one\n    ;;\n  b)\n    echo two\n    echo more\n    ;;\nesac'],
  ['read', 'while read -r a b; do echo "$b|$a"; done < log.txt'],
  ['read csv', 'while IFS=, read -r name role n; do echo "$name=$n"; done < users.csv; echo "a b"'],
  ['read whole lines', 'while IFS= read -r l; do echo "<$l>"; done < list.txt'],
  ['count in a loop', 'n=0; while read -r a b; do if [ "$a" = fail ]; then n=$((n+1)); fi; done < log.txt; echo $n'],
  ['count behind a pipe', 'n=0; cat log.txt | while read -r a b; do n=$((n+1)); done; echo $n'],
  ['count from a command', 'n=0; while read -r a b; do n=$((n+1)); done < <(grep fail log.txt); echo $n'],
  ['loop into a pipe', 'for i in 3 1 2; do echo $i; done | sort | head -2'],
  ['loop into a file', 'for i in 1 2; do echo $i; done > out1; echo x >> out1; cat out1'],
  ['here string', 'read a b <<< "1 2 3"; echo "$a-$b"'],
  ['here document', "n=5\ncat <<EOF\nhi $n\n  $((n*2)) \\$n\nEOF\ncat <<'X'\n$n\nX\necho done"],
  ['function', 'f() { local v=$1; echo "$v $# $2"; return 3; }; v=9; f a "b c"; echo $? $v'],
  ['function lines', 'say() {\n  echo "say $*"\n}\nfunction two { echo 2; }\nsay a b\ntwo'],
  ['recursion', 'f() { if (( $1 < 2 )); then echo 1; else echo $(( $1 * $(f $(($1-1))) )); fi; }; f 5'],
  ['quotes in $( )', 'x="$(grep "fail 10.0.0.3" log.txt)"; echo "$x"; echo "$(echo "a  b")" $(echo "a  b")'],
  ['nested $( )', 'echo $(echo $(echo $(echo deep)))'],
  ['defaults', 'echo ${a:-none} "${a:-x y}"; a=1; echo ${a:-none} ${a:+set} ${#a}'],
  ['cutting', 'f=/var/log/auth.log.gz; echo ${f##*/} ${f%.*} ${f%%.*} ${f#*/} ${f/log/LOG} ${f//log/LOG}'],
  ['slices', 's=abcdef; echo ${s:2} ${s:1:3} ${s: -2} ${s^^} ${s^}'],
  [
    'math',
    'echo $((2+3*4)) $(((2+3)*4)) $((17/5)) $((17%5)) $((2**8)) $((3>2)) $((5==5 && 0)) $((-7/2)); x=4; echo $((x*x)) $((x++)) $x $((1?2:3))',
  ],
  [
    'tests',
    '[ -f log.txt ] && echo f; [ -d . ] && echo d; [ -e nope ] || echo e; [ -z "" ] && echo z; [ a != b ] && echo ne; [ 3 -ge 3 -a 1 -lt 2 ] && echo a; test -n x && echo n; [ ! -f nope ] && echo not',
  ],
  [
    '[[ ]]',
    'x=abc.log; [[ $x == *.log ]] && echo glob; [[ $x == "*.log" ]] || echo quoted; [[ $x =~ ^(abc|x)\\.l ]] && echo re; [[ -n $x && ( 1 -gt 2 || 2 -gt 1 ) ]] && echo both',
  ],
  [
    'codes',
    'true; echo $?; false; echo $?; ! true; echo $?; false || echo or; true && echo and; false && echo never; echo $?',
  ],
  [
    'code of a variable',
    'x=$(false); echo $?; x=a; echo $?; if ! y=$(cat nope 2>/dev/null); then echo no; fi; z=$(echo k) && echo $z',
  ],
  ['append', 'l=a; l+=" b"; l+=c; echo "$l"'],
  ['one-time variable', 'x=1; x=2 true; echo $x; IFS=: read a b <<< "1:2"; echo "$a $b"'],
  ['assign keeps spaces', 'x=$(echo "a  b"); echo "$x"; y=$x; echo "$y"'],
  ['empty word', 'e=; set -- a "" $e b; echo $#'],
  [
    'each argument',
    'set -- "a b" c; for x in "$@"; do echo "[$x]"; done; for x; do echo "<$x>"; done; shift; echo $1 $#',
  ],
  [
    'errors',
    'for i in 1 2; do cat nope$i 2>/dev/null || echo "no $i"; done; echo x >&2 2>/dev/null; { echo a; cat nope; } 2>/dev/null',
  ],
  ['seq', 'for i in $(seq 2 4); do echo $i; done; seq -w 8 10; seq 1 2 5'],
  ['set -e', 'set -e\nif false; then echo no; fi\nfalse || echo ok\nfalse\necho never'],
  ['exit in a loop', 'for i in 1 2 3; do echo $i; [ $i = 2 ] && exit 4; done; echo never'],
  ['comments', '# first\necho a # b\n\n  # c\necho "#d"'],
  ['long line', 'echo a \\\n  b'],
  ['printf', 'printf "%-6s|%3d|\\n" ab 5 cde 12; printf "%03d\\n" 7'],
  ['pipe over lines', 'cat log.txt |\n  grep fail |\n  sort |\n  uniq -c | while read n a b; do echo "$b $n"; done'],
  ['star in quotes', 'echo "*.txt" \'*.txt\' \\*.txt; x="*.txt"; echo "$x"; echo $x'],
  ['uniq and awk', "awk '$1 == \"fail\" {print $2}' log.txt | sort | uniq -c | sort -rn | awk '{print $2}' | head -1"],
  ['if with a pipe', 'if [ "$(grep -c fail log.txt)" -ge 3 ]; then echo "3 or more"; fi'],
  ['syntax keeps the start', 'echo one\necho two\nfor i in 1; do echo x'],
];
let n = 0,
  bad = 0;
const check = (ok, what) => {
  n++;
  if (ok) return;
  bad++;
  console.log('FAILED', what);
};
async function sim(text, more = {}) {
  const w = newWorld({ speed: 0.001 }),
    h = attacker(w),
    sh = new Shell(w, h, 'learner', {});
  let out = '',
    err = '';
  for (const [f, c] of Object.entries({ ...FILES, ...more, 's.sh': text }))
    h.fs.put(`/home/learner/t/${f}`, c, { owner: 'learner' });
  h.fs.get('/home/learner/t').owner = 'learner';
  await sh.exec('cd t', { out() {} });
  const code = await sh.exec('bash s.sh', { out: (s) => (out += s), err: (s) => (err += s), prompt: async () => null });
  return { out: strip(out), err: strip(err), code, w, h, sh };
}
const WANT = new URL('./script.json', import.meta.url);
const real = process.argv.includes('--real');
const want = real ? {} : JSON.parse(fs.readFileSync(WANT, 'utf8'));
if (real) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bash-'));
  for (const [name, text] of CASES) {
    for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f));
    for (const [f, c] of Object.entries(FILES)) fs.writeFileSync(path.join(dir, f), c);
    fs.writeFileSync(path.join(dir, 's.sh'), text);
    const r = spawnSync('bash', ['s.sh'], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, LC_ALL: 'C' } });
    want[name] = [r.stdout, r.status];
  }
  if (process.argv.includes('--save')) fs.writeFileSync(WANT, JSON.stringify(want, null, 1) + '\n');
}
for (const [name, text] of CASES) {
  const r = await sim(text);
  const [out, code] = want[name] || [];
  check(
    r.out === out && r.code === code,
    `${name}\n--- bash (${code})\n${out}--- here (${r.code})\n${r.out}--- errors\n${r.err}`,
  );
}

/* mistakes name the line they are on */
const says = async (text, re, more) => {
  const r = await sim(text, more);
  check(re.test(r.err), `"${text}" should say ${re}, and says:\n${r.out}${r.err}`);
  return r;
};
await says('echo a\n\nfoo bar', /^s\.sh: line 3: foo: command not found$/m);
await says('for i in 1 2\n  echo $i\ndone', /line 2: syntax error near unexpected token `echo'/);
await says('if true; then\n  echo a\n', /syntax error: unexpected end of file/);
await says('echo a\ndone', /line 2: syntax error near unexpected token `done'/);
await says('echo "a', /unexpected EOF while looking for matching/);
await says('x=abc\nif [ $x -gt 3 ]; then echo a; fi', /line 2: \[: abc: integer expression expected/);
await says('x=5; if [$x = 3 ]; then echo a; fi', /line 1: \[5: command not found/);
await says('a=(1 2 3)', /lists in brackets/);
await says('echo $((1/0))', /division by 0/);
await says('f() { f; }; f', /call itself/);
await says('x=aaaaaaaaaa; while true; do x=$x$x; done', /grown too long/);
await says('#!/usr/bin/env python3\nprint(1)', /written in bash/);
check(mistake('for i in 1; do\n echo\ndone') === null, 'a good script has no mistake');
check(mistake('echo a\nif true; then\nfi')?.line === 3, 'the editor knows the line of a mistake');
check(unfinished('for i in 1 2; do') && unfinished('cat <<EOF\na') && unfinished('f() {'), 'open blocks wait');
check(!unfinished('for i in 1; do echo; done') && !unfinished('echo done; fi'), 'closed blocks do not wait');

/* loops can be stopped, and a loop without an end stops by itself */
{
  const w = newWorld({ speed: 0.001 }),
    h = attacker(w),
    sh = new Shell(w, h, 'learner', {});
  const ac = new AbortController();
  let out = '';
  const io = { out: (s) => (out += s), prompt: async () => null, signal: ac.signal };
  setTimeout(() => ac.abort(), 60);
  const t = Date.now();
  await sh.exec('while true; do x=1; done; echo after', io);
  check(Date.now() - t < 1000 && /\^C/.test(out) && !/after/.test(out) && sh.last === 130, 'Ctrl+C ends a loop');
  check(sh.frames.length === 1, 'nothing is left behind after Ctrl+C');
  out = '';
  await sh.exec('while :; do :; done', { ...io, signal: undefined });
  check(/Does this loop ever end/.test(out), 'a loop without an end stops');
  /* at the prompt */
  out = '';
  const run = async (l) => {
    out = '';
    await sh.exec(l, { out: (s) => (out += s), prompt: async () => 'typed in' });
    return strip(out);
  };
  check((await run('read -p "name? " n; echo "hi $n"')) === 'hi typed in\n', 'read asks at the prompt');
  await run('f() { echo "f $1"; }');
  check((await run('f 1')) === 'f 1\n', 'a function typed at the prompt stays');
  await run('printf \'#!/bin/bash\\necho "$0 $1 $#"\\nexit 7\\n\' > a.sh');
  check(/Permission denied/.test(await run('./a.sh x')), 'a script needs its x');
  await run('chmod +x a.sh');
  check((await run('./a.sh x y; echo $?')) === 'a.sh x 2\n7\n', 'arguments and exit code');
  check((await run('bash -c "exit 3"; echo $?')) === '3\n', 'bash -c with exit');
  check((await run('sudo bash -c "whoami"')) === 'root\n', 'a script as root');
  check(
    /\+ echo \S+ x 0/.test(await run('bash -x a.sh')) || /\+ echo/.test(await run('bash -x a.sh')),
    'bash -x shows each command',
  );
  await run('echo "if true" > b.sh');
  check(/unexpected end/.test(await run('bash -n b.sh')), 'bash -n finds mistakes');
  check((await run('set -e; false; echo still here')) === 'still here\n', 'set -e does not end the login');
  check((await run('exit 5; echo x')).includes('base shell'), 'exit at the prompt');
}
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
