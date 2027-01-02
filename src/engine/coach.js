import { COMMANDS, sudoRules } from './commands.js';
import { MAN } from './man.js';
import { norm, dirname, basename } from './fs.js';

/* One short line about what went wrong with the last command: coach(ev, w) returns { key, text } or null.
   It never names hidden files, and stays quiet when the failure is the finding (a refused or silent port). */

/* edits between two words; swapping two neighbours counts as one */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
export function nearest(word, list) {
  const most = word.length <= 2 ? 0 : word.length <= 5 ? 1 : 2;
  let best = null,
    at = most + 1;
  for (const x of list) {
    if (x === word || Math.abs(x.length - word.length) > most) continue;
    const n = distance(word.toLowerCase(), x.toLowerCase());
    if (n < at || (n === at && best && x[0] === word[0] && best[0] !== word[0])) {
      best = x;
      at = n;
    }
  }
  return best;
}

const WINDOWS = {
  dir: 'ls',
  cls: 'clear',
  ipconfig: 'ip addr',
  copy: 'cp',
  move: 'mv',
  del: 'rm',
  erase: 'rm',
  tracert: 'traceroute',
  notepad: 'nano',
  tasklist: 'ps aux',
  taskkill: 'kill',
  md: 'mkdir',
  findstr: 'grep',
  ren: 'mv',
  systeminfo: 'uname -a',
};
const NETTRACKS = ['Networking Basics', 'Traffic Analysis', 'Network Defense'];
const q = (s) => `\`${s}\``;
const home = (w) => Object.values(w.hosts).find((h) => h.kind === 'you');
const fullSudo = (h, u) => u.uid !== 0 && sudoRules(h, u).some((r) => r.cmds.includes('ALL'));
const visible = (h, u, dir) =>
  h.fs.get(dir)?.type === 'd' && h.fs.can(u, dir, 'r') ? h.fs.list(dir).filter((n) => n[0] !== '.') : [];

function unknownCommand(name, ev, w, h, u) {
  const here = [...Object.keys(COMMANDS).filter((k) => COMMANDS[k].builtin), ...h.fs.list('/usr/bin')],
    has = (n) => here.includes(n);
  if (/^FLAG\{/i.test(name)) return 'That is a flag, not a command. Hand it in with `submit` in front of it.';
  if (name === '$' || name === '#') return `The ${q(name)} is only the prompt. Type what comes after it.`;
  if (/^(\d{1,3}\.){3}\d{1,3}(\/\d+)?$/.test(name) || /^https?:/.test(name))
    return `${q(name)} is an address. Say what to do with it first, then the address.`;
  if (WINDOWS[name.toLowerCase()]) return `That is the Windows name. Here it is ${q(WINDOWS[name.toLowerCase()])}.`;
  if (name !== name.toLowerCase() && has(name.toLowerCase()))
    return `Commands are case sensitive. Write ${q(name.toLowerCase())} in small letters.`;
  const glued = name.match(/^([a-z]+)([.~/-].*)$/);
  if (glued && has(glued[1])) return `There is a space missing after ${q(glued[1])}.`;
  const me = home(w);
  if (me && me !== h && COMMANDS[name] && me.fs.get('/usr/bin/' + name))
    return `${q(name)} is on your own machine, not on ${h.name}. ${q('exit')} takes you back.`;
  const f = norm(name, ev.cwd, u.home);
  if (h.fs.get(f)?.type === 'f' && h.fs.can(u, dirname(f), 'r') && basename(f)[0] !== '.')
    return `${q(name)} is a file, not a command. ${q('cat')} prints a file.`;
  const near = nearest(name, here);
  if (near) return `There is no command ${q(name)}. Did you mean ${q(near)}?`;
  return `There is no command ${q(name)} on ${h.name}. ${q('help')} lists the ones it has.`;
}

function missingPath(p, ev, w, h, u) {
  const full = norm(p, ev.cwd, u.home);
  if (h.fs.get(full)) return null; // it exists by now
  /* the first part of the path that is not there */
  let dir = '/',
    miss = '';
  for (const s of full.split('/').filter(Boolean)) {
    const next = (dir === '/' ? '' : dir) + '/' + s;
    if (!h.fs.get(next)) {
      miss = s;
      break;
    }
    dir = next;
  }
  const names = visible(h, u, dir),
    where = dir === u.home ? 'your home folder' : dir;
  const same = names.find((n) => n.toLowerCase() === miss.toLowerCase());
  if (same) return `Capital letters count. It is called ${q(same)}.`;
  const near = nearest(miss, names);
  if (near) return `There is no ${q(miss)} in ${where}. Did you mean ${q(near)}?`;
  if (!/^[/~.]/.test(p) && h.fs.get('/' + p) && h.fs.can(u, dirname('/' + p), 'r') && !/\/\./.test('/' + p))
    return `Without a ${q('/')} in front, this looks inside ${ev.cwd === u.home ? 'your home folder' : ev.cwd}. The one you want starts with ${q('/')}.`;
  if (/^[^/~]+$/.test(p) && p[0] !== '.') {
    if (ev.cwd !== u.home && visible(h, u, u.home).includes(p))
      return `${q(p)} is in your home folder, and you are in ${ev.cwd}. ${q('cd')} alone takes you home.`;
    const me = home(w),
      mu = me && me !== h && Object.values(me.users).find((x) => x.uid >= 1000);
    if (mu && visible(me, mu, mu.home).includes(p))
      return `${q(p)} is on your own machine. Right now you are on ${h.name}.`;
  }
  if (!h.fs.can(u, dir, 'r')) return `There is no ${q(miss)} there that ${u.name} can see.`;
  return `There is no ${q(miss)} in ${where}. ${dir === ev.cwd ? q('ls') : q('ls ' + dir)} shows what is there.`;
}

function denied(p, ev, h, u) {
  const full = norm(p, ev.cwd, u.home),
    n = h.fs.get(full),
    sudo = /\bsudo\b/.test(ev.line);
  if (h.fs.locked(full))
    return n?.blk
      ? 'That disk is locked against writing, for root as well.'
      : 'That folder was opened read-only, so nobody can change anything in it.';
  if (sudo && new RegExp(`>\\s*["']?${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(ev.line))
    return `${q('sudo')} covers the command, but your own shell opens the file after ${q('>')}. Pipe into ${q('sudo tee')} instead.`;
  if (
    n?.type === 'f' &&
    new RegExp(`^bash: .*${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: Permission`, 'm').test(ev.out) &&
    ev.line.trim().startsWith(p)
  )
    return `${q(basename(p))} is not marked as a program, so it cannot be run. ${q('ls -l')} shows an x on files that can.`;
  if (sudo) return null;
  const word = ev.line.trim().split(/\s+/)[0];
  if (fullSudo(h, u))
    return word === 'cd'
      ? `${u.name} may not enter ${q(p)}, and ${q('cd')} does not work with sudo. ${q('sudo ls ' + p)} looks inside.`
      : `${u.name} has no right to do that. Root does: put ${q('sudo')} in front.`;
  return `${u.name} has no right to do that. ${q('ls -l')} shows who may.`;
}

/* a word or a sign at a place where the shell could not use it */
const PAIRS = { done: 'do', fi: 'then', then: 'if', do: 'for', else: 'if', elif: 'if', esac: 'case', '}': '{' };
function misplaced(t) {
  if (t === 'newline') return `${q('>')} and ${q('<')} need a file name after them.`;
  if (t === 'then' || t === 'do')
    return `${q(t)} came too early. It follows ${t === 'do' ? `${q('for')} or ${q('while')}` : q('if')}, after a ${q(';')} or on a new line.`;
  if (PAIRS[t])
    return `The shell did not expect ${q(t)} yet. Look above it for a missing ${q(PAIRS[t])}, or a missing ${q(';')} in front of one.`;
  if (/^\w/.test(t))
    return `The shell did not expect ${q(t)} there. A ${q('do')}, ${q('then')} or ${q(';')} is missing in front of it.`;
  return `${q(t)} needs a command on both sides.`;
}

export function coach(ev, w) {
  const h = w.hosts[ev.host],
    u = h?.users[ev.user];
  if (!h || !u) return null;
  const { line, out } = ev,
    cmd = line.replace(/^sudo\s+(-\S+\s+)*/, '').split(/\s+/)[0];
  let m;
  const say = (kind, text) => (text ? { key: `${kind}:${text}`, text } : null);
  /* the shell could not read the line at all */
  if (/unexpected EOF while looking for matching/.test(out))
    return say('quote', 'A quote mark was opened and never closed. They come in pairs.');
  if (/syntax error: unexpected end of file/.test(out))
    return say(
      'open',
      `Something was opened and never closed. Every ${q('do')} needs a ${q('done')}, and every ${q('if')} a ${q('fi')}.`,
    );
  if ((m = out.match(/syntax error near unexpected token `(.+?)'$/m))) return say('syntax', misplaced(m[1]));
  if (/^(curl|wget|gobuster)\b/.test(cmd) && /(^|\s)https?:\/\/[^\s'"]*&/.test(line))
    return say('amp', `The ${q('&')} cut your address in two. Put quotes around the whole address.`);
  if (ev.code === 130) return null;
  if ((m = out.match(/^(?:bash|\S+: line \d+): (.+?): command not found$/m)) && /^\[+[^[]/.test(m[1]))
    return say(
      'bracket',
      `${q('[')} is a command of its own, so it needs a space behind it, and one before ${q(']')}.`,
    );
  if (/^\[: missing|: \[: missing `\]'/m.test(out))
    return say('bracket', `The ${q(']')} at the end is missing, or there is no space in front of it.`);
  if ((m = line.match(/^([a-zA-Z_]\w*)\s+=/)) && out.includes(`${m[1]}: command not found`))
    return say(
      'assign',
      `No spaces around the ${q('=')}. ${q(m[1] + '=5')} sets a value, with a space it looks for a command.`,
    );
  if ((m = out.match(/^(\S+): line (\d+): (\S+): command not found$/m))) {
    const near = nearest(m[3], [...Object.keys(COMMANDS).filter((k) => COMMANDS[k].builtin), ...h.fs.list('/usr/bin')]);
    return say(
      'script',
      near
        ? `Line ${m[2]} of ${q(m[1])} says ${q(m[3])}. Did you mean ${q(near)}?`
        : `Line ${m[2]} of ${q(m[1])} starts with ${q(m[3])}, and that is not a command. To set a value, leave out the spaces around ${q('=')}.`,
    );
  }
  if ((m = out.match(/^bash: (.+?): command not found$/m))) return say('cmd', unknownCommand(m[1], ev, w, h, u));
  /* grep that finds nothing says nothing; only speak up when capitals are the reason */
  if (cmd === 'grep' && ev.code === 1 && !out.trim()) {
    const g = line.match(/grep\s+((?:-\w+\s+)*)(?:"([^"]+)"|'([^']+)'|([^\s"'-]\S*))\s+([^\s|>]+)\s*$/);
    if (!g || /[iv]/.test(g[1])) return null;
    const text = h.fs.read(norm(g[5], ev.cwd, u.home)),
      word = g[2] || g[3] || g[4];
    return text.toLowerCase().includes(word.toLowerCase())
      ? say(
          'grep',
          `Capital letters count for ${q('grep')}, and this word is written differently in there. ${q('-i')} ignores them.`,
        )
      : null;
  }
  if (ev.code === 0) return null;
  if (cmd === 'submit' && /not a valid flag/.test(out))
    return say(
      'flag',
      /submit\s+["']?FLAG\{[^}]+\}["']?\s*$/.test(line)
        ? 'That has the shape of a flag, but it is not one from this lab. Copy it exactly as it was shown.'
        : `A flag is the whole text, from ${q('FLAG{')} to the closing ${q('}')}.`,
    );
  if (
    (m =
      out.match(/^(?:\w+: )?.*?['"]?([^\s'":]+)['"]?: Is a directory$/m) ||
      out.match(/omitting directory '(.+)'/) ||
      out.match(/^(?:\w+: )?(\S+) is a directory$/m))
  )
    return say(
      'dir',
      /^(rm|cp)$/.test(cmd)
        ? `${q(m[1])} is a folder. ${q(cmd)} needs ${q('-r')} to take a folder and everything in it.`
        : `${q(m[1])} is a folder, not a file. ${q('ls')} shows what is in it.`,
    );
  if ((m = out.match(/cd: (.+): Not a directory/)))
    return say('dir', `${q(m[1])} is a file, and ${q('cd')} only goes into folders.`);
  if ((m = out.match(/Identity file (\S+) not accessible/))) return say('path', missingPath(m[1], ev, w, h, u));
  if (!/^(md5|sha\d+)sum$/.test(cmd) && (m = out.match(/(?:'([^']+)'|(?:^|: )([^\s:']+)): No such file or directory/m)))
    return say('path', missingPath(m[1] || m[2], ev, w, h, u));

  /* names and logins */
  if (
    (m = out.match(
      /resolve hostname (\S+):|Could not resolve host: (\S+)|^ping: (\S+): Name or service|^(\S+): Name or service not known|could not resolve (\S+)/m,
    ))
  ) {
    if (w.strictDns || w.routed) return null;
    const n = m.slice(1).find(Boolean);
    if (/^[\d.]+$/.test(n))
      return say('name', `${q(n)} is not a complete address. It needs four numbers from 0 to 255.`);
    const near = nearest(n, Object.keys(w.dns));
    return say(
      'name',
      near
        ? `No machine is called ${q(n)}. Did you mean ${q(near)}?`
        : `No machine is called ${q(n)}. Check the spelling, or use its address.`,
    );
  }
  if (cmd === 'ssh' && /Permission denied/.test(out)) {
    const who = out.match(/(\S+)@(\S+): Permission denied \((\S+)\)/);
    if (!who) return null;
    if (!/\S@\S/.test(line) && !/\s-l\s/.test(line))
      return say('ssh', `No user name was given, so ssh tried ${q(who[1])}. Write it as ${q('USER@' + who[2])}.`);
    if (/UNPROTECTED/.test(out))
      return say('ssh', 'ssh ignores a key that others can read. Close its permissions first.');
    return say(
      'ssh',
      who[3] === 'publickey'
        ? `${who[2]} takes keys only, and none of yours fits ${q(who[1])}.`
        : `${who[2]} did not accept that password for ${q(who[1])}. Either one may be wrong.`,
    );
  }
  if (
    cmd === 'ssh' &&
    !NETTRACKS.includes(w._mission?.track) &&
    (m = out.match(/connect to host (\S+) port (\d+): (.+)/))
  )
    return say(
      'ssh',
      m[3] === 'Connection refused'
        ? `${m[1]} is there, but nothing answers on port ${m[2]}.`
        : m[3] === 'Connection timed out'
          ? `${m[1]} never answered. A firewall may be dropping you, or it is the wrong machine.`
          : `There is no way to ${m[1]} from ${h.name}.`,
    );

  /* rights */
  if (/not in the sudoers file|may not run sudo/.test(out))
    return say('sudo', `${u.name} has no sudo rights on ${h.name} at all.`);
  if (/is not allowed to execute/.test(out))
    return say('sudo', `${u.name} may use sudo here, but not for this command.`);
  if (/BAD PASSWORD|Sorry, passwords do not match|Sorry, try again/.test(out)) return null;
  if (
    /must be root|requires root privileges|must be privileged|Use sudo\.|RTNETLINK answers: Operation not permitted/.test(
      out,
    )
  )
    return say(
      'root',
      fullSudo(h, u)
        ? `This one needs root. Put ${q('sudo')} in front.`
        : `This one needs root, and ${u.name} is not root.`,
    );
  if ((m = out.match(/\((\d+)\) - Operation not permitted/)))
    return say(
      'root',
      `Process ${m[1]} belongs to ${h.procs.find((p) => p.pid === +m[1])?.user || 'someone else'}, not to ${u.name}.${fullSudo(h, u) ? ` ${q('sudo')} gives you the right.` : ''}`,
    );
  if ((m = out.match(/(?:'([^']+)'|(?:^|: )([^\s:']+)): (?:Permission denied|Operation not permitted)$/m)))
    return say('denied', denied(m[1] || m[2], ev, h, u));

  /* evidence tools */
  if (/whole disk, and no partition was given/.test(out))
    return say(
      'image',
      `This image holds a whole disk. ${q('mmls')} shows the sector where its partition starts, and ${q('-o')} takes that number.`,
    );
  if ((m = out.match(/nothing starts at sector (\d+)/)))
    return say(
      'image',
      `No partition starts at sector ${m[1]}. ${q('mmls')} prints the right number in the Start column.`,
    );
  if (/wrong fs type/.test(out))
    return say(
      'mount',
      /whole disk/.test(out)
        ? `${q('mount')} counts in bytes. Take the start sector from ${q('mmls')} and multiply it by 512.`
        : `No files begin at that place. The offset is the start sector from ${q('mmls')}, times 512.`,
    );
  if (/^dd: .*Read-only file system/m.test(out))
    return say(
      'dd',
      `The target disk is locked. Check that ${q('if=')} is your source and ${q('of=')} is where the copy goes.`,
    );
  if ((m = out.match(/^dd: unrecognized operand '(.*)'/m)))
    return say('dd', `${q('dd')} wants its words as NAME=VALUE, such as ${q('if=/dev/sdb')} and ${q('of=copy.dd')}.`);
  if (/Metadata address/.test(out))
    return say('inode', `No file has that number. ${q('fls')} prints the numbers in front of the names.`);
  if (/^ERROR: .* is not empty/m.test(out))
    return say('carve', `${q('foremost')} wants a new folder. Give another name after ${q('-o')}.`);
  if (/is not a memory image/.test(out))
    return say('vol', `${q('vol')} reads memory images only. For a disk image use ${q('mmls')} and ${q('fls')}.`);
  if ((m = out.match(/invalid choice (\S+) \(choose from (.+)\)/))) {
    const near = nearest(m[1], m[2].split(', '));
    return say(
      'vol',
      near
        ? `There is no plugin ${q(m[1])}. Did you mean ${q(near)}?`
        : 'The list in the message shows the plugins. Each one answers one question.',
    );
  }
  if (/binary data/.test(out) && /^(cat|icat|blkls)$/.test(cmd))
    return say(
      'binary',
      `This is not text. ${q('strings')} shows the readable parts, and ${q('>')} saves it to a file.`,
    );
  if (/target is busy/.test(out))
    return say('mount', `You are still inside that folder. ${q('cd')} takes you home first.`);

  /* a tool that was asked in the wrong way */
  if ((m = out.match(/\((\d+)\) - No such process/)))
    return say('pid', `Nothing runs under number ${m[1]} now. Numbers change every time a program starts.`);
  if ((m = out.match(/No manual entry for (\S+)/))) {
    const near = nearest(m[1], Object.keys(MAN));
    return say(
      'man',
      near
        ? `There is no page for ${q(m[1])}. Did you mean ${q(near)}?`
        : `There is no page for ${q(m[1])}. ${q('help')} lists the commands here.`,
    );
  }
  if ((m = out.match(/Unit (\S+)\.service could not be found/))) {
    const near = nearest(m[1], Object.keys(h.svc));
    return say(
      'unit',
      near
        ? `No service is called ${q(m[1])}. Did you mean ${q(near)}?`
        : `${h.name} has no service called ${q(m[1])}. ${q('systemctl')} alone lists them.`,
    );
  }
  if (/^usage: |missing (file )?operand|give a file name|no URL specified/im.test(out) && MAN[cmd])
    return say('usage', `${q(cmd)} is missing something. ${q('man ' + cmd)} shows a complete example.`);
  if (/invalid mode/.test(out))
    return say(
      'usage',
      `${q('chmod')} wants three numbers like ${q('640')}, or a change like ${q('u+x')}, before the file.`,
    );
  if ((m = out.match(/unknown predicate `(\S+?)'/))) {
    const near = nearest(m[1], [
      '-name',
      '-iname',
      '-type',
      '-user',
      '-perm',
      '-writable',
      '-readable',
      '-mmin',
      '-mtime',
      '-exec',
      '-maxdepth',
    ]);
    return say(
      'usage',
      near
        ? `${q('find')} does not know ${q(m[1])}. Did you mean ${q(near)}?`
        : `${q('find')} does not know ${q(m[1])}. ${q('man find')} lists its tests.`,
    );
  }
  return null;
}
