/* Scripting missions solved in another way, or not quite: what does the lab check say?
   node test/scripting.mjs */
import './sql.mjs';
const { byId } = await import('../src/missions/missions.js');
const { newWorld } = await import('../src/engine/kit.js');
const { Shell } = await import('../src/engine/shell.js');
const { strip } = await import('../src/engine/util.js');
const { mistake } = await import('../src/engine/syntax.js');

let n = 0,
  bad = 0;
const check = (ok, what) => {
  n++;
  if (ok) return;
  bad++;
  console.log('FAILED', what);
};
const open = (id) => {
  const w = newWorld({ speed: 0.001 }),
    m = byId(id),
    { entry } = m.build(w),
    sh = new Shell(w, w.hosts[entry.host], entry.user, {});
  const io = { prompt: async () => null, clear() {}, edit() {} };
  const run = async (line) => {
    let out = '';
    await sh.exec(line, { ...io, out: (s) => (out += strip(String(s))) });
    return out;
  };
  return { w, m, run };
};
const sample = (id, has) => byId(id).steps.find((s) => s.script?.includes(has)).script;
const swap = (text, from, to) => {
  if (!text.includes(from)) throw Error(`the sample has no ${from}`);
  return text.replaceAll(from, to);
};

/* every sample reads without a mistake */
for (const id of ['sc-loop', 'sc-pin', 'sc-tickets', 'sc-fleet', 'sc-guard', 'sc-watch'])
  for (const s of byId(id).steps)
    if (typeof s.script === 'string') check(!mistake(s.script), `${id}: a sample has a mistake`);

/* what the check says about a script: the texts of the lines that fail */
async function judge(id, file, text, { owner, mode, host = 'web01', as = 'ops' } = {}) {
  const { w, m } = open(id),
    h = w.hosts[host];
  h.fs.put(file, text, { owner: owner || as, mode: mode || 0o755 });
  const signal = { aborted: false };
  setTimeout(() => (signal.aborted = true), 1500).unref();
  await w.run(h, as, `bash ${file}`, { signal });
  const rows = await m.audit(w);
  w.dispose();
  return rows.filter((r) => !r[0]).map((r) => r[1]);
}

{
  const good = sample('sc-guard', 'auth.log'),
    guard = async (name, text, want) => {
      const got = await judge('sc-guard', '/home/ops/guard.sh', text);
      if (!want) return check(!got.length, `guard, ${name}: fails at "${got[0]}"`);
      check(
        got.some((t) => want.test(t)),
        `guard, ${name}: should fail at ${want}, got ${JSON.stringify(got)}`,
      );
    };
  await guard('the sample', good);
  await guard('without -x', swap(good, '-qxF', '-qF'), /203\.0\.113\.7 as well/);
  await guard('more than the limit', swap(good, '-lt', '-le'), /is out/);
  await guard('without a limit', swap(good, '-lt 5', '-lt 1'), /fewer/);
  await guard('without the list', swap(good, 'grep -qxF', 'false'), /allow\.txt/);
  await guard('rule at the end', swap(good, 'ufw insert 1 deny', 'ufw deny'), /is out/);
  await guard(
    'addresses written down by hand',
    'for ip in 203.0.113.7 203.0.113.9; do sudo ufw insert 1 deny from $ip; done',
    /./,
  );
  await guard(
    'with awk and a pipe',
    `sudo grep "Failed password" /var/log/auth.log | grep -oE "([0-9]+\\.){3}[0-9]+" | sort | uniq -c |
while read n ip; do
  (( n >= 5 )) || continue
  grep -qxF "$ip" ~/allow.txt && continue
  sudo ufw insert 1 deny from "$ip"
done`,
  );
  await guard(
    'with a function and [[ ]]',
    `ours() { while read -r a; do [[ $a == "$1" ]] && return 0; done < /home/ops/allow.txt; return 1; }
for ip in $(sudo grep "Failed password" /var/log/auth.log | grep -o "from [0-9.]*" | cut -d' ' -f2 | sort -u); do
  n=$(sudo grep "Failed password" /var/log/auth.log | grep -c "from $ip ")
  if [[ $n -ge 5 ]] && ! ours "$ip"; then sudo ufw insert 1 deny from $ip; fi
done`,
  );
  await guard('never ends', good + '\nwhile true; do sleep 1; done', /comes to an end/);
}

{
  const good = sample('sc-watch', 'golden='),
    watch = async (name, text, want) => {
      const got = (await judge('sc-watch', '/usr/local/bin/watch.sh', text, { as: 'root' })).filter(
        (t) => !/starts it by itself/.test(t),
      );
      if (!want) return check(!got.length, `watch, ${name}: fails at "${got[0]}"`);
      check(
        got.some((t) => want.test(t)),
        `watch, ${name}: should fail at ${want}, got ${JSON.stringify(got)}`,
      );
    };
  await watch('the sample', good);
  await watch('without quotes', swap(swap(good, '"$file"', '$file'), '"$golden/$name"', '$golden/$name'), /space/);
  await watch('deletes the evidence', swap(good, 'mv "$file" /srv/quarantine/', 'rm "$file"'), /evidence/);
  await watch('only repairs', good.split('for file in')[0], /does not belong/);
  await watch('never ends', `while true; do\n${good}\nsleep 5\ndone`, /comes to an end/);
  await watch(
    'copies everything',
    `cd ${good.match(/site=(\S+)/)[1]}
for f in *; do [ -e "${good.match(/golden=(\S+)/)[1]}/$f" ] || mv "$f" /srv/quarantine/; done
cp ${good.match(/golden=(\S+)/)[1]}/* .`,
  );
}

/* options behind the name of the machine belong to the far side */
{
  const { w, run } = open('sc-fleet');
  const m = byId('sc-fleet')._keep;
  check(/^[-d]\S{9}/m.test(await run(`ssh ops@${m} ls -l /etc`)), 'ssh HOST ls -l gives a long list');
  check(/hi x/.test(await run(`echo 'echo hi $1' | ssh ops@${m} bash -s x`)), 'ssh HOST bash -s reads the script');
  w.dispose();
}

console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
