import { MAN } from '../engine/man.js';

/* Plain explanations for every shell command. Usage and examples come from man.js. `same` marks another name for a command. */
const c = (what, x = {}) => ({ what, ...x });
export const CMD = {
  /* files */
  ls: c(
    'Shows what is in a folder. It is usually the first thing you type after arriving somewhere new. Files whose names start with a dot stay hidden unless you add -a.',
    { see: ['cmd:cd', 'hidden-file', 'permissions'] },
  ),
  cd: c('Moves you into another folder. Two dots mean "one folder up" and ~ means your home folder.', {
    see: ['cmd:pwd', 'home-folder', 'path'],
  }),
  pwd: c('Prints the folder you are standing in right now. The letters stand for "print working directory".', {
    see: ['cmd:cd', 'path'],
  }),
  cat: c('Prints a whole file to the screen. Best for short files; use less or head for long ones.', {
    see: ['cmd:less', 'cmd:head', 'cmd:grep'],
  }),
  less: c('Shows a long file. On a real system it opens a page at a time and you press q to leave.', {
    u: 'less file',
    e: ['less /var/log/auth.log'],
    see: ['cmd:cat', 'cmd:tail'],
  }),
  more: c('An older, simpler way to read a long file.', { same: 'less', u: 'more file', e: ['more access.log'] }),
  cp: c(
    'Copies a file and leaves the original alone. Make a copy before you edit a settings file, so you can go back.',
    { see: ['cmd:mv'] },
  ),
  mv: c('Moves a file, or renames it if you give a new name in the same folder.', { see: ['cmd:cp'] }),
  rm: c('Deletes a file. There is no recycle bin on the command line, so check the name first.', {
    see: ['cmd:rmdir'],
  }),
  rmdir: c('Deletes a folder, but only if it is empty. That makes it safer than rm -r.', {
    u: 'rmdir folder',
    e: ['rmdir old-notes'],
    see: ['cmd:rm', 'cmd:mkdir'],
  }),
  mkdir: c('Makes a new folder.', { see: ['cmd:rmdir'] }),
  touch: c('Creates an empty file, or updates the "last changed" time of one that exists.', { see: ['cmd:stat'] }),
  nano: c('Opens a file for editing. System settings belong to root, so you usually need sudo in front of it.', {
    see: ['config-file', 'cmd:sed', 'cmd:sudo'],
  }),
  vim: c('A powerful text editor found on nearly every server. In this lab it opens the same editor window as nano.', {
    same: 'nano',
    u: 'vim file',
    e: ['vim notes.txt'],
  }),
  vi: c('The original version of vim.', { same: 'nano', u: 'vi file', e: ['vi notes.txt'] }),
  edit: c('Opens a file in the editor window.', { same: 'nano', u: 'edit file', e: ['edit notes.txt'] }),
  stat: c(
    'Shows the details of one file: size, owner, permissions and when it last changed. Investigators use those times to work out what happened when.',
    { see: ['permissions', 'cmd:ls'] },
  ),
  file: c(
    'Looks at the contents of a file to guess what it really is. The name can lie: a program can be called invoice.pdf.',
    { see: ['cmd:strings', 'malware'] },
  ),
  diff: c(
    'Compares two files and prints only the lines that differ. Handy for spotting what someone changed in a settings file.',
    { see: ['config-file'] },
  ),
  find: c(
    'Searches folders for files by name, age, owner or permission. It can also run a program on every result with -exec, which is why letting someone run find as root gives them full control.',
    { see: ['suid', 'privilege-escalation', 'cmd:grep'] },
  ),
  chmod: c(
    'Changes who may read, write or run a file. The digits stand for owner, group and everyone else, where read is 4, write is 2 and run is 1. So 600 means only the owner can read and write.',
    { see: ['permissions', 'cmd:chown'] },
  ),
  chown: c('Changes which user owns a file.', { see: ['permissions', 'cmd:chmod'] }),
  /* text */
  grep: c(
    'Keeps only the lines that contain the text you ask for. It turns a log with thousands of lines into the few that matter.',
    { see: ['log', 'pipe', 'regex'] },
  ),
  egrep: c('The same as grep -E, where symbols such as | (meaning "or") work without extra typing.', {
    same: 'grep',
    u: 'egrep PATTERN file',
    e: ['egrep "Failed|Accepted" /var/log/auth.log'],
  }),
  awk: c(
    'Pulls columns out of text. $1 is the first word on each line, $2 the second, and so on. In a web log the first column is the visitor address.',
    { see: ['cmd:cut', 'log', 'pipe'] },
  ),
  sed: c(
    'Finds and replaces text. With -i it changes the file itself, which makes it a quick way to flip one setting.',
    { see: ['config-file', 'regex', 'cmd:nano'] },
  ),
  sort: c('Puts lines in order. Add -n to sort by number and -r to put the biggest first.', {
    see: ['cmd:uniq', 'pipe'],
  }),
  uniq: c(
    'Merges identical lines that sit next to each other. With -c it also counts them. Sort first, because it only compares neighbours.',
    { see: ['cmd:sort', 'pipe'] },
  ),
  cut: c('Cuts one column out of each line, split on a character you choose with -d.', { see: ['cmd:awk'] }),
  tr: c('Swaps or removes single characters, for example turning lower case into upper case.', { see: ['cmd:sed'] }),
  wc: c('Counts lines, words and characters. With -l it counts only lines, which is a quick way to ask "how many?".', {
    see: ['cmd:grep', 'pipe'],
  }),
  head: c('Shows the first lines of a file. Good for seeing what a file looks like without printing all of it.', {
    see: ['cmd:tail'],
  }),
  tail: c(
    'Shows the last lines of a file, where the newest log entries are. With -f it keeps watching and prints new lines as they arrive.',
    { see: ['cmd:head', 'log'] },
  ),
  strings: c(
    'Pulls the readable text out of a program file. Addresses, passwords and messages often sit inside in plain sight.',
    { see: ['cmd:file', 'malware'] },
  ),
  xxd: c('Shows the raw bytes of a file as hexadecimal numbers, with any readable text beside them.', {
    see: ['cmd:strings', 'cmd:file'],
  }),
  hexdump: c('Another tool that shows raw bytes.', { same: 'xxd', u: 'hexdump file', e: ['hexdump file.bin'] }),
  tee: c(
    'Writes what it receives to a file and also shows it on screen. "sudo tee" is the usual way to write to a file that only root may change.',
    { see: ['pipe', 'redirect-output', 'cmd:sudo'] },
  ),
  echo: c('Prints whatever text you give it. Together with > it is a fast way to make a small file.', {
    see: ['redirect-output'],
  }),
  printf: c(
    'Prints text like echo, with more control over the layout. It does not add a new line unless you write \\n.',
    { u: "printf 'text\\n'", e: ["printf 'hello\\n'"], see: ['cmd:echo'] },
  ),
  /* identity */
  whoami: c('Prints which user you are. After an attack step it answers the big question: am I root yet?', {
    see: ['root', 'cmd:id'],
  }),
  id: c('Shows your user number, your main group and every group you belong to. User number 0 is always root.', {
    see: ['uid', 'group', 'root'],
  }),
  groups: c('Lists the groups a user belongs to. Membership of the sudo group usually means "may become root".', {
    u: 'groups [user]',
    e: ['groups'],
    see: ['group', 'cmd:id'],
  }),
  sudo: c(
    'Runs one command as root, the all-powerful user. sudo -l lists what you are allowed to run that way. Rules that are too generous are a classic way for attackers to take over a machine.',
    { see: ['root', 'sudoers', 'privilege-escalation'] },
  ),
  su: c('Switches to another user. It asks for the password of that user, while sudo asks for your own.', {
    see: ['cmd:sudo', 'root'],
  }),
  passwd: c(
    "Changes a password. As root you can change anyone's, which is one way to lock an intruder out of a stolen account.",
    { see: ['etc-passwd', 'cmd:usermod'] },
  ),
  usermod: c(
    'Changes an existing account. -L locks its password and -U unlocks it. A locked password does not stop someone who logs in with an SSH key.',
    { see: ['account', 'ssh-key'] },
  ),
  useradd: c(
    'Creates a user account. An account nobody asked for is a warning sign, because attackers add them to get back in later.',
    { u: 'useradd name', e: ['sudo useradd nora'], see: ['persistence', 'account', 'cmd:userdel'] },
  ),
  adduser: c('A friendlier way to create an account.', {
    same: 'useradd',
    u: 'adduser name',
    e: ['sudo adduser nora'],
  }),
  userdel: c('Deletes a user account. With -r it removes their home folder too, so save any evidence first.', {
    see: ['cmd:useradd', 'forensics'],
  }),
  deluser: c('Another name for deleting an account.', {
    same: 'userdel',
    u: 'deluser name',
    e: ['sudo deluser support'],
  }),
  who: c('Lists who is logged in at this moment and where they are connecting from.', { see: ['cmd:last', 'cmd:w'] }),
  w: c('Like who, and also shows what each person is running.', { same: 'who', u: 'w', e: ['w'] }),
  last: c('Shows recent logins, newest first. A login from an address you do not recognise deserves a closer look.', {
    see: ['cmd:who', 'log'],
  }),
  /* system */
  ps: c('Lists the programs that are running, who started them and their numbers. "ps aux" shows everyone\'s.', {
    see: ['process', 'pid', 'cmd:kill'],
  }),
  top: c('Shows running programs, with the busiest first. On a real system the list keeps updating.', {
    u: 'top',
    e: ['top'],
    see: ['cmd:ps', 'process'],
  }),
  kill: c('Stops a program by its process number. Find the number with ps or ss first.', {
    see: ['pid', 'cmd:ps', 'cmd:pkill'],
  }),
  pkill: c(
    'Stops programs by name instead of number. With -u it stops everything a user is running, which throws them off the machine.',
    { see: ['cmd:kill', 'process'] },
  ),
  killall: c('Stops every program with a given name.', { same: 'pkill', u: 'killall name', e: ['sudo killall nc'] }),
  ss: c(
    'Shows network connections. "ss -tulpn" lists what is listening for visitors, and "ss -tnp" lists who is connected right now.',
    { see: ['port', 'socket', 'reverse-shell'] },
  ),
  netstat: c('The older tool for the same job as ss.', { same: 'ss', u: 'netstat -tulpn', e: ['netstat -tulpn'] }),
  systemctl: c(
    'Starts, stops and checks background services such as the web server. Most services read their settings only when they start, so restart them after a change.',
    { see: ['service', 'config-file', 'cmd:journalctl'] },
  ),
  service: c('An older, shorter way to control services.', {
    same: 'systemctl',
    u: 'service NAME restart',
    e: ['sudo service ssh restart'],
  }),
  journalctl: c('Reads the system journal, where Linux services write down what they do. -u picks one service.', {
    see: ['log', 'service'],
  }),
  crontab: c(
    'Shows the jobs a user has scheduled to run on their own. Attackers hide here so that their program keeps coming back.',
    { see: ['cron', 'persistence'] },
  ),
  df: c('Shows how full each disk is.', { u: 'df', e: ['df'], see: ['cmd:free'] }),
  free: c('Shows how much memory is in use and how much is left.', { u: 'free', e: ['free'], see: ['cmd:df'] }),
  uname: c(
    'Prints the operating system and kernel version. Attackers check it for known holes, and defenders check it for missing updates.',
    { u: 'uname -a', e: ['uname -a'], see: ['kernel', 'patch'] },
  ),
  hostname: c('Prints the name of the machine you are on. Useful when you have several terminals open.', {
    u: 'hostname',
    e: ['hostname'],
    see: ['host'],
  }),
  date: c('Prints the current date and time.', { u: 'date', e: ['date'] }),
  uptime: c('Shows how long the machine has been running since its last restart.', { u: 'uptime', e: ['uptime'] }),
  env: c(
    'Lists environment variables, the named settings your shell hands to programs. Passwords are sometimes left in them.',
    { u: 'env', e: ['env'], see: ['environment-variable'] },
  ),
  export: c('Sets an environment variable for the programs you start from this shell.', {
    u: 'export NAME=value',
    e: ['export TARGET=10.10.10.20'],
    see: ['environment-variable'],
  }),
  /* shell words */
  type: c('Tells you what a command name refers to: a program on disk or something built into the shell.', {
    u: 'type name',
    e: ['type cd'],
    see: ['cmd:which'],
  }),
  which: c('Shows where a program is stored on disk.', {
    u: 'which name',
    e: ['which nmap'],
    see: ['cmd:type', 'path-variable'],
  }),
  for: c('Repeats commands for each item in a list. It saves typing the same thing for ten machines.', {
    see: ['loop', 'cmd:while', 'cmd:seq'],
  }),
  while: c('Repeats commands for as long as a test is true.', { see: ['loop', 'cmd:until', 'cmd:read'] }),
  until: c('Repeats commands until a test becomes true. It is the opposite of while.', {
    see: ['loop', 'cmd:while', 'cmd:sleep'],
  }),
  if: c('Runs commands only when a test succeeds.', { see: ['condition', 'exit-code', 'cmd:['] }),
  case: c('Compares one value with several patterns and runs the commands behind the first that fits.', {
    see: ['condition', 'cmd:if'],
  }),
  function: c('Gives a name to a group of commands so you can run them all with one word.', {
    see: ['script-argument', 'cmd:local', 'cmd:return'],
  }),
  break: c('Leaves a loop at once.', { see: ['loop', 'cmd:continue'] }),
  continue: c('Skips the rest of this round and goes on with the next item of the loop.', {
    see: ['loop', 'cmd:break'],
  }),
  return: c('Ends a function and says whether it worked. 0 means yes.', { see: ['cmd:function', 'exit-code'] }),
  local: c('Keeps a variable inside its function, so that it cannot overwrite one outside.', {
    see: ['shell-variable', 'cmd:function'],
  }),
  shift: c('Throws away the first argument of a script and moves the others up by one.', { see: ['script-argument'] }),
  read: c('Takes one line of text and puts it into variables, one word each.', {
    see: ['shell-variable', 'cmd:while', 'loop'],
  }),
  test: c('Checks numbers, texts or files and answers with an exit code. [ ] is another way to write it.', {
    see: ['cmd:[', 'condition', 'exit-code'],
  }),
  '[': c('Checks numbers, texts or files. It is a command, so it needs a space on both sides.', {
    names: [],
    see: ['cmd:test', 'condition', 'cmd:if'],
  }),
  ':': c('Does nothing and reports success. Used where a command has to stand but nothing should happen.', {
    names: [],
    same: 'true',
  }),
  set: c(
    'Changes how the shell works. set -e ends a script at its first mistake, and set -x prints every command first.',
    {
      see: ['script', 'exit-code'],
    },
  ),
  unset: c('Forgets a variable or a function.', { see: ['shell-variable'] }),
  source: c('Runs a script inside your own shell, so that its variables and functions stay with you.', {
    see: ['script', 'shell-variable'],
  }),
  '.': c('The short name of source.', { names: [], same: 'source' }),
  wait: c('Waits for commands that run in the background. In this lab nothing does, so it returns at once.', {
    see: ['script'],
  }),
  sleep: c('Waits for a number of seconds.', { see: ['loop', 'rate-limit'] }),
  basename: c('Cuts the folders off a path and leaves the name of the file.', { see: ['path', 'cmd:dirname'] }),
  dirname: c('Cuts the file name off a path and leaves the folder it is in.', { see: ['path', 'cmd:basename'] }),
  seq: c('Prints a row of numbers, for example from 1 to 20.', { see: ['cmd:for', 'loop'] }),
  true: c('Does nothing and reports success. Used in scripts.', { u: 'true', see: ['script'] }),
  false: c('Does nothing and reports failure. As a login shell it is a way to stop an account from logging in.', {
    u: 'false',
    see: ['script'],
  }),
  bash: c(
    'The most common Linux shell, the program that reads what you type. Starting bash as root gives you a root shell.',
    { u: 'bash [script]', e: ['bash scan.sh'], see: ['shell', 'root', 'script'] },
  ),
  sh: c('The basic shell that every Unix-like system has.', { same: 'bash', u: 'sh [script]', e: ['sh scan.sh'] }),
  dash: c('A small, fast shell used for system scripts on Debian and Ubuntu.', {
    same: 'bash',
    u: 'dash [script]',
    e: ['dash scan.sh'],
  }),
  /* network */
  ip: c('Shows how this machine is connected. "ip a" lists its addresses and "ip r" shows which way traffic leaves.', {
    see: ['ip-address', 'network-interface', 'routing-table'],
  }),
  ifconfig: c('The older tool for showing addresses.', { same: 'ip', u: 'ifconfig', e: ['ifconfig'] }),
  ping: c(
    'Asks a machine "are you there?" and times the answer. No answer does not prove it is off, because many firewalls ignore ping.',
    { see: ['icmp', 'latency', 'cmd:nmap'] },
  ),
  arp: c('Shows which MAC address belongs to which IP address nearby. ip neigh is the newer way.', {
    see: ['arp', 'mac-address', 'cmd:ip'],
  }),
  traceroute: c(
    'Lists every router between you and another machine, in order. It shows where on the way a connection stops.',
    { see: ['hop', 'ttl', 'routing-table'] },
  ),
  tracepath: c('A simpler tool that lists the routers on the way.', {
    same: 'traceroute',
    u: 'tracepath host',
    e: ['tracepath www'],
  }),
  mtr: c('Combines traceroute and ping: the routers on the way, with how well each one answers.', {
    same: 'traceroute',
    u: 'mtr host',
    e: ['mtr www'],
  }),
  ipcalc: c('Does subnet sums for you: the first and last address of a network, and how many machines fit in it.', {
    see: ['subnet', 'cidr', 'broadcast'],
  }),
  getent: c('Looks a name up the way programs do: first in /etc/hosts, then in DNS.', {
    see: ['hosts-file', 'dns', 'cmd:dig'],
  }),
  dig: c('Asks DNS which address belongs to a name. Add a record type such as MX to ask for something else.', {
    see: ['dns', 'dns-record', 'zone-transfer'],
  }),
  nslookup: c('A simpler tool that asks DNS for an address.', {
    same: 'dig',
    u: 'nslookup name',
    e: ['nslookup shop.tayri.lab'],
  }),
  host: c('The shortest way to look a name up in DNS.', { same: 'dig', u: 'host name', e: ['host shop.tayri.lab'] }),
  whois: c('Looks up who registered a domain name. It asks a public register, so the target never sees it.', {
    see: ['domain', 'reconnaissance'],
  }),
  curl: c(
    'Fetches a web page as raw text and lets you control every part of the request. -i also shows the headers, -d sends form data and -b sends a cookie.',
    { see: ['http', 'http-header', 'cookie'] },
  ),
  wget: c('Downloads a file from the web and saves it to disk.', {
    u: 'wget URL',
    e: ['wget http://shop.tayri.lab/robots.txt'],
    see: ['cmd:curl', 'http'],
  }),
  ssh: c(
    'Opens a secure terminal on another machine. Everything you type is encrypted on the way. It logs you in with a password or, better, a key.',
    { see: ['ssh-protocol', 'ssh-key', 'brute-force'] },
  ),
  scp: c('Copies files to or from another machine through SSH, so the contents are encrypted on the way.', {
    see: ['cmd:ssh', 'exfiltration'],
  }),
  nc: c(
    'Netcat. Opens a plain connection to a port, or listens on one with -l. Useful for testing, and also how a simple reverse shell is caught.',
    { see: ['port', 'reverse-shell', 'banner'] },
  ),
  ncat: c('A newer version of netcat, made by the nmap project.', {
    same: 'nc',
    u: 'ncat HOST PORT',
    e: ['ncat -lvnp 4444'],
  }),
  netcat: c('The full name of nc.', { same: 'nc', u: 'netcat HOST PORT', e: ['netcat -lvnp 4444'] }),
  tcpdump: c(
    'Records the packets passing through this machine. With -A it prints their contents, which shows why sending passwords without encryption is dangerous.',
    { see: ['packet', 'sniffing', 'encryption'] },
  ),
  tshark: c(
    'Reads captured traffic and understands what is in it: web requests, DNS questions, conversations. It is Wireshark for the terminal.',
    { see: ['pcap', 'cmd:tcpdump', 'packet'] },
  ),
  python3: c(
    'Runs Python programs. In this lab it is used for its one-line web server, a quick way to hand files to another machine.',
    { see: ['http', 'script'] },
  ),
  python: c('Another name for Python.', {
    same: 'python3',
    u: 'python -m http.server PORT',
    e: ['python -m http.server 8000'],
  }),
  /* attack */
  nmap: c(
    'Finds out which machines are on a network, which ports they have open and which software answers there. Use -sn to look for machines only and -sV to identify versions. Scan only what you have permission to scan.',
    { see: ['port-scan', 'port', 'ping-sweep', 'scope'] },
  ),
  gobuster: c(
    'Guesses page and folder names on a website from a wordlist, to find pages nobody linked to. It is noisy: every wrong guess leaves a 404 in the log.',
    { see: ['wordlist', 'http-status', 'reconnaissance'] },
  ),
  hydra: c(
    'Tries many passwords against a login, over the network. It is loud, because every wrong guess is written to the log of the target.',
    { see: ['brute-force', 'wordlist', 'cmd:john'] },
  ),
  john: c(
    'John the Ripper. Works out passwords from stolen hashes by hashing each guess and comparing. It runs on your own machine, so the target sees nothing.',
    { see: ['hash', 'cracking', 'wordlist'] },
  ),
  hashcat: c(
    'Cracks hashes very fast, usually with a graphics card. You choose the hash type by number: -m 0 is MD5 and -m 1400 is SHA-256.',
    { see: ['hash', 'cracking', 'cmd:john'] },
  ),
  hashid: c(
    'Guesses which type of hash you have from its length and shape. Several types look alike, so treat the answer as a hint.',
    { see: ['hash', 'cmd:hashcat'] },
  ),
  submit: c('Hands in a flag. This command belongs to Breachpoint and does not exist on real systems.', {
    see: ['flag'],
  }),
  answer: c(
    'Answers a question in a mission step, just like the answer box in the lesson panel. This command belongs to Breachpoint.',
    { see: ['cmd:submit'] },
  ),
  labcheck: c(
    'Checks your work in missions where you fix something, and gives you the flag when everything is right. This command belongs to Breachpoint.',
    { see: ['cmd:submit', 'hardening'] },
  ),
  defend: c(
    'Changes sides in a purple team mission. You leave the machine of the attacker and sit down at the defense console of the same network. This command belongs to Breachpoint.',
    { see: ['purple-team', 'cmd:replay'] },
  ),
  replay: c(
    'Plays your own attack back against the network you now defend, from a new address. It shows what each of your commands still gets. This command belongs to Breachpoint.',
    { see: ['purple-team', 'cmd:defend', 'cmd:labcheck'] },
  ),
  nmcli: c(
    'Lists the Wi-Fi networks around you and joins one. It is the command line side of the network menu on a Linux desktop.',
    { see: ['wifi', 'ssid', 'cmd:iw', 'cmd:airmon-ng'] },
  ),
  iw: c('Shows the wireless card: what it is called, which mode it is in, and what it is connected to.', {
    see: ['cmd:nmcli', 'monitor-mode'],
  }),
  'airmon-ng': c(
    'Switches the wireless card to monitor mode, where it hears everything, and back again. While it listens, the card is called wlan0mon.',
    { see: ['monitor-mode', 'cmd:airodump-ng'] },
  ),
  'airodump-ng': c(
    'Shows every access point and device it can hear, and can record one network to a file. It only listens, so nobody notices.',
    { see: ['monitor-mode', 'bssid', 'wifi-handshake', 'cmd:aireplay-ng'] },
  ),
  'aireplay-ng': c(
    'Sends forged "you are disconnected" messages in the name of an access point. Devices leave and come back at once. Against networks that are not yours this is a crime.',
    { see: ['deauth', 'pmf', 'cmd:airodump-ng'] },
  ),
  'aircrack-ng': c(
    'Takes a recorded Wi-Fi handshake and tries passwords from a list against it. It needs no connection to the network.',
    { see: ['wifi-handshake', 'wordlist', 'cracking'] },
  ),
  wash: c('Lists the access points nearby that offer WPS, and whether they lock themselves after wrong PINs.', {
    see: ['wps', 'cmd:reaver'],
  }),
  reaver: c('Tries WPS PINs until the access point accepts one. The access point then hands over the Wi-Fi password.', {
    see: ['wps', 'cmd:wash', 'brute-force'],
  }),
  hostapd_cli: c(
    'Asks the access point program hostapd about its networks and the devices on them. You run it on the access point itself.',
    { see: ['access-point', 'mac-address'] },
  ),
  inbox: c(
    'Lists the messages of a phishing mission, the way a mail program shows them: with the name of the sender and not the address. With a number it opens one. This command belongs to Breachpoint.',
    { see: ['phishing', 'email-header', 'cmd:report', 'cmd:keep'] },
  ),
  report: c(
    'Marks a message as phishing. This command belongs to Breachpoint, and real mail programs have a button for it.',
    {
      see: ['phishing', 'cmd:keep', 'cmd:inbox'],
    },
  ),
  keep: c(
    'Marks a message as genuine, so that it goes back to the person who forwarded it. This command belongs to Breachpoint.',
    {
      see: ['cmd:report', 'cmd:inbox'],
    },
  ),
  newip: c(
    'Gives you a different lab address after a defender blocks you. It belongs to Breachpoint, and shows why blocking one address is rarely enough.',
    { see: ['ip-address', 'firewall'] },
  ),
  /* defense */
  ufw: c(
    'A simple firewall for Linux. Block everything incoming by default, then allow only the ports you need. Allow SSH before you enable it, or you can lock yourself out.',
    { see: ['firewall', 'default-deny', 'port'] },
  ),
  'fail2ban-client': c(
    'Controls fail2ban, a service that reads the logs and blocks an address after too many failed logins.',
    { see: ['fail2ban', 'brute-force', 'firewall'] },
  ),
  console: c(
    'Puts you in front of a server, as if you had walked up to its screen and keyboard. It needs no network, so it still works when a firewall rule or an attacker has locked you out. Only the defender in a multiplayer match has it. Real teams do the same with a remote console or a walk to the server room.',
    { see: ['cmd:isolate', 'cmd:ufw'] },
  ),
  isolate: c(
    'Cuts a machine off from the network so an attacker or a virus cannot spread from it. The machine stays on, so you can still investigate. This command belongs to Breachpoint; real teams do the same from their security tools.',
    { see: ['containment', 'incident-response'] },
  ),
  /* crypto */
  base64: c(
    'Turns any data into plain letters and digits, and back again with -d. It is a way of writing data, not a way of protecting it: anyone can undo it.',
    { see: ['encoding', 'encryption'] },
  ),
  md5sum: c(
    'Calculates the MD5 fingerprint of a file. MD5 is broken, because two different files can be made to share one fingerprint. Use sha256sum when it matters.',
    { see: ['hash', 'md5', 'cmd:sha256sum'] },
  ),
  sha1sum: c('Calculates the SHA-1 fingerprint of a file. SHA-1 is also considered broken.', {
    u: 'sha1sum file',
    e: ['sha1sum update.bin'],
    see: ['hash', 'cmd:sha256sum'],
  }),
  sha256sum: c(
    'Calculates the SHA-256 fingerprint of a file. If it matches the one the maker published, the file was not changed on the way to you.',
    { see: ['hash', 'integrity'] },
  ),
  sha512sum: c('The same idea as sha256sum with a longer fingerprint.', {
    same: 'sha256sum',
    u: 'sha512sum file',
    e: ['sha512sum update.bin'],
  }),
  openssl: c(
    'A toolkit for encryption. It can lock files with a password, make keys and inspect the certificates that websites use.',
    { see: ['encryption', 'tls', 'certificate'] },
  ),
  /* help */
  man: c(
    'Opens the manual for a command: what it does, its options and examples. Here you can also just click the command name.',
    { see: ['cmd:help'] },
  ),
  help: c('Lists the commands on the machine you are on. Different machines have different tools.', {
    see: ['cmd:man'],
  }),
  history: c('Lists the commands you typed earlier. Investigators read it to see what an intruder did.', {
    see: ['forensics'],
  }),
  clear: c('Wipes the screen. Nothing is deleted; it only tidies the view.'),
  exit: c(
    'Closes the current shell. If you are logged in to another machine or have become root, it takes you one step back.',
    { see: ['shell', 'cmd:ssh'] },
  ),
  logout: c('Leaves a login session.', { same: 'exit', u: 'logout', e: ['logout'] }),
  neofetch: c('Prints a summary of the system next to its logo. Purely for show.'),
  fastfetch: c('A faster take on neofetch.', { same: 'neofetch', u: 'fastfetch', e: ['fastfetch'] }),
  /* evidence */
  lsblk: c(
    'Lists the disks that are plugged in, and the partitions on them. Look here first, so that you never write to the wrong one.',
    { see: ['partition', 'cmd:blockdev', 'cmd:mount'] },
  ),
  blockdev: c(
    'Talks to a disk as a device. Investigators use it to lock a disk, so that nothing can write to it by accident.',
    { see: ['write-protection', 'cmd:lsblk'] },
  ),
  dd: c(
    'Copies raw bytes from one place to another. It does not care about files, so it takes everything: empty space and deleted data too.',
    { see: ['disk-image', 'cmd:sha256sum', 'cmd:lsblk'] },
  ),
  mount: c('Opens a disk, or an image of one, inside a folder, so that you can walk through its files.', {
    see: ['cmd:umount', 'write-protection', 'partition'],
  }),
  umount: c('Closes a disk that was opened with mount. The name really is spelled without the first n.', {
    see: ['cmd:mount'],
  }),
  mmls: c('Reads the table at the start of a disk image and shows where each partition begins and ends.', {
    see: ['partition', 'sector', 'cmd:fls'],
  }),
  fsstat: c('Prints the general facts about a file system: its kind, its name, and when it was last written to.', {
    see: ['file-system', 'cmd:mmls'],
  }),
  fls: c('Lists the files inside a disk image without opening it, and the deleted ones as well.', {
    see: ['deleted-file', 'inode', 'cmd:icat'],
  }),
  icat: c(
    'Prints the content that belongs to an inode number. It works for deleted files as long as the inode remembers where the data was.',
    { see: ['inode', 'cmd:fls', 'cmd:istat'] },
  ),
  istat: c(
    'Prints everything an inode knows about its file: size, owner, all four times and the blocks where the data lies.',
    { see: ['inode', 'timeline', 'cmd:icat'] },
  ),
  blkls: c('Copies out all the space that no file claims. Deleted data is in there.', {
    see: ['deleted-file', 'cmd:foremost', 'cmd:strings'],
  }),
  mactime: c('Takes the file times collected by fls and sorts them into one story, line by line.', {
    see: ['timeline', 'cmd:fls', 'timestomping'],
  }),
  foremost: c(
    'Searches raw data for the bytes that files of a kind begin and end with, and cuts out everything between them.',
    { see: ['carving', 'magic-bytes', 'cmd:blkls'] },
  ),
  exiftool: c(
    'Shows the details that cameras and office programs write into their files: time, model, place, author.',
    { see: ['metadata', 'cmd:file'] },
  ),
  vol: c(
    'Volatility reads the saved memory of a computer. Each plugin answers one question, such as which programs were running.',
    { see: ['memory-image', 'process-tree'] },
  ),
  volatility3: c('The long name of vol.', {
    same: 'vol',
    u: 'volatility3 -f IMAGE PLUGIN',
    e: ['volatility3 -f ws12.mem windows.pslist'],
  }),
  unzip: c(
    'Unpacks a zip archive, or lists what is in it. It also finds an archive that is stuck behind another file.',
    { see: ['magic-bytes', 'cmd:file'] },
  ),
  cmp: c('Compares two files byte by byte. If they are identical it says nothing at all.', {
    see: ['cmd:diff', 'cmd:sha256sum'],
  }),
  rev: c('Writes every line backwards. It undoes a simple trick for hiding text.', {
    see: ['encoding', 'obfuscation'],
  }),
  ent: c('Measures how random the bytes of a file are, from 0 to 8. Packed and encrypted files come close to 8.', {
    see: ['entropy', 'packer'],
  }),
  nm: c(
    'Lists the names in a program. With -D you see the functions it borrows from the system, which shows what it is able to do.',
    { see: ['imports', 'static-analysis', 'cmd:strings'] },
  ),
  upx: c('Packs programs so that they become smaller, and unpacks them again with -d.', {
    see: ['packer', 'entropy'],
  }),
  strace: c(
    'Runs a program and writes down every request it makes to the system: files it opens, machines it talks to, programs it starts.',
    { see: ['system-call', 'dynamic-analysis', 'virtual-machine'] },
  ),
  olevba: c('Takes the macros out of an office document without opening it, and points at suspicious words in them.', {
    see: ['macro', 'static-analysis'],
  }),
  'xortool-xor': c(
    'Combines a file with a key, or two files with each other, by XOR. Doing it twice gives the original.',
    {
      see: ['xor', 'encryption'],
    },
  ),
  yara: c('Searches files with rules that you write yourself. It prints the name of the rule and the file that fits.', {
    see: ['yara-rule', 'ioc'],
  }),
  virsh: c('Controls virtual machines from the outside: their network cables, their snapshots, and whether they run.', {
    see: ['virtual-machine', 'snapshot'],
  }),
  iconv: c(
    'Converts text from one encoding to another. Text from Windows often has an extra empty byte behind every letter, and this removes it.',
    { see: ['encoding', 'cmd:base64'] },
  ),
};

/* Names that are also everyday English words. In running text they only become
   links where they are clearly used as a command (see match.js). */
export const COMMON_WORDS = new Set(
  'find cut sort who last file type which for while if function help man history clear exit logout host hostname date top kill id head tail less more touch service free strings true false export env uptime isolate console submit until case break continue return local shift read test set unset source wait sleep seq edit stat groups diff ip w ss su answer arp mtr sh dash cat python bash ping echo defend replay inbox report keep wash rev ent'.split(
    ' ',
  ),
);

const opts = (name) => MAN[name]?.o || [];
export const COMMAND_ENTRIES = Object.entries(CMD).map(([name, x]) => {
  const base = x.same && CMD[x.same];
  return {
    id: 'cmd:' + name,
    title: name,
    cat: 'Commands',
    command: true,
    names: x.names || [name],
    text: x.what,
    usage: MAN[name]?.u || x.u,
    examples: (MAN[name]?.e || x.e || []).slice(0, 3),
    options: opts(name),
    see: [...(x.same ? ['cmd:' + x.same] : []), ...(x.see || base?.see || [])].filter((s) => s !== 'cmd:' + name),
  };
});
