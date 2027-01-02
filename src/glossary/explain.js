/* Takes a command line apart and says what each piece does. No DOM in here.
   explain("nmap -sn 10.10.10.0/24") -> [{ part, means }] */

/* { o: options and keywords, a: the other words }. An option written as [text] also takes the next word. */
const isNum = (s) => /^\d+$/.test(s);
const file = (s) =>
  /^[A-Z-]+$/.test(s)
    ? `put your own value here instead of ${s}`
    : /\*/.test(s)
      ? 'every file whose name fits; the * stands for any text'
      : 'the file to use';
const machine = (s) =>
  /\/\d+$/.test(s) ? `the range of addresses to check: all of ${s}` : 'the machine to talk to, by name or address';
const url = (s) => {
  if (/UNION SELECT/i.test(s))
    return "the page to open, with SQL hidden in the category. The ' ends the text the app expected, UNION SELECT adds rows from the users table, and -- - turns whatever follows into a comment";
  if (/'$/.test(s))
    return "the page to open. The extra ' at the end breaks the database query, which makes the app show an error";
  if (/\.\.\//.test(s))
    return 'the page to open. Each ../ in the file name climbs one folder up, out of the folder you were meant to stay in';
  if (/\?/.test(s)) return 'the page to open. Everything after the ? is input for the page';
  if (/localhost|127\.0\.0\.1/.test(s)) return 'the page to open, on this machine itself';
  return 'the page to open';
};
const form = (s) => {
  if (/\/dev\/tcp\//.test(s))
    return 'the form data. After the ; comes a second command: bash connects to your address and port and hands over its input and output, which gives you a shell';
  if (/;/.test(s))
    return 'the form data. The ; ends the ping command, so the server runs what follows it as a second command';
  if (/' -- -/.test(s))
    return "the form data to send. The ' ends the user name inside the query, and -- - turns the password check into a comment";
  return 'the form data to send, as name=value pairs joined by &';
};
/* tcpdump filters, put into words */
const FILTERS = [
  [/tcp\[tcpflags\]\s*==\s*\(tcp-syn\|tcp-ack\)/, () => 'SYN-ACK packets, the "yes" of an open port'],
  [/tcp\[tcpflags\]\s*==\s*tcp-syn/, () => 'SYN packets, the ones that start a connection'],
  [/not dst net (\S+)/, (m) => `not going to ${m[1]}`],
  [/src host (\S+)/, (m) => `sent by ${m[1]}`],
  [/dst host (\S+)/, (m) => `going to ${m[1]}`],
  [/src port (\S+)/, (m) => `coming from port ${m[1]}`],
  [/dst port (\S+)/, (m) => `going to port ${m[1]}`],
  [/(?<!src |dst )host (\S+)/, (m) => `to or from ${m[1]}`],
  [/(?<!src |dst )port (\S+)/, (m) => `to or from port ${m[1]}`],
  [/^arp$/, () => 'ARP messages'],
];
const filter = (s) => {
  const hit = FILTERS.filter(([re]) => re.test(s)).map(([re, f]) => f(s.match(re)));
  return hit.length ? `the filter. Show only packets that are: ${hit.join('; ')}` : 'the filter: which packets to show';
};
const FIELDS = [
  [/dns\.flags\.response == 0/, 'DNS questions, not the answers'],
  [/dns\.qry\.name contains "?(\w+)/, 'names that contain that word'],
  [/ip\.src ==/, 'sent by that address'],
  [/http\.request/, 'web requests'],
  [/^dns$/, 'DNS messages'],
  [
    /tls\.handshake\.extensions_server_name/,
    'the start of encrypted connections, where the site name is still readable',
  ],
];
const show = (s) => {
  const hit = FIELDS.filter(([re]) => re.test(s)).map((x) => x[1]);
  return `show only packets that match${hit.length ? ': ' + hit.join('; ') : ' this filter'}. && means both must be true`.replace(
    /\. && means.*/,
    /&&/.test(s) ? '$&' : '',
  );
};
const COLUMN = {
  'ip.src': 'who sent it',
  'dns.qry.name': 'the name that was asked for',
  'http.request.method': 'what kind of request it was, such as GET',
  'http.request.uri': 'which page or file was asked for',
  'tls.handshake.extensions_server_name': 'the name of the site',
};
const awkProg = (s) => {
  const cols = [...s.matchAll(/print ([^}]+)/g)].flatMap((m) =>
    m[1].split(',').map((c) => (c.trim() === '$NF' ? 'the last column' : `column ${c.trim().slice(1)}`)),
  );
  const cond = s.match(/\$(\d+) == (\S+)/);
  return `the instruction: ${cond ? `on lines where column ${cond[1]} is ${cond[2]}, ` : 'on every line, '}print ${cols.join(' and ')}`;
};
const sedProg = (s) => {
  let m = s.match(/^s\/(\^?)(.*)\/(.*)\/(g?)$/);
  if (m)
    return `the edit: find "${m[2]}"${m[1] ? ' at the start of a line (that is what ^ means)' : ''} and replace it with "${m[3]}"`;
  m = s.match(/^\/(.*)\/s\/(.*)\/(.*)\/$/);
  if (m) return `the edit: only on lines that contain "${m[1]}", find "${m[2]}" and replace it with "${m[3]}"`;
  m = s.match(/^\/(.*)\/d$/);
  return m ? `the edit: delete every line that contains "${m[1]}"` : 'the edit to make';
};
const login = (s) => {
  const [u, h] = s.split('@');
  return h ? `log in to ${h} as the user ${u}` : `the machine to log in to`;
};
const mode = (s) => {
  if (s === '4755')
    return 'the new permissions. The 4 in front is the SUID bit, so the program runs as its owner; 755 lets everybody run it and only the owner change it';
  if (/^\d{3}$/.test(s)) {
    const w = (n) =>
      ({ 7: 'read, write and run', 6: 'read and write', 5: 'read and run', 4: 'only read', 0: 'do nothing' })[n] || n;
    return `the new permissions: the owner can ${w(s[0])}, the group can ${w(s[1])}, everybody else can ${w(s[2])}`;
  }
  return `the change to make: ${s.replace(/^o/, 'others ').replace(/^u/, 'owner ').replace(/^g/, 'group ').replace('+', 'gain ').replace('-', 'lose ').replace(/x$/, 'the right to run it').replace(/w$/, 'the right to change it').replace(/r$/, 'the right to read it')}`;
};
const wordlist = 'the list of guesses to try, one per line';
const passHash = 'the file with the hashes to crack';
const DO = {
  restart: 'stop it and start it again, so that it reads its new settings',
  start: 'start it now',
  stop: 'stop it now',
  status: 'show whether it is running',
  enable: 'start it by itself after every reboot',
};

const IMG = 'the image to read',
  START = (s) => `the sector where the partition starts: ${s}`;
const SPEC = {
  ls: {
    o: {
      '-R': 'also list every folder inside',
      '-l': 'long list: permissions, owner, size and date',
      '-a': 'all files, including hidden ones that start with a dot',
    },
    a: 'the folder to look in',
  },
  cd: { a: (s) => (s === '..' ? 'the folder above this one' : s === '~' ? 'your home folder' : 'the folder to go to') },
  cat: { o: { '-n': 'number the lines' }, a: file },
  less: { a: file },
  more: { a: file },
  file: { a: file },
  rev: { a: file },
  ent: { a: file },
  nm: { o: { '-D': 'the functions it borrows from the system (D for dynamic)' }, a: 'the program to look at' },
  upx: {
    o: { '-d': 'unpack', '-l': 'only look, change nothing', '-o': ['the new file for the result'] },
    a: 'the packed program',
  },
  strace: {
    o: {
      '-f': 'follow every program it starts as well',
      '-o': ['write the record into this file instead of on the screen'],
    },
    a: 'the program to run and watch',
  },
  olevba: { a: 'the document. It is only read, never opened' },
  'xortool-xor': {
    o: {
      '-r': ['the key, as plain text'],
      '-h': ['the key, as hex numbers'],
      '-f': ['a file to combine with the rest'],
      '-n': 'no line break at the end',
    },
  },
  yara: {
    o: {
      '-r': 'search all folders inside as well',
      '-s': 'show which text was found, and where',
      '-n': 'show the files that do not fit',
    },
    a: (s, i) => (i ? 'where to search' : 'the file with your rules'),
  },
  virsh: {
    o: {
      list: 'which virtual machines are there?',
      domiflist: 'list the network cards of a machine',
      'domif-setlink': 'pull a network cable, or plug it in',
      'snapshot-create-as': 'remember the machine exactly as it is now',
      'snapshot-list': 'list the remembered moments',
      'snapshot-revert': 'go back to a remembered moment. Everything since then is gone',
      up: 'plugged in',
      down: 'pulled out',
    },
    a: (s, i) => (i ? (/^vnet/.test(s) ? 'the network card' : 'the name of the snapshot') : 'the virtual machine'),
  },
  stat: { a: file },
  strings: { a: file },
  touch: { a: 'the file to create' },
  nano: { a: 'the file to edit' },
  vim: { a: 'the file to edit' },
  vi: { a: 'the file to edit' },
  edit: { a: 'the file to edit' },
  diff: { a: (s, i) => (i ? 'the second file' : 'the first file') },
  mkdir: { a: 'the name of the new folder' },
  rmdir: { a: 'the empty folder to delete' },
  rm: {
    o: { '-r': 'the folder and everything inside it' },
    a: (s) =>
      s.startsWith('$(')
        ? 'run the command inside $( ) first, and delete every file it names'
        : /\*/.test(s)
          ? 'what to delete; the * stands for any text, so check with ls first'
          : 'what to delete',
  },
  cp: {
    a: (s, i) =>
      (i ? 'where to put the copy' : 'what to copy') + (/\*/.test(s) ? '; the * means every file in that folder' : ''),
  },
  mv: { a: (s, i) => (i ? 'the new name or place' : 'what to move') },
  find: {
    o: {
      '-name': ['look for this file name; * stands for any text'],
      '-perm': [(s) => (s === '-4000' ? 'only files with the SUID bit set' : 'only files with these permissions')],
      '-mmin': ['changed less than this many minutes ago'],
      '-maxdepth': [
        (s) =>
          s === '0' ? 'do not go into any folders, so the command runs just once' : `go at most ${s} folders deep`,
      ],
      '-exec': 'run the following program on what was found',
      '-p': 'keep the rights bash was started with (root), instead of dropping them',
      '\\;': 'marks the end of the -exec command. The \\ stops the shell from using the ; itself',
    },
    a: (s) =>
      s === '/'
        ? 'search the whole system'
        : s === '.'
          ? 'start in the current folder'
          : /bash$/.test(s)
            ? 'the program to run: a shell'
            : 'where to search',
  },
  chmod: {
    o: { '-x': 'take away the right to run it, from everybody' },
    a: (s, i) => (i ? 'the file to change' : mode(s)),
  },
  chown: { a: (s, i) => (i ? 'the file to change' : 'the new owner') },
  grep: {
    o: {
      '-i': 'ignore the difference between capitals and small letters',
      '-v': 'keep the lines that do not match',
      '-c': 'only count the matching lines',
      '-r': 'search every file in the folder',
      '-E': 'extended patterns, where | means "or"',
      '-o': 'print only the piece that matches, not the whole line',
      '-q': 'print nothing, only say whether it is there',
      '-x': 'only if it is the whole line',
      '-F': 'take the text as it is, so that a dot is just a dot',
      '-l': 'print only the names of the files that match',
      '-A3': 'and the three lines after each match',
    },
    a: (s, i) =>
      i
        ? 'where to look'
        : /^\\\[.*\\\]$/.test(s)
          ? 'the address to look for, with its square brackets. The \\ in front of a bracket says that it means just that character'
          : /\[0-9\.\]\*/.test(s)
            ? 'the pattern: the word "from" and the address after it. [0-9.]* means any run of digits and dots'
            : `the text to look for: ${s.trim()}`,
  },
  egrep: { a: (s, i) => (i ? 'where to look' : 'the pattern to look for; | means "or"') },
  awk: {
    o: { '-F:': 'columns are separated by : instead of spaces' },
    a: (s, i) => (i ? 'the file to read' : awkProg(s)),
  },
  sed: {
    o: { '-i': 'change the file itself instead of only printing the result' },
    a: (s, i) => (i ? 'the file to change' : sedProg(s)),
  },
  sort: {
    o: {
      '-rn': 'as numbers, highest first (-r reverse, -n numeric)',
      '-n': 'as numbers',
      '-r': 'in reverse order',
      '-u': 'drop repeats, so each line appears once',
    },
    a: file,
  },
  uniq: { o: { '-c': 'put a count in front of each line' }, a: file },
  cut: {
    o: {
      '-d.': 'split each line at the dots',
      '-d:': 'split each line at the colons',
      '-f1': 'keep the first piece',
      '-f1-4': 'keep pieces 1 to 4: the address without the port',
    },
    a: file,
  },
  tr: {
    o: { '-d': ['remove this character everywhere; \\n is the end of a line'] },
    a: (s, i) => (i ? 'what to change them into' : 'the characters to change'),
  },
  wc: { o: { '-l': 'count only the lines' }, a: file },
  head: { o: { '-n': ['how many lines'] }, a: file },
  tail: { o: { '-f': 'keep watching, and show new lines as they arrive', '-n': ['how many lines'] }, a: file },
  xxd: {
    o: {
      '-r': 'the other way round: turn hex back into data',
      '-p': 'plain hex, without line numbers',
      '-l': ['stop after this many bytes'],
    },
    a: file,
  },
  hexdump: { a: file },
  tee: { o: { '-a': 'add to the end instead of replacing the file' }, a: 'the file to write' },
  echo: {
    a: (s) =>
      /chmod 4755/.test(s)
        ? 'the line of text to write: copy bash, then set the SUID bit on the copy'
        : 'the text to print',
  },
  printf: { a: 'the text to print; \\n starts a new line' },
  id: { a: 'the user to look up' },
  groups: { a: 'the user to look up' },
  sudo: { o: { '-l': 'list what you may run with sudo, instead of running something' } },
  su: { o: { '-': 'start in their home folder, as if they had just logged in' }, a: 'the user to become' },
  passwd: { o: { '-l': 'lock it, so that no password fits' }, a: 'whose password to change' },
  usermod: {
    o: { '-L': 'lock the password', '-U': 'unlock the password', '-s': ['the shell this user gets'] },
    a: 'the account to change',
  },
  useradd: { a: 'the name of the new account' },
  adduser: { a: 'the name of the new account' },
  userdel: { o: { '-r': 'remove their home folder as well' }, a: 'the account to delete' },
  deluser: { a: 'the account to delete' },
  ps: { a: "aux: everybody's processes, with their owner and how busy they are" },
  kill: { a: 'the number (PID) of the process to stop' },
  killall: { a: 'the name of the program to stop' },
  pkill: {
    o: {
      '-u': ['stop everything this user is running'],
      '-f': ['match this text anywhere in the full command, not only in the program name'],
    },
    a: 'the name of the program to stop',
  },
  ss: {
    o: {
      '-tulpn': 'five options at once: t TCP, u UDP, l listening, p the program, n numbers instead of names',
      '-tnp': 't TCP connections, n numbers instead of names, p the program that owns each one',
    },
  },
  netstat: { o: { '-tulpn': 't TCP, u UDP, l listening, p the program, n numbers' } },
  systemctl: { o: { ...DO, '--now': 'and also start it right now' }, a: 'the service' },
  service: { o: DO, a: 'the service' },
  journalctl: { o: { '-u': ['only this service'], '-n': ['how many of the latest lines'] } },
  crontab: { o: { '-u': ['whose jobs to look at'], '-l': 'list the jobs', '-r': 'remove all the jobs' } },
  uname: { o: { '-a': 'everything it knows' } },
  export: { a: 'the name and the value' },
  type: { a: 'the command to look up' },
  which: { a: 'the program to look for' },
  bash: {
    a: (s, i) => (i ? 'an argument for the script, which finds it in $' + i : 'the script to run'),
    o: {
      '-p': 'keep the borrowed rights (from SUID) instead of dropping them',
      '-n': 'only look for mistakes, and run nothing',
      '-x': 'print each command before it runs',
    },
  },
  sh: { a: 'the script to run' },
  dash: { a: 'the script to run' },
  ip: {
    o: {
      addr: 'work with the addresses of this machine',
      a: 'short for addr: the addresses of this machine',
      route: 'work with the routing table',
      r: 'short for route: the routing table',
      neigh: 'work with the neighbour list: which MAC address belongs to which IP address',
      link: 'work with the network cards themselves',
      set: ['the network card to change'],
      up: 'switch it on',
      down: 'switch it off',
      add: 'add this',
      del: 'remove this',
      replace: 'set this, and overwrite what was there',
      get: ['ask which way a packet to this address would go'],
      default: 'for every address that no other line covers',
      via: ['hand the packets to this router'],
      dev: ['on this network card'],
      lladdr: ['the MAC address that belongs to it'],
      nud: ['permanent: never ask again and never accept a different answer'],
    },
    a: (s) => (/\/\d+$/.test(s) ? 'the address or network, with its prefix' : 'the address'),
  },
  arp: { o: { '-a': 'show the whole list' } },
  ipcalc: { a: 'the address and prefix to work out' },
  getent: { o: { hosts: 'look in the list of machine names: /etc/hosts first, then DNS' }, a: 'the name to look up' },
  ping: { o: { '-c': [(s) => `send ${s} ${s === '1' ? 'question' : 'questions'}, then stop`] }, a: machine },
  traceroute: { a: 'the machine you want to reach' },
  tracepath: { a: 'the machine you want to reach' },
  mtr: { a: 'the machine you want to reach' },
  dig: {
    o: { '+short': 'print only the answer', '-x': ['go backwards: from this address to its name'] },
    a: (s) =>
      s[0] === '@'
        ? 'the DNS server to ask, instead of your usual one'
        : {
            AXFR: 'the record type: a full copy of the zone',
            MX: 'the record type: mail servers',
            NS: 'the record type: the name servers in charge',
            TXT: 'the record type: free text',
            A: 'the record type: the address',
          }[s] || 'the name to look up',
  },
  nslookup: { a: 'the name to look up' },
  host: { a: 'the name to look up' },
  whois: { a: 'the domain or address to look up' },
  curl: {
    o: {
      '-i': 'show the headers of the answer too',
      '-s': 'silent: no progress bar',
      '-d': [form],
      '--data-urlencode': [form],
      '-b': ['send this cookie along, so the site knows who you are'],
      '-H': ['add this header'],
      '-L': 'follow redirects',
      '-I': 'ask only for the headers, not for the page',
      '-A': ['the name your program gives itself. With this one the site takes you for a browser'],
      '-o': ['save the page in this file'],
    },
    a: url,
  },
  wget: { a: 'the file to download' },
  ssh: {
    o: { '-i': ['log in with this key instead of a password'] },
    a: (s, i) => (i ? 'a command to run there, instead of opening a shell' : login(s)),
  },
  scp: {
    o: { '-i': ['log in with this key instead of a password'] },
    a: (s, i) => (i ? 'where to put it; . means the current folder' : 'what to copy, and from which machine'),
  },
  nc: {
    o: {
      '-lvnp': [(s) => `wait for a connection on port ${s} (l listen, v say what happens, n no names, p the port)`],
      '-zv': 'z only knock, send nothing; v say what happened',
    },
    a: (s) => (isNum(s) || s === 'PORT' ? 'the port to knock on' : 'the machine to connect to'),
  },
  tcpdump: {
    o: {
      '-n': 'show addresses and ports as numbers',
      '-A': 'print the text inside each packet',
      '-c': [(s) => `stop after ${s} packets`],
      '-r': ['read this capture file instead of the live network'],
      '-w': ['save the packets in this file'],
      '-ttt': 'show the time since the previous packet',
    },
    rest: filter,
  },
  tshark: {
    o: {
      '-r': ['the capture file to read'],
      '-q': 'only the summary, not every packet',
      '-z': [
        (s) =>
          s.startsWith('conv')
            ? 'the summary to make: who talked to whom, and how much'
            : 'follow one conversation and print it as text',
      ],
      '-Y': [show],
      '-T': ['fields: print columns you choose'],
      '-e': [(s) => `a column to print: ${COLUMN[s] || s}`],
    },
  },
  python3: {
    o: { '-m': ['run a module that comes with Python. http.server is a small web server'] },
    a: 'the port to listen on',
  },
  python: {
    o: { '-m': ['run a module that comes with Python. http.server is a small web server'] },
    a: 'the port to listen on',
  },
  nmap: {
    o: {
      '-sn': 'only find out which machines are on; do not look at ports',
      '-sV': 'ask each open port which software and version it runs',
      '-p-': 'all 65535 ports instead of only the common ones',
      '-p': [(s) => `only ${/,/.test(s) ? 'ports' : 'port'} ${s.replace(/,/g, ' and ')}`],
      '-sS': 'half-open scan: send a SYN and never finish the handshake',
      '-T2': 'slower and quieter',
      '-T4': 'faster and louder',
    },
    a: (s) => (/\/\d+$/.test(s) ? machine(s) : 'the machine to scan'),
  },
  gobuster: { o: { dir: 'look for folders and pages', '-u': ['the website to search'], '-w': [wordlist] } },
  hydra: {
    o: { '-l': ['the one user name to try'], '-P': [wordlist] },
    a: 'which login to attack: the protocol, then the machine',
  },
  john: {
    o: { '--format=raw-md5': 'the hashes are plain MD5' },
    a: (s) =>
      s.startsWith('--wordlist=') ? wordlist : s === '--show' ? 'show passwords that are already cracked' : passHash,
  },
  hashcat: {
    o: {
      '-m': [(s) => (s === '0' ? 'hash type 0, which is MD5' : `hash type ${s}`)],
      '-a': ['attack mode 0: try every line of a wordlist'],
    },
    a: (s, i) => (i ? wordlist : passHash),
  },
  hashid: { a: 'the hash to identify' },
  nmcli: {
    o: {
      dev: 'work with the network cards',
      wifi: 'the wireless one',
      list: 'show the networks it can hear',
      connect: [(s) => `join the network called ${s}`],
      password: ['the password of that network'],
      disconnect: 'leave the network',
    },
    a: 'the card',
  },
  iw: { o: { dev: 'work with the wireless cards', link: 'show what it is connected to' }, a: 'the card' },
  'airmon-ng': {
    o: { start: 'turn monitor mode on', stop: 'turn monitor mode off' },
    a: (s) => (s === 'wlan0mon' ? 'the card, under the name it has while it listens' : 'the card'),
  },
  'airodump-ng': {
    o: {
      '-c': ['stay on this channel'],
      '--bssid': ['only this access point'],
      '-w': ['record to a file. The name gets -01.cap at the end'],
    },
    a: 'the card that listens',
  },
  'aireplay-ng': {
    o: {
      '--deauth': [(s) => `send ${s} rounds of forged disconnects`],
      '-a': ['in the name of this access point'],
      '-c': ['only to this device'],
    },
    a: 'the card that sends',
  },
  'aircrack-ng': { o: { '-w': [wordlist] }, a: 'the recording' },
  wash: { o: { '-i': ['the card that listens'] } },
  reaver: { o: { '-i': ['the card that sends'], '-b': ['the access point to try'] } },
  hostapd_cli: { o: { all_sta: 'every device that is connected', status: 'name, channel and encryption' } },
  submit: { a: 'the flag you found' },
  inbox: { a: 'the number of the message to open' },
  report: { a: 'the number of the fake message' },
  keep: { a: 'the number of the genuine message' },
  answer: { a: 'your answer' },
  ufw: {
    o: {
      status: 'show whether it is on, and its rules',
      numbered: 'with a number in front of each rule',
      enable: 'switch the firewall on',
      default: 'what to do with traffic that no rule mentions',
      incoming: 'for connections coming in to this machine',
      routed: 'for traffic passing through this machine to others',
      route: 'a rule for traffic passing through, not for this machine itself',
      insert: ['put the rule at this place in the list'],
      delete: 'remove a rule',
      allow: (s, all) => (all.includes('delete') ? 'the one that lets in' : 'let it in'),
      deny: 'block it without answering',
      from: [(s) => (s === 'any' ? 'whoever sends it' : `only if it comes from ${s}`)],
      to: [(s) => (s === 'any' ? 'to any address' : `only if it goes to ${s}`)],
      port: [(s) => `on port ${s}`],
    },
    a: (s, i, all) => (all[all.indexOf(s) - 1] === 'delete' ? 'the number of the rule to remove' : `port ${s}`),
  },
  'fail2ban-client': {
    o: { status: 'show how many it has caught' },
    a: 'the jail (set of rules) to look at: the one for SSH',
  },
  console: { a: 'the server to sit down at' },
  isolate: { a: 'the machine to cut off' },
  base64: { o: { '-d': 'decode: turn it back into readable text' }, a: file },
  md5sum: { a: file },
  sha1sum: { a: file },
  sha256sum: { o: { '-c': 'check files against a list of known fingerprints' }, a: 'the file, or the list to check' },
  sha512sum: { a: file },
  openssl: {
    o: {
      enc: 'encrypt or decrypt a file',
      '-d': 'decrypt. Without it, the file is encrypted',
      '-aes-256-cbc': 'the method: AES with a 256-bit key',
      '-pbkdf2': 'turn the passphrase into a key in a slow way, so that guessing takes long',
      '-a': 'write the result as base64 text',
      '-in': ['the file to read'],
      '-out': ['the file to write'],
      '-pass': ['the passphrase to use. pass: means that it follows right here'],
      rand: 'make random data',
      '-hex': 'as hexadecimal',
    },
    a: (s) => (isNum(s) ? 'how many bytes' : file(s)),
  },
  man: { a: 'the command to read about' },
  lsblk: {},
  blockdev: {
    o: {
      '--setro': 'lock it: read-only from now on',
      '--setrw': 'unlock it again',
      '--getro': 'say whether it is locked',
    },
    a: 'the disk',
  },
  dd: {
    a: (v) => {
      const [k, x] = v.split(/=(.*)/s);
      return (
        {
          if: `the input: read from ${x}`,
          of: `the output: write to ${x}`,
          bs: `how much to copy at a time${x === '1M' ? ': one megabyte' : ''}`,
          skip: `leave out the first ${x} blocks`,
          count: `stop after ${x} blocks`,
          status: 'say nothing about the progress',
        }[k] || ''
      );
    },
  },
  mount: {
    o: {
      '-o': [
        (v) =>
          v
            .split(',')
            .map(
              (x) =>
                ({ ro: 'ro: read-only', loop: 'loop: the source is a file, not a real disk' })[x] ||
                (x.startsWith('offset=')
                  ? `offset: the files start at byte ${x.slice(7)}, which is sector ${x.slice(7) / 512}`
                  : x),
            )
            .join('; '),
      ],
    },
    a: (v, i) => (i ? 'the folder where it will appear' : 'what to open'),
  },
  umount: { a: 'the folder to close' },
  mmls: { a: IMG },
  fsstat: { o: { '-o': [START] }, a: IMG },
  blkls: { o: { '-o': [START] }, a: IMG },
  fls: {
    o: {
      '-r': 'look into every folder',
      '-d': 'only names that were deleted',
      '-p': 'show full paths',
      '-m': ['print all times of every file, in the form that mactime reads. The / is put in front of the names'],
      '-o': [START],
    },
    a: (v, i) => (i ? 'the folder to list, by its number' : IMG),
  },
  icat: { o: { '-o': [START] }, a: (v, i) => (i ? 'the inode: the number that fls shows in front of the name' : IMG) },
  istat: { o: { '-o': [START] }, a: (v, i) => (i ? 'the inode: the number that fls shows in front of the name' : IMG) },
  mactime: { o: { '-b': ['the list of times that fls made'] }, a: 'only this date' },
  foremost: {
    o: {
      '-t': [(v) => `which kinds of file to look for: ${v}`],
      '-i': ['the image to search'],
      '-o': ['the new folder for what it finds'],
    },
    a: IMG,
  },
  exiftool: { o: { '-SerialNumber': 'only the serial number of the camera' }, a: file },
  unzip: {
    o: { '-l': 'only list what is inside', '-d': ['unpack into this folder'] },
    a: 'the archive, whatever it is called',
  },
  cmp: { a: file },
  iconv: {
    o: {
      '-f': ['the encoding the text has now. Windows programs like utf-16le, with two bytes for each letter'],
      '-t': ['the encoding you want'],
    },
    a: file,
  },
  vol: {
    o: {
      '-f': ['the memory image to read'],
      '--pid': ['only this program, by its number'],
      '--dump': 'save its memory into a file',
      '-o': ['the folder for that file'],
    },
    a: (v) =>
      ({
        'windows.pstree': 'list the programs as a tree, with who started whom',
        'windows.pslist': 'list the programs',
        'windows.cmdline': 'show the full command each program was started with',
        'windows.netscan': 'list the network connections',
        'windows.memmap': 'look at the memory that belongs to a program',
      })[v] || 'the plugin: which question to answer',
  },
};

SPEC.volatility3 = SPEC.vol;
SPEC.ncat = SPEC.netcat = SPEC.nc;
SPEC.for = {
  rest: (s) => {
    const m = s.match(/^(\w+) in (.+)/);
    return m ? `repeat what follows with ${m[1]} set to each of these in turn: ${m[2]}` : 'repeat what follows';
  },
};
SPEC['['] = SPEC.test = {
  rest: (s) => {
    const m = s.replace(/\s*\]$/, '').match(/^(\S+|"[^"]*") (-eq|-ne|-lt|-le|-gt|-ge|=|!=) (.+)$/),
      is = {
        '-eq': 'equals',
        '-ne': 'is not',
        '-lt': 'is less than',
        '-le': 'is at most',
        '-gt': 'is more than',
        '-ge': 'is at least',
        '=': 'is the same text as',
        '!=': 'is another text than',
      };
    if (m) return `the question: ${m[1]} ${is[m[2]]} ${m[3]}?`;
    const f = s.match(/^(-\w) (\S+)/);
    const ask = {
      '-f': 'is there a file',
      '-d': 'is there a folder',
      '-e': 'is there',
      '-z': 'is this empty:',
      '-n': 'is there any text in',
    };
    return f && ask[f[1]] ? `the question: ${ask[f[1]]} ${f[2]}?` : 'the question to answer';
  },
};
SPEC.basename = SPEC.dirname = { a: 'the path to cut' };
SPEC.wc.o['-c'] = 'count the characters';
Object.assign(SPEC.cut.o, { '-d': ['the character between the columns'], '-f': ['which column to print'] });
SPEC.sleep = { a: 'how many seconds' };
SPEC.seq = { a: (s, i, all) => (all.length === 1 || i ? 'the last number' : 'the first number') };
SPEC.read = {
  o: { '-r': 'take the line exactly as it is', '-p': ['the text to ask with'], '-s': 'do not show what is typed' },
  a: 'the variable that gets the next word. The last one gets the rest of the line',
};
SPEC.set = { o: { '-e': 'end the script at the first command that fails', '-x': 'print each command before it runs' } };
SPEC.source = { a: 'the script to run in this shell' };
SPEC.local = { a: 'the variable, and what to put in it' };
SPEC.return = SPEC.exit = { a: '0 for success, any other number for a mistake' };
SPEC.unset = { a: 'the variable to forget' };
const WORDS = {
  do: 'the part to repeat starts here',
  done: 'the part to repeat ends here',
  then: 'if the answer was yes',
  else: 'if the answer was no',
  fi: 'the end of this if',
  if: 'run the next command, and look whether it worked',
  while: 'for as long as the next command works, repeat',
  until: 'repeat until the next command works',
  '!': 'turn the answer around',
  '}': 'the end of the group',
};

/* split into words and operators; quotes stay visible but do not split */
function words(line) {
  const out = [];
  const re = /\s*(?:(\d?>>?\s*\/dev\/null)|(\|\||&&|>>|[|;>])|((?:\$\([^()]*\)|"[^"]*"|'[^']*'|\\.|[^\s"'\\|;>])+))/gy;
  for (let m; (m = re.exec(line));) {
    if (m[0] === '') break;
    out.push(
      m[1]
        ? { op: 'null', raw: m[1] }
        : m[2]
          ? { op: m[2], raw: m[2] }
          : {
              raw: m[3],
              v: m[3].startsWith('\\') ? m[3] : m[3].replace(/^(["'])([\s\S]*)\1$/, '$2').replace(/"([^"]*)"$/, '$1'),
            },
    );
  }
  return out;
}
const OPS = {
  '|': 'pass the result on to the next command',
  '&&': 'if that worked, go on with',
  ';': 'then',
  null: 'hide error messages',
};
const say = (t, ...x) => (typeof t === 'function' ? t(...x) : t);

export function explain(line, about = () => '') {
  const w = words(line),
    out = [];
  let i = 0;
  const push = (part, means) => out.push({ part, means });
  while (i < w.length) {
    if (w[i].op) {
      const o = w[i++];
      if (o.op === '>' || o.op === '>>')
        (push(
          `${o.raw} ${w[i]?.raw || ''}`,
          `save the result in this file, ${o.op === '>' ? 'replacing what was in it' : 'added to the end'}`,
        ),
          i++);
      else push(o.raw, OPS[o.op] || '');
      continue;
    }
    const name = w[i].v,
      spec = SPEC[name] || {};
    let end = i + 1;
    while (end < w.length && !w[end].op) end++;
    if (WORDS[name]) {
      push(name, WORDS[name]);
      i++;
      continue;
    }
    if (name === 'case') {
      let e = i;
      while (e < w.length - 1 && w[e].v !== 'esac') e++;
      push(
        w
          .slice(i, e + 1)
          .map((x) => x.raw)
          .join(' '),
        'hold the value next to each pattern, and run the commands behind the first that fits',
      );
      i = e + 1;
      continue;
    }
    if (/^\w+\(\)$/.test(name) && w[i + 1]?.v === '{') {
      push(`${name} {`, `give the commands that follow a name: ${name.slice(0, -2)}`);
      i += 2;
      continue;
    }
    const sets = name.match(/^(\w+)(\+?)=([\s\S]*)$/);
    if (sets) {
      push(
        w[i].raw,
        sets[3].startsWith('$((')
          ? `calculate this, and keep the result in the variable ${sets[1]}`
          : sets[3].startsWith('$(')
            ? `run the command inside $( ), and keep what it prints in the variable ${sets[1]}`
            : `put this into the variable ${sets[1]}`,
      );
      i++;
      continue;
    }
    if (name === '<' && w[i + 1]?.v) {
      push(`< ${w[i + 1].raw}`, 'read from this file instead of the keyboard');
      i += 2;
      continue;
    }
    if (name === 'sudo' && w[i + 1] && !w[i + 1].op && w[i + 1].v[0] !== '-') {
      push('sudo', 'run what follows as root, the user who may do everything');
      i++;
      continue;
    }
    if (name[0] === '/' || name[0] === '.') push(w[i].raw, 'start the program at this place');
    else push(w[i].raw, about(name));
    const args = w.slice(i + 1, end),
      opts = name[0] === '/' ? SPEC.bash.o : spec.o || {},
      all = args.map((x) => x.v);
    let pos = 0;
    for (let k = 0; k < args.length; k++) {
      const { raw, v } = args[k],
        o = Object.hasOwn(opts, v) ? opts[v] : undefined;
      if (Array.isArray(o)) {
        const n = args[++k];
        push(n ? `${raw} ${n.raw}` : raw, say(o[0], n?.v || ''));
      } else if (o) push(raw, say(o, v, all));
      else if (/^-\d+$/.test(v) && (name === 'head' || name === 'tail'))
        push(raw, `only the ${name === 'head' ? 'first' : 'last'} ${v.slice(1)} lines`);
      else if (spec.rest) {
        push(
          args
            .slice(k)
            .map((x) => x.raw)
            .join(' '),
          spec.rest(all.slice(k).join(' ')),
        );
        break;
      } else if (/^-[a-zA-Z]{2,}$/.test(v) && [...v.slice(1)].every((c) => typeof opts['-' + c] === 'string'))
        push(raw, [...v.slice(1)].map((c) => `${c}: ${opts['-' + c]}`).join('; '));
      else
        push(
          raw,
          v[0] === '-' && v.length > 1 && !v.startsWith('--wordlist') && v !== '--show'
            ? ''
            : say(spec.a, v, pos++, all) || '',
        );
    }
    i = end;
  }
  return out;
}
export const known = (name) => Object.hasOwn(SPEC, name);

/* ---------- hints ---------- */
/* Hints mix commands with plain sentences, set apart by wide gaps or "then". */
const LEAD =
  /^(?:(?:Terminal \d|From the terminal|On the soc console|Check it|To check|Then|Try|So|Yours is KEY-soc\. Then|or edit with|Save the hash to a file)\s*:|then:?|and then|and|or|Use sed, e\.g\.|Check it with)\s+/i;
/* words that only ever follow a command name in a sentence, never on a command line */
const PROSE = /^\S+ (?:the|is|to|it|puts|shows|lists|can|with|back|twice|once|again|\/\w+ with)\b/;
export function hintCommands(hint, isCommand) {
  const out = [],
    quotes = [];
  const safe = hint.replace(/"[^"]*"|'[^']*'/g, (q) => `\u0001${quotes.push(q) - 1}\u0002`);
  for (let s of safe.split(
    /\s{3,}|,?\s+then:?\s+|\s+—\s+|\s{2}(?=[a-z(])|(?<=\S)\s*;\s+(?=sudo)|\.\s+(?=[A-Z]|sudo )|:\s+(?=[a-z])/,
  )) {
    s = s.trim();
    for (let p; p !== s;) {
      p = s;
      s = s.replace(LEAD, '').trim();
    }
    s = s
      .replace(/,\s+with the\s.*$/, '')
      .replace(/\s+(?:once you are|shows?|and look|and read)\s.*$/, '')
      .replace(/\u0001(\d+)\u0002/g, (_, n) => quotes[n])
      .replace(/,$/, '');
    const bare = s.replace(/^sudo\s+(?!-)/, '');
    if (
      (isCommand(bare.split(/\s/)[0]) || bare.startsWith('/tmp/')) &&
      !PROSE.test(bare) &&
      !/[a-z]\.$/.test(bare) &&
      !out.includes(s)
    )
      out.push(s);
  }
  return out;
}
