/* t(id, category, title, text, { names, why, see }). The lessons are in lessons.js.
   names: spellings to link in mission text. Ones with a capital letter match exactly. */
export const CATEGORIES = [
  'Commands',
  'Basics',
  'Networking',
  'Web',
  'Attack',
  'Defense',
  'Forensics',
  'Malware',
  'Crypto',
];
export const TERMS = [];
const t = (id, cat, title, text, x = {}) =>
  TERMS.push({ id, cat, title, text, names: x.names || [title], why: x.why, see: x.see || [] });

/* ================= BASICS ================= */
t('terminal', 'Basics', 'Terminal', 'A window where you control the computer by typing commands instead of clicking.', {
  names: ['terminal', 'terminals', 'command line'],
  see: ['shell', 'prompt'],
});
t('shell', 'Basics', 'Shell', 'The program inside the terminal that reads what you type and runs it.', {
  names: ['shell', 'shells'],
  why: 'To an attacker, "getting a shell" means being able to run commands on someone else\'s machine.',
  see: ['terminal', 'cmd:bash', 'reverse-shell'],
});
t(
  'prompt',
  'Basics',
  'Prompt',
  'The text in front of your cursor. It shows who you are, which machine you are on and which folder you are in. It ends in $ for a normal user and # for root.',
  { names: ['prompt'], see: ['shell', 'root'] },
);
t(
  'path',
  'Basics',
  'Path',
  'The address of a file, such as /var/log/auth.log. A path that starts with / is counted from the top of the system. Any other path is counted from the folder you are in.',
  { names: ['file path', 'file paths', 'absolute path', 'relative path'], see: ['cmd:cd', 'cmd:pwd'] },
);
t(
  'home-folder',
  'Basics',
  'Home folder',
  'The folder where a user keeps their own files. The sign ~ is short for it.',
  { names: ['home folder', 'home folders', 'home directory'], see: ['cmd:cd', 'hidden-file'] },
);
t(
  'hidden-file',
  'Basics',
  'Hidden file',
  'A file whose name starts with a dot. Listings leave it out unless you ask with ls -a. That keeps things tidy; it does not protect anything.',
  { names: ['hidden file', 'hidden files', 'dotfile', 'dotfiles'], see: ['cmd:ls'] },
);
t(
  'flag',
  'Basics',
  'Flag',
  'A secret text such as FLAG{...} hidden in a challenge. Finding it proves you got in. Hand it in with submit.',
  { names: ['flag', 'flags', 'FLAG{...}'], see: ['ctf', 'cmd:submit'] },
);
t(
  'ctf',
  'Basics',
  'CTF (capture the flag)',
  'A hacking game where you solve security puzzles to collect flags. It is a legal way to practise.',
  { names: ['CTF', 'capture the flag'], see: ['flag'] },
);
t('root', 'Basics', 'Root', 'The all-powerful user on a Linux system. Root can read, change and delete everything.', {
  names: ['root'],
  why: 'Attackers try to become root, and defenders limit who can.',
  see: ['cmd:sudo', 'privilege-escalation', 'uid'],
});
t(
  'uid',
  'Basics',
  'UID (user number)',
  'The number Linux uses to identify a user. Number 0 is root, whatever name is attached to it.',
  {
    names: ['UID', 'uid=0', 'uid 0', 'user id'],
    why: 'A new account with UID 0 is a second root account in disguise.',
    see: ['root', 'cmd:id'],
  },
);
t('account', 'Basics', 'Account', 'An identity on a system, with its own name, files and rights.', {
  names: ['account', 'accounts', 'user account'],
  see: ['uid', 'group', 'service-account'],
});
t(
  'service-account',
  'Basics',
  'Service account',
  'An account made for a program instead of a person, such as www-data for a web server.',
  {
    names: ['service account', 'service accounts', 'www-data'],
    why: 'It should have only the rights that program needs, so that a break-in stays small.',
    see: ['least-privilege', 'account'],
  },
);
t('group', 'Basics', 'Group', 'A set of users who share the same rights to certain files or commands.', {
  names: ['user group', 'user groups', 'sudo group'],
  see: ['permissions', 'cmd:id'],
});
t(
  'permissions',
  'Basics',
  'File permissions',
  'Rules that say who may read, write or run a file. They are set separately for the owner, the group and everyone else.',
  {
    names: ['permissions', 'permission', 'file permissions', 'world-readable', 'world-writable'],
    why: 'A private file that everyone can read is one of the most common mistakes attackers look for.',
    see: ['cmd:chmod', 'cmd:chown', 'suid'],
  },
);
t(
  'suid',
  'Basics',
  'SUID',
  'A special permission that makes a program run with the rights of its owner instead of the person who started it.',
  {
    names: ['SUID', 'setuid', 'SUID bit'],
    why: 'If the owner is root and the program can be tricked, anyone can become root.',
    see: ['permissions', 'privilege-escalation', 'cmd:find'],
  },
);
t('process', 'Basics', 'Process', 'A program that is running right now.', {
  names: ['process', 'processes'],
  see: ['pid', 'cmd:ps'],
});
t(
  'pid',
  'Basics',
  'PID (process number)',
  'The number the system gives each running program. You use it to stop one with kill.',
  { names: ['PID', 'process id', 'process number'], see: ['process', 'cmd:kill'] },
);
t(
  'service',
  'Basics',
  'Service',
  'A program that runs in the background and waits to be used, such as a web server or SSH.',
  {
    names: ['service', 'services', 'daemon'],
    why: 'Each service that is reachable is one more door to guard.',
    see: ['port', 'cmd:systemctl', 'attack-surface'],
  },
);
t(
  'config-file',
  'Basics',
  'Config file',
  'A text file that holds the settings of a program. Changes usually take effect only after the program restarts.',
  {
    names: ['config file', 'config files', 'configuration file', 'settings file'],
    see: ['cmd:nano', 'cmd:sed', 'cmd:systemctl'],
  },
);
t(
  'log',
  'Basics',
  'Log',
  'A diary that a program writes about itself: who connected, what they asked for and what went wrong.',
  {
    names: ['logs', 'log file', 'log files', 'web server log', 'auth.log', 'access.log'],
    why: 'Logs are how defenders find out what an attacker did.',
    see: ['siem', 'cmd:grep', 'cmd:journalctl'],
  },
);
t(
  'pipe',
  'Basics',
  'Pipe ( | )',
  'The | sign sends the output of one command straight into the next. Small tools joined this way answer big questions.',
  { names: ['pipe', 'pipes'], see: ['cmd:grep', 'cmd:sort', 'redirect-output'] },
);
t(
  'redirect-output',
  'Basics',
  'Redirecting output ( > )',
  'The > sign saves the output of a command to a file and replaces what was there. Two signs, >>, add to the end instead. 2>/dev/null throws error messages away.',
  { names: ['2>/dev/null', '/dev/null'], see: ['pipe', 'cmd:tee'] },
);
t(
  'regex',
  'Basics',
  'Regular expression',
  'A pattern that describes text, such as "a line starting with Failed". Tools like grep and sed use them to search.',
  { names: ['regex', 'regular expression', 'regular expressions'], see: ['cmd:grep', 'cmd:sed'] },
);
t(
  'script',
  'Basics',
  'Script',
  'A text file full of commands that run one after another, so you do not have to type them.',
  { names: ['script', 'scripts', 'shell script'], see: ['cmd:bash', 'cron'] },
);
t(
  'loop',
  'Basics',
  'Loop',
  'A part of a script that runs again and again, for every item in a list or until something changes.',
  {
    names: ['loop', 'loops'],
    see: ['cmd:for', 'cmd:while', 'script'],
  },
);
t(
  'shell-variable',
  'Basics',
  'Variable',
  'A name that holds a piece of text or a number, so that a script can use it again later.',
  { names: ['variable', 'variables'], see: ['script', 'script-argument', 'environment-variable'] },
);
t('condition', 'Basics', 'Condition', 'A question in a script. Depending on the answer it does one thing or another.', {
  names: ['condition', 'conditions'],
  see: ['cmd:if', 'cmd:[', 'exit-code'],
});
t('exit-code', 'Basics', 'Exit code', 'The number a program leaves behind when it ends. 0 means that it worked.', {
  names: ['exit code', 'exit codes', 'exit status'],
  see: ['condition', 'cmd:if'],
});
t(
  'script-argument',
  'Basics',
  'Argument',
  'What you write behind the name of a script or function. Inside, the first one is called $1.',
  { names: ['argument', 'arguments'], see: ['script', 'shell-variable'] },
);
t('cron', 'Basics', 'Cron job', 'A command that the system runs by itself on a schedule, such as a nightly backup.', {
  names: ['cron', 'cron job', 'cron jobs', 'scheduled job', 'scheduled jobs'],
  why: 'If a root job runs a file that others can change, whoever changes it controls root.',
  see: ['cmd:crontab', 'persistence'],
});
t(
  'environment-variable',
  'Basics',
  'Environment variable',
  'A named value that programs can read, such as HOME for your home folder.',
  { names: ['environment variable', 'environment variables'], see: ['cmd:env', 'path-variable'] },
);
t('path-variable', 'Basics', 'PATH', 'The list of folders the shell searches when you type a command name.', {
  names: ['PATH'],
  see: ['environment-variable', 'cmd:which'],
});
t(
  'kernel',
  'Basics',
  'Kernel',
  'The core of the operating system. It controls the hardware and decides what every program may do.',
  { names: ['kernel'], see: ['cmd:uname'] },
);
t(
  'etc-passwd',
  'Basics',
  '/etc/passwd',
  'The list of accounts on a Linux system. Despite the name it holds no passwords today, and every user can read it.',
  { names: ['/etc/passwd'], see: ['etc-shadow', 'account'] },
);
t(
  'etc-shadow',
  'Basics',
  '/etc/shadow',
  'The file where Linux keeps password hashes. Only root should be able to read it.',
  { names: ['/etc/shadow'], see: ['hash', 'cracking', 'etc-passwd'] },
);
t(
  'sudoers',
  'Basics',
  'Sudoers',
  'The rules that say who may run which commands as root. NOPASSWD in a rule means no password is asked for.',
  { names: ['sudoers', '/etc/sudoers', 'NOPASSWD'], see: ['cmd:sudo', 'least-privilege'] },
);
t('host', 'Basics', 'Host', 'Any machine on a network: a laptop, a server or a phone.', {
  names: ['host', 'hosts', 'live host', 'live hosts'],
  see: ['server', 'ip-address'],
});
t(
  'server',
  'Basics',
  'Server',
  'A computer, or a program on it, that answers requests from others. The one asking is called the client.',
  { names: ['server', 'servers', 'web server', 'file server'], see: ['service', 'port'] },
);
t(
  'database',
  'Basics',
  'Database',
  'A program that stores information in tables and answers questions about it. MySQL is a common one.',
  { names: ['database', 'databases', 'MySQL'], see: ['sql', 'sql-injection'] },
);
t(
  'hexadecimal',
  'Basics',
  'Hexadecimal',
  'A way of writing numbers with sixteen digits, 0 to 9 and a to f. Hashes and MAC addresses are written this way.',
  { names: ['hexadecimal', 'hex'], see: ['cmd:xxd', 'hash'] },
);

/* ================= NETWORKING ================= */
t('network', 'Networking', 'Network', 'A group of machines that can send data to each other.', {
  names: ['network', 'networks'],
  see: ['lan', 'subnet', 'router'],
});
t(
  'ip-address',
  'Networking',
  'IP address',
  'The number that identifies a machine on a network, such as 10.10.10.20. Data is delivered to it much like post to a street address.',
  {
    names: ['IP', 'IPs', 'IP address', 'IP addresses', 'IPv4'],
    why: 'Logs record IP addresses, so they are often the first clue about who did something. They can change or be shared, so they are not proof of a person.',
    see: ['subnet', 'private-ip', 'dns'],
  },
);
t(
  'ipv6',
  'Networking',
  'IPv6',
  'The newer kind of IP address, such as 2001:db8::1. It exists because the older kind, IPv4, ran out of numbers.',
  { names: ['IPv6'], see: ['ip-address'] },
);
t(
  'private-ip',
  'Networking',
  'Private address',
  'An IP address that works only inside a local network: 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x. The internet does not carry traffic to them.',
  {
    names: ['private address', 'private addresses', 'private IP', 'private IPs', 'private range'],
    see: ['nat', 'ip-address'],
  },
);
t('public-ip', 'Networking', 'Public address', 'An IP address that can be reached from anywhere on the internet.', {
  names: ['public address', 'public addresses', 'public IP', 'public IPs'],
  see: ['private-ip', 'nat'],
});
t(
  'subnet',
  'Networking',
  'Subnet',
  'A slice of a network whose addresses belong together. Machines in the same subnet talk directly. To reach another one they go through a router.',
  { names: ['subnet', 'subnets', 'subnetting'], see: ['cidr', 'router', 'segmentation'] },
);
t(
  'cidr',
  'Networking',
  'CIDR (the /24)',
  'A short way to write a range of addresses. The number after the slash says how many of the 32 bits are fixed. So 10.10.10.0/24 covers 10.10.10.0 to 10.10.10.255, and a smaller number means a bigger range.',
  {
    names: [
      'CIDR',
      'prefix',
      'prefixes',
      '/29',
      'address range',
      'CIDR notation',
      '10.10.10.0/24',
      '10.10.20.0/24',
      '/24',
      '/16',
      '/25',
      '/26',
      '/27',
      '/28',
      '/30',
    ],
    see: ['subnet', 'netmask'],
  },
);
t(
  'netmask',
  'Networking',
  'Subnet mask',
  'Another way to write the size of a subnet. 255.255.255.0 means the same as /24.',
  { names: ['subnet mask', 'netmask', '255.255.255.0'], see: ['cidr', 'subnet'] },
);
t(
  'broadcast',
  'Networking',
  'Broadcast',
  'A message to every machine in the local network at once. The last address of a subnet is reserved for it.',
  { names: ['broadcast', 'broadcast address'], see: ['subnet', 'arp'] },
);
t(
  'port',
  'Networking',
  'Port',
  'A numbered door on a machine, from 1 to 65535. Each service listens at its own: web pages at 80 and 443, SSH at 22.',
  {
    names: ['port', 'ports', 'port number'],
    why: 'Every open port is a way in, so close the ones you do not need.',
    see: ['service', 'port-scan', 'firewall'],
  },
);
t(
  'open-port',
  'Networking',
  'Open, closed and filtered',
  'What a scan can find at a port. Open means a program answered. Closed means the machine answered that nothing is there. Filtered means no useful answer came back, usually because of a firewall.',
  {
    names: ['open port', 'open ports', 'closed port', 'filtered', 'filtered port'],
    see: ['port', 'port-scan', 'firewall'],
  },
);
t(
  'protocol',
  'Networking',
  'Protocol',
  'An agreed set of rules for how two machines talk, like a shared language. HTTP and SSH are protocols.',
  { names: ['protocol', 'protocols'], see: ['tcp', 'http'] },
);
t(
  'packet',
  'Networking',
  'Packet',
  'A small piece of data travelling over a network. Anything large is cut into many packets, each marked with where it came from and where it is going.',
  { names: ['packet', 'packets'], see: ['ip-address', 'sniffing', 'cmd:tcpdump'] },
);
t(
  'frame',
  'Networking',
  'Frame',
  'The wrapper that carries a packet across one local link, addressed with MAC addresses. Each router removes it and puts on a new one.',
  { names: ['Ethernet frame', 'Ethernet frames', 'Ethernet'], see: ['packet', 'mac-address'] },
);
t(
  'tcp',
  'Networking',
  'TCP',
  'A way of sending data that checks everything arrived and in the right order. It is used for web pages, SSH and email.',
  { names: ['TCP'], see: ['handshake', 'udp', 'port'] },
);
t(
  'udp',
  'Networking',
  'UDP',
  'A way of sending data without checking that it arrived. It is fast, so it suits calls, games and DNS lookups.',
  { names: ['UDP'], see: ['tcp', 'dns'] },
);
t(
  'tcp-ip',
  'Networking',
  'TCP/IP',
  'The family of protocols the internet runs on. IP finds the right machine, and TCP makes sure the data arrives complete.',
  { names: ['TCP/IP'], see: ['tcp', 'ip-address', 'osi'] },
);
t(
  'handshake',
  'Networking',
  'TCP handshake',
  'The three short messages that open a TCP connection: SYN ("can we talk?"), SYN-ACK ("yes, can you hear me?") and ACK ("yes").',
  {
    names: ['handshake', 'three-way handshake', 'TCP handshake', 'SYN', 'SYN-ACK', 'ACK'],
    why: 'Port scanners send a SYN and watch the reply to learn whether a port is open.',
    see: ['tcp', 'port-scan'],
  },
);
t(
  'icmp',
  'Networking',
  'ICMP',
  'The protocol machines use for short status messages, such as "I am here" or "that address cannot be reached". ping uses it.',
  { names: ['ICMP'], see: ['cmd:ping', 'ping-sweep'] },
);
t(
  'ttl',
  'Networking',
  'TTL (time to live)',
  'In a packet, a counter that drops by one at every router, so that lost packets do not circle forever. In DNS, how many seconds an answer may be remembered.',
  { names: ['TTL', 'time to live'], see: ['packet', 'cmd:traceroute', 'dns'] },
);
t('hop', 'Networking', 'Hop', 'One step from router to router on the way to a destination.', {
  names: ['hop', 'hops', 'next hop'],
  see: ['cmd:traceroute', 'router'],
});
t(
  'osi',
  'Networking',
  'OSI model',
  'A way of describing networking as seven layers, from the cable at layer 1 to the application at layer 7. It helps you say where a problem is.',
  { names: ['OSI', 'OSI model', 'layer 2', 'layer 3', 'layer 4', 'layer 7'], see: ['protocol', 'tcp-ip'] },
);
t(
  'mac-address',
  'Networking',
  'MAC address',
  'The hardware address of a network card, such as 52:54:00:12:34:56. It is used only inside the local network.',
  {
    names: ['MAC', 'MAC address', 'MAC addresses', 'hardware address'],
    why: 'It is easy to change in software, so it is weak proof of identity.',
    see: ['arp', 'ip-address', 'switch'],
  },
);
t(
  'arp',
  'Networking',
  'ARP',
  'How a machine finds the MAC address that goes with an IP address on the local network. It asks everyone, "who has this address?"',
  {
    names: ['ARP', 'ARP table', 'neighbour table', 'ARP cache'],
    why: 'Nobody checks the answers, and that is what ARP spoofing abuses.',
    see: ['mac-address', 'arp-spoofing'],
  },
);
t(
  'arp-spoofing',
  'Networking',
  'ARP spoofing',
  'Sending false ARP answers so that other machines deliver their traffic to you.',
  { names: ['ARP spoofing', 'ARP poisoning'], see: ['arp', 'mitm', 'sniffing'] },
);
t(
  'dhcp',
  'Networking',
  'DHCP',
  'The service that hands out IP addresses automatically when a device joins a network. It also tells the device which router and DNS server to use.',
  { names: ['DHCP', 'DHCP lease'], see: ['ip-address', 'gateway', 'dns'] },
);
t(
  'dns',
  'Networking',
  'DNS',
  'The phone book of the internet. It turns a name such as shop.tayri.lab into an IP address.',
  { names: ['DNS', 'name server', 'name servers', 'DNS server'], see: ['dns-record', 'domain', 'cmd:dig'] },
);
t(
  'dns-record',
  'Networking',
  'DNS record',
  'One entry in DNS. A gives an IPv4 address, AAAA an IPv6 address, MX the mail server, NS the name server, CNAME another name, and TXT free text.',
  {
    names: [
      'DNS record',
      'DNS records',
      'A record',
      'A records',
      'MX record',
      'MX records',
      'TXT record',
      'TXT records',
      'CNAME',
      'CNAME record',
      'NS record',
      'AAAA record',
      'MX',
    ],
    see: ['dns', 'cmd:dig'],
  },
);
t(
  'zone-transfer',
  'Networking',
  'Zone transfer',
  'A request for a complete copy of the DNS records of a domain. It is meant for backup name servers.',
  {
    names: ['zone transfer', 'zone transfers', 'AXFR'],
    why: 'If anyone may ask, an attacker gets a list of every machine name in one go.',
    see: ['dns', 'reconnaissance'],
  },
);
t(
  'dns-spoofing',
  'Networking',
  'DNS spoofing',
  'Giving a false DNS answer so that a correct name leads to the wrong machine.',
  { names: ['DNS spoofing', 'DNS poisoning', 'DNS cache poisoning'], see: ['dns', 'mitm', 'phishing'] },
);
t(
  'domain',
  'Networking',
  'Domain name',
  'A readable name for a place on a network, such as tayri.lab. shop.tayri.lab is a subdomain of it.',
  { names: ['domain', 'domains', 'domain name', 'domain names', 'subdomain', 'subdomains'], see: ['dns', 'cmd:whois'] },
);
t(
  'router',
  'Networking',
  'Router',
  'A device that passes packets from one network to another. The one at home connects you to the internet.',
  { names: ['router', 'routers', 'routing'], see: ['gateway', 'routing-table', 'switch'] },
);
t(
  'switch',
  'Networking',
  'Switch',
  'A device that connects machines inside one network and sends each frame only to the machine it is meant for.',
  { names: ['network switch', 'network switches'], see: ['mac-address', 'router', 'vlan'] },
);
t(
  'gateway',
  'Networking',
  'Default gateway',
  'The router a machine uses for every address outside its own subnet. It is the way out.',
  { names: ['gateway', 'default gateway', 'default route', 'default routes'], see: ['router', 'routing-table'] },
);
t(
  'routing-table',
  'Networking',
  'Routing table',
  'The list a machine uses to decide where to send a packet next. See yours with ip r.',
  { names: ['routing table', 'routing tables', 'route', 'routes'], see: ['gateway', 'cmd:ip'] },
);
t(
  'network-interface',
  'Networking',
  'Network interface',
  'A connection point between a machine and a network, such as a cable socket or Wi-Fi. Linux names them eth0, wlan0 and so on.',
  {
    names: ['network interface', 'network interfaces', 'network card', 'network cards', 'eth0'],
    see: ['ip-address', 'mac-address', 'loopback'],
  },
);
t(
  'loopback',
  'Networking',
  'Localhost',
  'The address 127.0.0.1, which always means "this machine itself". A service that listens only there cannot be reached from other machines.',
  { names: ['localhost', 'loopback', '127.0.0.1'], see: ['network-interface', 'service', 'bind'] },
);
t(
  'bind',
  'Networking',
  'Bind address',
  'The address a service listens on. 127.0.0.1 means only this machine can connect, and 0.0.0.0 means it listens on every IPv4 address the machine has.',
  { names: ['bound to', 'bind address', '0.0.0.0'], see: ['loopback', 'port'] },
);
t('socket', 'Networking', 'Socket', 'One end of a network connection, made of an IP address and a port.', {
  names: ['socket', 'sockets'],
  see: ['port', 'cmd:ss'],
});
t(
  'nat',
  'Networking',
  'NAT',
  'What a home router does so that many devices can share one public address. It rewrites the addresses on packets and remembers which reply belongs to whom.',
  { names: ['NAT', 'port forwarding'], see: ['private-ip', 'public-ip', 'router'] },
);
t('lan', 'Networking', 'LAN', 'A local network: the machines in one home, office or lab.', {
  names: ['LAN', 'local network'],
  see: ['wan', 'network', 'switch'],
});
t('wan', 'Networking', 'WAN', 'A network that joins places far apart. The internet is the largest one.', {
  names: ['WAN'],
  see: ['lan', 'router'],
});
t(
  'vlan',
  'Networking',
  'VLAN',
  'A way to split one physical switch into separate networks, so that guests and servers do not share one.',
  { names: ['VLAN', 'VLANs'], see: ['segmentation', 'switch'] },
);
t(
  'wifi',
  'Networking',
  'Wi-Fi',
  'A network without cables. Everything goes through the air as radio, so everybody in range can hear it, and only encryption keeps it private.',
  { names: ['Wi-Fi', 'wireless'], see: ['access-point', 'ssid', 'wpa2'] },
);
t(
  'access-point',
  'Networking',
  'Access point',
  'The box that sends out a Wi-Fi network and joins it to the cable. The router at home usually has one built in.',
  { names: ['access point', 'access points'], see: ['wifi', 'bssid', 'cmd:hostapd_cli'] },
);
t(
  'ssid',
  'Networking',
  'SSID',
  'The name of a Wi-Fi network, the one you see in the list. It is only a label: anybody can send out the same name.',
  { names: ['SSID', 'hidden network'], see: ['bssid', 'evil-twin'] },
);
t(
  'bssid',
  'Networking',
  'BSSID',
  'The address of one access point, written like a MAC address. A large network has one name and many BSSIDs.',
  { names: ['BSSID', 'BSSIDs'], see: ['ssid', 'mac-address', 'access-point'] },
);
t(
  'monitor-mode',
  'Networking',
  'Monitor mode',
  'A mode in which a wireless card takes in everything in the air, and not only what is meant for it. It cannot be connected to a network at the same time.',
  { names: ['monitor mode'], see: ['cmd:airmon-ng', 'sniffing', 'cmd:airodump-ng'] },
);
t(
  'segmentation',
  'Networking',
  'Network segmentation',
  'Dividing a network into parts with controlled crossings between them.',
  {
    names: ['segmentation', 'network segmentation', 'segment', 'segments'],
    why: 'An attacker who breaks into one part does not automatically reach the rest.',
    see: ['vlan', 'dmz', 'lateral-movement'],
  },
);
t(
  'dmz',
  'Networking',
  'DMZ',
  'A separate zone for machines the public may reach, such as a web server. If one is broken into, the internal network is still behind another firewall.',
  { names: ['DMZ'], see: ['segmentation', 'firewall'] },
);
t(
  'vpn',
  'Networking',
  'VPN',
  'An encrypted tunnel to another network. Staff use one to reach internal systems safely from outside.',
  { names: ['VPN', 'VPNs'], see: ['encryption', 'private-ip'] },
);
t(
  'proxy',
  'Networking',
  'Proxy',
  'A machine that passes requests on for someone else. The other side sees the proxy instead of the real sender.',
  { names: ['proxy', 'proxies', 'reverse proxy'], see: ['nat', 'vpn'] },
);
t('bandwidth', 'Networking', 'Bandwidth', 'How much data a connection can carry per second.', {
  names: ['bandwidth'],
  see: ['latency', 'ddos'],
});
t(
  'latency',
  'Networking',
  'Latency',
  'How long data takes to get there, measured in milliseconds. ping shows the time there and back.',
  { names: ['latency', 'round trip', 'round-trip time'], see: ['cmd:ping', 'bandwidth'] },
);
t(
  'ssh-protocol',
  'Networking',
  'SSH',
  'The standard way to control another machine through an encrypted terminal. It normally listens on port 22.',
  {
    names: ['SSH', 'OpenSSH', 'Secure Shell'],
    why: 'It is guessed at constantly on the internet, so use keys and turn off root login.',
    see: ['cmd:ssh', 'ssh-key', 'sshd-config'],
  },
);
t(
  'ftp',
  'Networking',
  'FTP',
  'An old way to move files between machines. It sends passwords without encryption, so use SFTP or scp instead.',
  { names: ['FTP'], see: ['cmd:scp', 'plaintext'] },
);
t(
  'telnet',
  'Networking',
  'Telnet',
  'An old way to control another machine. Everything, passwords included, travels unencrypted, which is why SSH replaced it.',
  { names: ['telnet', 'Telnet'], see: ['ssh-protocol', 'plaintext', 'sniffing'] },
);
t(
  'smb',
  'Networking',
  'SMB',
  'The protocol Windows uses to share files and printers, on port 445. Samba is the version for Linux.',
  { names: ['SMB', 'Samba'], see: ['port', 'ransomware'] },
);

t(
  'tcp-flags',
  'Networking',
  'TCP flags',
  'Small marks in a TCP packet that say what it is for: open a connection, confirm, send data, close or refuse.',
  { names: ['TCP flags', 'TCP flag', 'RST', 'FIN', 'reset'], see: ['handshake', 'open-port', 'cmd:tcpdump'] },
);
t(
  'pcap',
  'Networking',
  'Packet capture',
  'A recording of network traffic, saved in a file to study later. Such files usually end in .pcap.',
  {
    names: ['packet capture', 'packet captures', 'capture', 'capture file', 'pcap'],
    see: ['packet', 'cmd:tcpdump', 'cmd:tshark'],
  },
);
t(
  'reverse-dns',
  'Networking',
  'Reverse lookup',
  'Asking DNS the other way round: which name belongs to this address?',
  { names: ['reverse lookup', 'reverse lookups', 'PTR', 'PTR record'], see: ['dns-record', 'cmd:dig'] },
);
t(
  'hosts-file',
  'Networking',
  '/etc/hosts',
  'A list of names and addresses on your own machine. It is read before DNS, so an entry here wins.',
  { names: ['/etc/hosts', 'hosts file'], see: ['dns', 'cmd:getent'] },
);
t('resolv-conf', 'Networking', '/etc/resolv.conf', 'The file that tells a Linux machine which DNS server to ask.', {
  names: ['/etc/resolv.conf', 'resolv.conf'],
  see: ['dns', 'cmd:dig'],
});

/* ================= WEB ================= */
t(
  'http',
  'Web',
  'HTTP',
  'The language browsers and web servers speak. The browser sends a request and the server sends a response. Nothing in it is encrypted.',
  { names: ['HTTP'], see: ['https', 'http-status', 'http-header'] },
);
t(
  'https',
  'Web',
  'HTTPS',
  'HTTP inside an encrypted connection, normally on port 443. Others on the network cannot read or change what you send. It does not prove that the site is honest.',
  { names: ['HTTPS'], see: ['tls', 'http', 'certificate'] },
);
t(
  'url',
  'Web',
  'URL',
  'A web address. It names the protocol, the host, the page and often some input after a question mark, as in ?category=bags.',
  { names: ['URL', 'URLs', 'web address'], see: ['parameter', 'http'] },
);
t(
  'redirect',
  'Web',
  'Redirect',
  'An answer that says "go to this other address instead". Browsers follow it at once, without asking.',
  { names: ['redirect', 'redirects'], see: ['url', 'http-status', 'http-header'] },
);
t(
  'user-agent',
  'Web',
  'User agent',
  'The name a browser or program gives itself in every web request. Anyone can send any name.',
  { names: ['user agent', 'User-Agent'], see: ['http-header', 'cmd:curl'] },
);
t(
  'mail-server',
  'Web',
  'Mail server',
  'A machine that takes in mail, passes it on and keeps mailboxes. Postfix is a common program for it. The MX record of a domain names the server.',
  { names: ['mail server', 'mail servers', 'postfix'], see: ['dns-record', 'received-line', 'spf'] },
);
t(
  'email-header',
  'Web',
  'Email headers',
  'The lines above the text of a message: who it claims to be from, where answers go, and the way it took. Mail programs hide most of them.',
  { names: ['email header', 'email headers', 'Reply-To'], see: ['received-line', 'phishing', 'spoofing'] },
);
t(
  'received-line',
  'Web',
  'Received line',
  'The stamp every mail server puts on top of a message: who handed it over, from which address, and when.',
  { names: ['Received line', 'Received lines'], see: ['email-header', 'mail-server', 'ip-address'] },
);
t(
  'parameter',
  'Web',
  'Parameter',
  'A piece of input sent to a web page, such as category=bags. Anyone can change it, so the server must never trust it.',
  { names: ['parameter', 'parameters', 'query string'], see: ['url', 'sql-injection', 'input-validation'] },
);
t(
  'http-status',
  'Web',
  'HTTP status code',
  'The three-digit result of a web request. 200 is fine, 302 sends you to another page, 401 asks you to log in, 403 is forbidden, 404 is not found and 500 is an error in the server.',
  { names: ['status code', 'status codes', '302', '401', '403', '404', '302 redirect'], see: ['http', 'cmd:curl'] },
);
t(
  'http-header',
  'Web',
  'HTTP header',
  'Extra lines sent along with a web request or response, such as the browser type, cookies or the server software.',
  { names: ['HTTP header', 'HTTP headers', 'response headers', 'request headers'], see: ['cookie', 'cmd:curl'] },
);
t(
  'cookie',
  'Web',
  'Cookie',
  'A small piece of text a website stores in your browser and gets back with every request. A session cookie proves that you are logged in.',
  {
    names: ['cookie', 'cookies', 'session cookie', 'session cookies'],
    why: 'Whoever steals your session cookie can act as you without the password.',
    see: ['session', 'xss'],
  },
);
t('session', 'Web', 'Session', 'The period during which a system remembers who you are after you log in.', {
  names: ['session', 'sessions'],
  see: ['cookie'],
});
t(
  'html',
  'Web',
  'HTML',
  'The code a web page is written in. Comments, written <!-- like this -->, do not show on the page, but anyone can read them in the source.',
  { names: ['HTML', 'HTML comment', 'page source'], see: ['escaping', 'xss'] },
);
t('javascript', 'Web', 'JavaScript', 'The programming language that runs inside web pages.', {
  names: ['JavaScript'],
  see: ['xss', 'html'],
});
t(
  'api',
  'Web',
  'API',
  'A way for programs to ask another program for data or actions, instead of a person using a page.',
  { names: ['API', 'APIs'], see: ['http', 'parameter'] },
);
t(
  'nginx',
  'Web',
  'nginx',
  'A popular web server, the software that receives web requests and sends back pages. Say it "engine x".',
  { names: ['nginx'], see: ['server', 'http'] },
);
t(
  'robots',
  'Web',
  'robots.txt',
  'A public file that asks search engines to stay out of certain pages. It blocks nobody, and it can point attackers to the interesting ones.',
  { names: ['robots.txt'], see: ['reconnaissance', 'cmd:gobuster'] },
);
t('sql', 'Web', 'SQL', 'The language used to ask a database for information, as in SELECT name FROM users.', {
  names: ['SQL'],
  see: ['database', 'sql-injection'],
});
t('query', 'Web', 'Query', 'A question put to a database or a search tool.', {
  names: ['query', 'queries'],
  see: ['sql', 'siem'],
});
t(
  'sql-injection',
  'Web',
  'SQL injection',
  'Typing pieces of SQL into a form or web address so that the database runs them. It works when an app glues your input straight into its query.',
  {
    names: ['SQL injection', 'SQLi'],
    why: 'It can expose or change the whole database. Parameterized queries stop it.',
    see: ['union-select', 'prepared-statement', 'sql'],
  },
);
t(
  'union-select',
  'Web',
  'UNION SELECT',
  'SQL that adds the results of a second question to the first. In an injection it makes a harmless page show data from another table.',
  { names: ['UNION SELECT'], see: ['sql-injection', 'sql'] },
);
t(
  'prepared-statement',
  'Web',
  'Parameterized query',
  'A safe way to build a database query. The SQL and the user input travel separately, so input can never turn into commands.',
  {
    names: [
      'parameterized query',
      'parameterized queries',
      'prepared statement',
      'prepared statements',
      'unsafe query builder',
      'query builder',
    ],
    see: ['sql-injection', 'input-validation'],
  },
);
t(
  'xss',
  'Web',
  'XSS (cross-site scripting)',
  'Getting a website to show your own JavaScript to other visitors, so that it runs in their browser. Stored XSS stays on the site, for example in a review.',
  {
    names: ['XSS', 'stored XSS', 'reflected XSS', 'cross-site scripting'],
    why: 'It can steal sessions or act in the name of a visitor. Escaping what the page shows stops it.',
    see: ['escaping', 'cookie', 'javascript'],
  },
);
t(
  'escaping',
  'Web',
  'Escaping',
  'Turning special characters into harmless text before showing them. The page then prints <script> on screen instead of running it.',
  { names: ['escape HTML', 'escapes HTML', 'escaping', 'escape_html', 'output encoding'], see: ['xss', 'html'] },
);
t(
  'idor',
  'Web',
  'IDOR',
  'Short for insecure direct object reference. You change a number in a web address, such as id=1041 to id=1042, and see the data of someone else because the app never checks who is asking.',
  { names: ['IDOR', 'invoice ownership', 'invoice leak'], see: ['authorization', 'parameter'] },
);
t(
  'lfi',
  'Web',
  'Path traversal and LFI',
  'Tricking a website into opening files it should not, often by adding ../ to climb out of the allowed folder. LFI stands for local file inclusion.',
  {
    names: ['LFI', 'path traversal', 'directory traversal', 'local file inclusion'],
    see: ['parameter', 'input-validation', 'path'],
  },
);
t(
  'command-injection',
  'Web',
  'Command injection',
  'Adding your own shell command to input that a website passes to the system. After a ; or | the server runs yours as well.',
  {
    names: ['command injection', 'ping tool'],
    why: 'The attacker can run commands on the server itself.',
    see: ['shell', 'input-validation', 'reverse-shell'],
  },
);
t(
  'input-validation',
  'Web',
  'Input validation',
  'Checking that input looks the way it should before using it, and refusing the rest.',
  { names: ['input validation', 'validate input'], see: ['sql-injection', 'command-injection'] },
);
t('authentication', 'Web', 'Authentication', 'Proving who you are, for example with a password.', {
  names: ['authentication', 'authenticate'],
  see: ['authorization', 'mfa'],
});
t('authorization', 'Web', 'Authorization', 'Deciding what you may do once the system knows who you are.', {
  names: ['authorization', 'access control'],
  see: ['authentication', 'idor'],
});

/* ================= ATTACK ================= */
t(
  'pentest',
  'Attack',
  'Penetration test',
  'An attack carried out with the permission of the owner, to find weaknesses before criminals do. It ends with a report.',
  { names: ['penetration test', 'penetration testing', 'pentest', 'pentester'], see: ['scope', 'reconnaissance'] },
);
t(
  'scope',
  'Attack',
  'Scope',
  'The list of systems you have permission to test. Anything outside it is off limits, and testing it can be a crime.',
  { names: ['scope', 'in scope', 'out of scope'], see: ['pentest'] },
);
t(
  'reconnaissance',
  'Attack',
  'Reconnaissance',
  'Gathering information before doing anything else: which machines exist, what they run and who uses them.',
  { names: ['reconnaissance', 'recon'], see: ['enumeration', 'port-scan', 'ping-sweep'] },
);
t(
  'enumeration',
  'Attack',
  'Enumeration',
  'Listing the details of a target, such as users, shares, pages and software versions, to find a weak spot.',
  { names: ['enumeration', 'enumerate'], see: ['reconnaissance', 'banner'] },
);
t('ping-sweep', 'Attack', 'Ping sweep', 'Checking every address in a range to see which machines are switched on.', {
  names: ['ping sweep', 'host discovery'],
  see: ['cmd:nmap', 'icmp', 'cidr'],
});
t('port-scan', 'Attack', 'Port scan', 'Trying many ports on a machine to see which ones answer.', {
  names: ['port scan', 'port scans', 'port scanning', 'port scanner', 'scanning the network'],
  why: 'It shows an attacker the possible ways in, and it is often the first sign of trouble a defender sees.',
  see: ['cmd:nmap', 'open-port', 'port'],
});
t(
  'banner',
  'Attack',
  'Banner',
  'The short greeting a service sends when you connect. It often gives away the software name and version.',
  { names: ['banner', 'banners', 'banner grabbing'], see: ['enumeration', 'cve', 'cmd:nc'] },
);
t('vulnerability', 'Attack', 'Vulnerability', 'A weakness that lets someone do what they should not be able to do.', {
  names: ['vulnerability', 'vulnerabilities', 'vulnerable'],
  see: ['exploit', 'cve', 'patch'],
});
t('exploit', 'Attack', 'Exploit', 'A method or program that takes advantage of a vulnerability.', {
  names: ['exploit', 'exploits'],
  see: ['vulnerability', 'payload'],
});
t(
  'cve',
  'Attack',
  'CVE',
  'A public ID number for a known vulnerability, such as CVE-2021-44228. Everyone can then talk about the same problem.',
  { names: ['CVE', 'CVEs'], see: ['vulnerability', 'patch'] },
);
t('zero-day', 'Attack', 'Zero-day', 'A vulnerability that attackers know about before the maker has a fix.', {
  names: ['zero-day', 'zero day'],
  see: ['vulnerability', 'patch'],
});
t('payload', 'Attack', 'Payload', 'The part of an attack that does the actual work once it gets in.', {
  names: ['payload', 'payloads'],
  see: ['exploit', 'reverse-shell'],
});
t('brute-force', 'Attack', 'Brute force', 'Trying password after password until one works.', {
  names: ['brute force', 'brute-force', 'brute forcing', 'password guessing', 'guessing passwords'],
  why: 'Long passwords, keys and automatic bans make it useless.',
  see: ['wordlist', 'fail2ban', 'cmd:hydra'],
});
t(
  'wordlist',
  'Attack',
  'Wordlist',
  'A file full of likely passwords or page names, one per line, that a tool tries in turn.',
  { names: ['wordlist', 'wordlists'], see: ['brute-force', 'cracking'] },
);
t(
  'credential-stuffing',
  'Attack',
  'Credential stuffing',
  'Trying names and passwords leaked from one site on other sites. It works because people reuse passwords.',
  {
    names: ['credential stuffing', 'reuse passwords', 'password reuse', 'reused password'],
    see: ['brute-force', 'mfa'],
  },
);
t('credentials', 'Attack', 'Credentials', 'Whatever you log in with: a user name and password, or a key.', {
  names: ['credentials', 'credential'],
  see: ['authentication', 'ssh-key'],
});
t(
  'cracking',
  'Attack',
  'Password cracking',
  'Working out a password from its hash by hashing guesses until one matches. Nothing is reversed; it is fast guessing.',
  { names: ['password cracking', 'crack', 'cracking', 'cracked'], see: ['hash', 'cmd:john', 'salt'] },
);
t('foothold', 'Attack', 'Foothold', 'The first access an attacker gets on a system, usually as a normal user.', {
  names: ['foothold', 'initial access'],
  see: ['privilege-escalation', 'shell'],
});
t(
  'privilege-escalation',
  'Attack',
  'Privilege escalation',
  'Going from a limited user to a more powerful one, usually root.',
  {
    names: ['privilege escalation', 'privesc', 'type:privesc'],
    why: 'It often works through a small mistake, such as a sudo rule that is too generous.',
    see: ['root', 'sudoers', 'suid'],
  },
);
t(
  'reverse-shell',
  'Attack',
  'Reverse shell',
  'A shell where the victim machine connects out to the attacker. Many firewalls block incoming connections but let outgoing ones through.',
  { names: ['reverse shell', 'reverse shells'], see: ['cmd:nc', 'shell', 'cmd:ss'] },
);
t('backdoor', 'Attack', 'Backdoor', 'A hidden way back into a system that skips the normal login.', {
  names: ['backdoor', 'backdoors', 'hidden account'],
  see: ['persistence', 'cmd:useradd'],
});
t(
  'persistence',
  'Attack',
  'Persistence',
  'What an attacker does to keep access after a restart or a password change, such as adding an account, a key or a scheduled job.',
  { names: ['persistence', 'type:useradd'], see: ['backdoor', 'cron', 'ssh-key'] },
);
t(
  'lateral-movement',
  'Attack',
  'Lateral movement',
  'Moving from one broken-into machine to others on the same network.',
  { names: ['lateral movement', 'pivot', 'pivoting'], see: ['segmentation', 'credentials'] },
);
t('exfiltration', 'Attack', 'Exfiltration', 'Copying stolen data out of the network.', {
  names: ['exfiltration', 'exfiltrate'],
  see: ['kill-chain', 'cmd:scp'],
});
t(
  'kill-chain',
  'Attack',
  'Kill chain',
  'The usual stages of an attack: look around, break in, gain control, stay, then steal or destroy. Stopping any stage can stop the attack.',
  { names: ['kill chain'], see: ['reconnaissance', 'privilege-escalation', 'exfiltration'] },
);
t('malware', 'Attack', 'Malware', 'Any software made to do harm, including viruses, worms and ransomware.', {
  names: ['malware', 'virus', 'trojan', 'worm'],
  see: ['ransomware', 'ioc'],
});
t(
  'ransomware',
  'Attack',
  'Ransomware',
  'Malware that encrypts your files and demands money for the key. Backups kept offline are the best answer to it.',
  { names: ['ransomware'], see: ['malware', 'encryption', 'containment'] },
);
t(
  'rate-limit',
  'Defense',
  'Rate limit',
  'A limit on how often somebody may ask in a short time. It makes guessing slow.',
  { names: ['rate limit', 'rate limits', 'rate limiting'], see: ['brute-force', 'http-status', 'cmd:sleep'] },
);
t(
  'allowlist',
  'Defense',
  'Allowlist',
  'A list of what is always permitted. Automatic defenses check it first, so that they never lock out your own people.',
  { names: ['allowlist', 'allow list'], see: ['firewall', 'script'] },
);
t(
  'phishing',
  'Attack',
  'Phishing',
  'A fake message that tricks someone into giving up a password or opening a harmful file.',
  { names: ['phishing', 'spear phishing'], see: ['social-engineering', 'mfa'] },
);
t(
  'bec',
  'Attack',
  'Business email compromise',
  'Fraud with a real mailbox. The attacker takes over the account of a boss or supplier, reads along, and then asks for a payment to another bank account.',
  {
    names: ['business email compromise', 'invoice fraud'],
    see: ['phishing', 'social-engineering', 'forwarding-rule'],
  },
);
t(
  'lookalike-domain',
  'Attack',
  'Lookalike domain',
  'A domain that somebody registered because it can be mistaken for another one, such as tayri-login.example for tayri.lab.',
  { names: ['lookalike domain', 'lookalike domains', 'lookalike'], see: ['domain', 'phishing', 'url'] },
);
t(
  'forwarding-rule',
  'Attack',
  'Forwarding rule',
  'A setting that sends a copy of every new message somewhere else. Useful on holiday, and a favorite hiding place for somebody who wants to keep reading.',
  { names: ['forwarding rule', 'forwarding rules'], see: ['persistence', 'bec', 'exfiltration'] },
);
t(
  'social-engineering',
  'Attack',
  'Social engineering',
  'Tricking people instead of computers, for example by pretending to be IT support.',
  { names: ['social engineering'], see: ['phishing'] },
);
t(
  'sniffing',
  'Attack',
  'Sniffing',
  'Reading network traffic as it passes by. Encryption makes what is captured useless.',
  { names: ['sniffing', 'sniff', 'sniffer', 'eavesdropping'], see: ['cmd:tcpdump', 'packet', 'encryption'] },
);
t(
  'wifi-handshake',
  'Attack',
  'Wi-Fi handshake',
  'Four messages in which a device and an access point prove to each other that they know the password. With WPA2, a recording of them is enough to guess the password at home.',
  {
    names: ['Wi-Fi handshake', 'Wi-Fi handshakes', 'handshakes', 'four-way handshake'],
    see: ['wpa2', 'wpa3', 'cracking', 'deauth'],
  },
);
t(
  'deauth',
  'Attack',
  'Deauthentication',
  'A forged message that tells a device it has been disconnected. Old networks do not check who sent it. Attackers use it to annoy people, or to make a device show its handshake again.',
  { names: ['deauthentication', 'deauth', 'forged disconnects'], see: ['pmf', 'wifi-handshake', 'ddos'] },
);
t(
  'evil-twin',
  'Attack',
  'Evil twin',
  'A false access point that carries the name of a real network. Whoever joins it sends everything through the hands of the attacker.',
  { names: ['evil twin', 'evil twins'], see: ['ssid', 'bssid', 'mitm', 'phishing'] },
);
t(
  'mitm',
  'Attack',
  'Man in the middle',
  'An attacker who secretly sits between two machines and can read or change what they send.',
  { names: ['man in the middle', 'man-in-the-middle', 'MITM'], see: ['arp-spoofing', 'tls', 'sniffing'] },
);
t('spoofing', 'Attack', 'Spoofing', 'Pretending to be another machine or person by faking an address or a name.', {
  names: ['spoofing', 'spoofed', 'spoof'],
  see: ['arp-spoofing', 'dns-spoofing'],
});
t(
  'ddos',
  'Attack',
  'DoS and DDoS',
  'Overloading a service so that real users cannot reach it. In a DDoS the traffic comes from many machines at once.',
  { names: ['DoS', 'DDoS', 'denial of service', 'SYN flood'], see: ['bandwidth', 'handshake'] },
);
t('red-team', 'Attack', 'Red team', 'The people who play the attacker in an exercise.', {
  names: ['red team', 'red vs blue', 'red-vs-blue'],
  see: ['blue-team', 'pentest'],
});

t('beacon', 'Attack', 'Beacon', 'The regular call of malware to its controller, to ask for new orders.', {
  names: ['beacon', 'beacons', 'beaconing', 'phoning home'],
  see: ['malware', 'dns-tunnel', 'cmd:tcpdump'],
});
t('dns-tunnel', 'Attack', 'DNS tunnel', 'Smuggling data out of a network inside DNS questions.', {
  names: ['DNS tunnel', 'DNS tunnelling', 'DNS tunneling'],
  why: 'Almost every network lets DNS out, so it slips past many firewalls.',
  see: ['dns', 'exfiltration', 'beacon'],
});

/* ================= DEFENSE ================= */
t(
  'purple-team',
  'Defense',
  'Purple team',
  'Red and blue team working together on the same attack: one side carries it out, the other learns to see it and stop it, and then they try again.',
  { names: ['purple team', 'purple teaming'], see: ['red-team', 'blue-team', 'cmd:replay'] },
);
t(
  'wep',
  'Defense',
  'WEP',
  'The first encryption for Wi-Fi, from 1997. It is broken: with enough recorded traffic any password falls within minutes.',
  { names: ['WEP'], see: ['wpa2', 'wpa3'] },
);
t(
  'wpa2',
  'Defense',
  'WPA2',
  'The usual encryption for Wi-Fi since 2004. It is good as long as the password is long and not on any list.',
  { names: ['WPA2', 'CCMP', 'TKIP'], see: ['wpa3', 'wifi-handshake', 'wps'] },
);
t(
  'wpa3',
  'Defense',
  'WPA3',
  'The newer encryption for Wi-Fi. Its handshake, called SAE, cannot be recorded and guessed at home. Old devices do not know it.',
  { names: ['WPA3', 'SAE'], see: ['wpa2', 'pmf'] },
);
t(
  'pmf',
  'Defense',
  'Signed management frames',
  'Protection for the messages that run a Wi-Fi network, such as "you are disconnected". A device ignores the ones without a valid signature. The standard is called 802.11w.',
  { names: ['signed management frames', 'management frames', 'ieee80211w', '802.11w'], see: ['deauth', 'wpa3'] },
);
t(
  'wps',
  'Defense',
  'WPS',
  'A shortcut that connects devices with a button or an eight digit PIN instead of the password. The PIN can be guessed in hours, so switch it off.',
  { names: ['WPS'], see: ['cmd:reaver', 'cmd:wash', 'brute-force', 'wpa2'] },
);
t(
  'revocation',
  'Defense',
  'Revocation',
  'Declaring a key, password or session invalid, so that nobody can use it any more, whoever has a copy.',
  { names: ['revocation', 'revoke', 'revoked'], see: ['ssh-key', 'cookie', 'credentials'] },
);
t(
  'spf',
  'Defense',
  'SPF',
  'A DNS record in which the owner of a domain lists the machines that may send mail for it. Short for Sender Policy Framework.',
  { names: ['SPF'], see: ['dkim', 'dmarc', 'dns-record', 'spoofing'] },
);
t(
  'dkim',
  'Defense',
  'DKIM',
  'A signature that the sending mail server adds to a message. It shows which domain sent it and that nobody changed it on the way.',
  { names: ['DKIM'], see: ['spf', 'dmarc', 'signature'] },
);
t(
  'dmarc',
  'Defense',
  'DMARC',
  'A DNS record that says what to do with mail whose From line does not fit SPF or DKIM: nothing, put it aside, or refuse it.',
  { names: ['DMARC'], see: ['spf', 'dkim', 'spoofing'] },
);
t('blue-team', 'Defense', 'Blue team', 'The people who defend: they watch, harden and respond.', {
  names: ['blue team'],
  see: ['red-team', 'soc'],
});
t(
  'soc',
  'Defense',
  'SOC',
  'Security operations center. The team, and the room, that watches for attacks around the clock.',
  { names: ['SOC', 'SOC console', 'SOC analyst'], see: ['siem', 'alert', 'incident-response'] },
);
t(
  'siem',
  'Defense',
  'SIEM',
  'A system that collects the logs of all machines in one place, lets you search them and raises alerts. The Log Search window works like a small one.',
  { names: ['SIEM', 'Log Search'], see: ['log', 'alert', 'detection-rule'] },
);
t(
  'alert',
  'Defense',
  'Alert',
  'A message that something matched a detection rule. It says "look here"; it does not prove an attack.',
  { names: ['alert', 'alerts'], see: ['false-positive', 'detection-rule', 'severity'] },
);
t(
  'detection-rule',
  'Defense',
  'Detection rule',
  'A description of suspicious behaviour that a system watches for, such as more than five failed logins in a minute.',
  { names: ['detection rule', 'detection rules', 'threshold'], see: ['alert', 'siem', 'false-positive'] },
);
t(
  'false-positive',
  'Defense',
  'False positive',
  'An alert about something harmless. Too many of them and people stop looking.',
  { names: ['false positive', 'false positives', 'false alarm'], see: ['alert', 'detection-rule'] },
);
t('severity', 'Defense', 'Severity', 'How serious an alert or weakness is. Work on the highest first.', {
  names: ['severity'],
  see: ['alert', 'triage'],
});
t('triage', 'Defense', 'Triage', 'Quickly sorting alerts to decide what needs attention first.', {
  names: ['triage'],
  see: ['severity', 'incident-response'],
});
t('incident', 'Defense', 'Incident', 'An event that harms or threatens a system or its data, such as a break-in.', {
  names: ['incident', 'incidents'],
  see: ['incident-response', 'breach'],
});
t(
  'incident-response',
  'Defense',
  'Incident response',
  'The planned steps after an attack is noticed: understand it, contain it, remove it, recover, and learn from it.',
  { names: ['incident response'], see: ['containment', 'forensics', 'incident'] },
);
t('breach', 'Defense', 'Breach', 'When someone gets into a system or to data they had no right to.', {
  names: ['breach', 'breached', 'intrusion'],
  see: ['incident', 'exfiltration'],
});
t(
  'containment',
  'Defense',
  'Containment',
  'Stopping an attack from spreading, for example by cutting a machine off from the network, before you clean up.',
  { names: ['containment', 'contain the', 'isolated host'], see: ['cmd:isolate', 'incident-response'] },
);
t(
  'ioc',
  'Defense',
  'Indicator of compromise',
  'A trace that suggests a break-in, such as a known bad address, a strange file or an account nobody created. Often shortened to IOC.',
  {
    names: ['indicator of compromise', 'indicators of compromise', 'IOC', 'IOCs'],
    see: ['threat-hunting', 'forensics'],
  },
);
t('threat-hunting', 'Defense', 'Threat hunting', 'Searching the logs for attackers that no alert has caught.', {
  names: ['threat hunting', 'hunt', 'hunting'],
  see: ['siem', 'ioc'],
});
t(
  'firewall',
  'Defense',
  'Firewall',
  'A filter that decides which network traffic is let through and which is blocked.',
  { names: ['firewall', 'firewalls', 'firewall rule', 'firewall rules'], see: ['default-deny', 'cmd:ufw', 'port'] },
);
t(
  'default-deny',
  'Defense',
  'Default deny',
  'Blocking everything first and then allowing only what is needed. Anything you forget about stays closed.',
  {
    names: ['default deny', 'deny incoming by default', 'deny by default'],
    see: ['firewall', 'least-privilege'],
  },
);
t(
  'rule-order',
  'Defense',
  'Rule order',
  'Firewall rules are read from top to bottom, and the first one that fits decides.',
  { names: ['rule order', 'rule number'], see: ['firewall', 'cmd:ufw', 'default-deny'] },
);
t(
  'ids',
  'Defense',
  'IDS and IPS',
  'Systems that watch network traffic for attacks. An IDS raises an alert, and an IPS also blocks the traffic.',
  { names: ['IDS', 'IPS', 'intrusion detection'], see: ['alert', 'firewall'] },
);
t(
  'fail2ban',
  'Defense',
  'fail2ban',
  'A program that reads the logs and blocks an address after too many failed logins.',
  { names: ['fail2ban'], see: ['brute-force', 'cmd:fail2ban-client', 'firewall'] },
);
t(
  'hardening',
  'Defense',
  'Hardening',
  'Making a system harder to attack by removing what is not needed and tightening what is.',
  { names: ['harden', 'hardening', 'hardened'], see: ['attack-surface', 'patch', 'least-privilege'] },
);
t(
  'attack-surface',
  'Defense',
  'Attack surface',
  'Everything an attacker could try: open ports, web pages, accounts and people. Less is better.',
  { names: ['attack surface'], see: ['hardening', 'port'] },
);
t(
  'least-privilege',
  'Defense',
  'Least privilege',
  'Giving each person and program only the rights they need and nothing more.',
  { names: ['least privilege'], see: ['sudoers', 'permissions'] },
);
t(
  'defense-in-depth',
  'Defense',
  'Defense in depth',
  'Using several layers of protection, so that one failure is not the end.',
  { names: ['defense in depth'], see: ['firewall', 'segmentation'] },
);
t('patch', 'Defense', 'Patch', 'An update that fixes a problem. Many break-ins use holes that already had one.', {
  names: ['patch', 'patches', 'patched', 'patching'],
  see: ['vulnerability', 'cve'],
});
t(
  'mfa',
  'Defense',
  'Multi-factor authentication',
  'Asking for a second proof besides the password, such as a code on your phone. A stolen password alone is then not enough.',
  {
    names: ['multi-factor authentication', 'two-factor authentication', 'MFA', '2FA'],
    see: ['authentication', 'phishing'],
  },
);
t(
  'sshd-config',
  'Defense',
  'sshd_config',
  'The settings file of the SSH server. PermitRootLogin decides whether root may log in, and PasswordAuthentication decides whether passwords are accepted.',
  {
    names: ['sshd_config', '/etc/ssh/sshd_config', 'PermitRootLogin', 'PasswordAuthentication'],
    see: ['ssh-protocol', 'ssh-key', 'hardening'],
  },
);
t(
  'honeypot',
  'Defense',
  'Honeypot',
  'A fake system set up to attract attackers. Nobody has a reason to touch it, so any visit is suspicious.',
  { names: ['honeypot', 'honeypots'], see: ['alert', 'ioc'] },
);
t(
  'backup',
  'Defense',
  'Backup',
  'A copy of your data kept somewhere else. One left on a public website is a gift to attackers.',
  { names: ['backup', 'backups'], see: ['ransomware'] },
);

/* ================= FORENSICS ================= */
t(
  'forensics',
  'Forensics',
  'Digital forensics',
  'Finding out from the traces on computers what happened, in a way that others can check.',
  { names: ['digital forensics', 'forensics'], see: ['evidence', 'disk-image', 'timeline'] },
);
t(
  'evidence',
  'Forensics',
  'Evidence',
  'Data that shows what happened. It counts only if you can prove that nobody changed it since it was found.',
  {
    names: ['evidence'],
    why: 'Who had it, when, and its hash are written down at every step. That record is called the chain of custody.',
    see: ['hash', 'write-protection', 'disk-image'],
  },
);
t(
  'disk-image',
  'Forensics',
  'Disk image',
  'A copy of a whole disk in one file, down to the last byte. It holds the files, the empty space and whatever was deleted.',
  {
    names: ['disk image', 'disk images'],
    why: 'You work on the copy, and the original stays as it was.',
    see: ['cmd:dd', 'evidence', 'cmd:mmls'],
  },
);
t(
  'write-protection',
  'Forensics',
  'Write protection',
  'A lock that lets you read a disk but not change it. Laboratories use a small box between the disk and the computer, called a write blocker.',
  { names: ['write protection', 'write blocker', 'read-only'], see: ['cmd:blockdev', 'evidence'] },
);
t(
  'partition',
  'Forensics',
  'Partition',
  'A section of a disk that is used as if it were a disk of its own. A small table at the start of the disk lists them.',
  { names: ['partition', 'partitions'], see: ['cmd:mmls', 'sector', 'file-system'] },
);
t(
  'sector',
  'Forensics',
  'Sector',
  'The smallest piece a disk can read or write, usually 512 bytes. Places on a disk are counted in sectors.',
  { names: ['sector', 'sectors'], see: ['partition', 'cmd:mmls'] },
);
t(
  'file-system',
  'Forensics',
  'File system',
  'The bookkeeping that turns raw disk space into files and folders: names, sizes, times and places.',
  { names: ['file system', 'file systems'], see: ['inode', 'partition'] },
);
t(
  'inode',
  'Forensics',
  'Inode',
  'The record a Linux file system keeps for each file: size, owner, times and where the data is. The name is not in it, because the folder keeps the names.',
  { names: ['inode', 'inodes'], see: ['cmd:istat', 'cmd:icat', 'deleted-file'] },
);
t(
  'deleted-file',
  'Forensics',
  'Deleted file',
  'A file whose name was crossed out and whose space was marked as free. The content stays until something else is written there.',
  {
    names: ['deleted file', 'deleted files', 'unallocated space'],
    why: 'It is why a lost file can often be saved, and why a sold disk has to be wiped.',
    see: ['cmd:fls', 'cmd:icat', 'carving'],
  },
);
t(
  'carving',
  'Forensics',
  'File carving',
  'Cutting files out of raw data by their first and last bytes, without any help from the file system.',
  { names: ['file carving', 'carving', 'carver'], see: ['magic-bytes', 'cmd:foremost'] },
);
t(
  'magic-bytes',
  'Forensics',
  'File signature',
  'The fixed bytes that every file of a kind begins with, also called magic bytes. A PDF starts with %PDF and a zip archive with PK.',
  {
    names: ['file signature', 'magic bytes', 'first bytes'],
    why: 'An ending like .jpg can be changed by anyone. The first bytes show what the file really is.',
    see: ['cmd:file', 'cmd:xxd', 'carving'],
  },
);
t(
  'metadata',
  'Forensics',
  'Metadata',
  'Data about data: when a photo was taken, with which camera and where, or who wrote a document.',
  {
    names: ['metadata', 'EXIF'],
    why: 'People share a picture and give away their address with it.',
    see: ['cmd:exiftool'],
  },
);
t(
  'memory-image',
  'Forensics',
  'Memory image',
  'A copy of everything in the working memory of a computer at one moment: programs, connections, and text that was never saved.',
  {
    names: ['memory image', 'memory dump'],
    why: 'Memory is empty after a restart, so it has to be saved while the computer is still on.',
    see: ['cmd:vol', 'process-tree', 'fileless'],
  },
);
t(
  'process-tree',
  'Forensics',
  'Process tree',
  'Which program was started by which. Every process has a parent, and a strange parent is often the first clue.',
  { names: ['process tree', 'family tree', 'PPID'], see: ['process', 'pid', 'cmd:vol'] },
);
t(
  'fileless',
  'Forensics',
  'Fileless malware',
  'Malware that runs in memory and leaves little or nothing on the disk, so a scan of the files does not find it.',
  { names: ['fileless malware', 'fileless'], see: ['memory-image', 'cmd:vol'] },
);
t(
  'timeline',
  'Forensics',
  'Timeline',
  'Everything that happened, sorted by time. For a disk it is made from the times of all its files.',
  { names: ['timeline'], see: ['cmd:mactime', 'log', 'timestomping'] },
);
t('timestomping', 'Forensics', 'Timestomping', 'Giving a file a false date so that it blends in with the old ones.', {
  names: ['timestomping', 'timestomp'],
  why: 'A file has several times, and the tools of attackers rarely fake them all.',
  see: ['timeline', 'cmd:istat'],
});
t(
  'web-shell',
  'Forensics',
  'Web shell',
  'A small page that an attacker puts on a web server. It runs any command that is sent to it.',
  { names: ['web shell', 'web shells'], see: ['backdoor', 'command-injection', 'cmd:grep'] },
);

/* ================= CRYPTO ================= */
t('encryption', 'Crypto', 'Encryption', 'Scrambling data so that only someone with the right key can read it.', {
  names: ['encryption', 'encrypt', 'encrypted'],
  see: ['symmetric', 'public-key', 'encoding'],
});
t('decryption', 'Crypto', 'Decryption', 'Turning encrypted data back into readable data with the right key.', {
  names: ['decryption', 'decrypt', 'decrypted'],
  see: ['encryption'],
});
t(
  'encoding',
  'Crypto',
  'Encoding',
  'Writing data in another form, such as base64, so that it travels safely. There is no key, so it keeps nothing secret.',
  { names: ['encoding', 'encoded', 'decode'], see: ['cmd:base64', 'encryption'] },
);
t('plaintext', 'Crypto', 'Plain text', 'Data that anyone can read, because it is not encrypted.', {
  names: ['plain text', 'plaintext', 'cleartext', 'unencrypted'],
  see: ['encryption', 'sniffing'],
});
t(
  'symmetric',
  'Crypto',
  'Symmetric encryption',
  'Encryption where the same key locks and unlocks. It is fast, but both sides need to share the key safely. AES is the usual choice.',
  { names: ['symmetric encryption', 'symmetric', 'AES', 'AES-256'], see: ['public-key', 'encryption'] },
);
t(
  'public-key',
  'Crypto',
  'Public and private key',
  'A matched pair of keys. You can give the public one to anybody. The private one stays with you, and only it can undo what the public one locked.',
  {
    names: ['public key', 'public keys', 'private key', 'private keys', 'key pair', 'asymmetric encryption'],
    see: ['ssh-key', 'signature', 'tls'],
  },
);
t(
  'ssh-key',
  'Crypto',
  'SSH key',
  'A pair of files used to log in without a password. The server holds the public half, in authorized_keys, and you keep the private half secret.',
  {
    names: ['SSH key', 'SSH keys', 'authorized_keys', 'id_ed25519'],
    why: 'A key cannot realistically be guessed, so servers that accept only keys shrug off password guessing.',
    see: ['public-key', 'ssh-protocol'],
  },
);
t(
  'hash',
  'Crypto',
  'Hash',
  'A fixed-length fingerprint of some data. The same input always gives the same hash, and you cannot run it backwards to get the input.',
  {
    names: ['hash', 'hashes', 'hashed', 'hashing', 'password hash', 'password hashes'],
    why: 'Good systems store the hash of a password, never the password itself.',
    see: ['cracking', 'salt', 'md5'],
  },
);
t(
  'md5',
  'Crypto',
  'MD5',
  'An old, very fast hash. That speed makes it a bad choice for passwords, because attackers can try billions of guesses per second.',
  { names: ['MD5'], see: ['hash', 'cracking', 'bcrypt'] },
);
t(
  'sha256',
  'Crypto',
  'SHA-256',
  'A modern hash with no known practical weakness. Good for checking files. For passwords use a slow one such as bcrypt.',
  { names: ['SHA-256', 'SHA256'], see: ['hash', 'cmd:sha256sum', 'bcrypt'] },
);
t(
  'bcrypt',
  'Crypto',
  'bcrypt',
  'A hash made for passwords. It is slow on purpose, which makes guessing expensive. Argon2 is a newer one built on the same idea.',
  { names: ['bcrypt', 'Argon2'], see: ['hash', 'salt'] },
);
t(
  'salt',
  'Crypto',
  'Salt',
  'Random text added to a password before hashing. Two people with the same password then get different hashes.',
  { names: ['salt', 'salted', 'salts'], see: ['hash', 'cracking'] },
);
t(
  'integrity',
  'Crypto',
  'Integrity',
  'Being sure that data was not changed. Comparing hashes is a common way to check.',
  { names: ['integrity', 'checksum', 'checksums'], see: ['hash', 'signature'] },
);
t(
  'signature',
  'Crypto',
  'Digital signature',
  'A mark made with a private key that anyone can check with the public key. It shows who made something and that it was not changed.',
  { names: ['digital signature', 'digital signatures'], see: ['public-key', 'certificate'] },
);
t(
  'tls',
  'Crypto',
  'TLS',
  'The encryption behind the padlock in your browser. It hides the traffic and checks that you reached the right server. SSL is its outdated ancestor.',
  { names: ['TLS', 'SSL', 'TLS/SSL', 'SSL/TLS'], see: ['https', 'certificate'] },
);
t(
  'certificate',
  'Crypto',
  'Certificate',
  'A digital ID card for a website. A trusted company, called a certificate authority, signs it to confirm who controls the domain.',
  { names: ['certificate', 'certificates', 'certificate authority'], see: ['tls', 'signature'] },
);

/* ================= MALWARE ================= */
t(
  'static-analysis',
  'Malware',
  'Static analysis',
  'Examining a program without running it: its texts, its functions, its hash. Nothing can go wrong while you only read.',
  { names: ['static analysis'], see: ['dynamic-analysis', 'cmd:strings', 'imports'] },
);
t(
  'dynamic-analysis',
  'Malware',
  'Dynamic analysis',
  'Running a program in a closed place and writing down what it does.',
  {
    names: ['dynamic analysis'],
    why: 'It shows what the texts hide. But you only see what the program chose to do this time.',
    see: ['static-analysis', 'virtual-machine', 'cmd:strace'],
  },
);
t(
  'virtual-machine',
  'Malware',
  'Virtual machine',
  'A computer that exists only as a program inside another computer. You can copy it, break it and throw it away.',
  {
    names: ['virtual machine', 'virtual machines'],
    why: 'Malware can be run there without harm, as long as no network cable leads out.',
    see: ['snapshot', 'dynamic-analysis', 'cmd:virsh'],
  },
);
t(
  'snapshot',
  'Malware',
  'Snapshot',
  'The complete state of a virtual machine at one moment. You can go back to it at any time.',
  { names: ['snapshot', 'snapshots'], see: ['virtual-machine', 'cmd:virsh'] },
);
t(
  'system-call',
  'Malware',
  'System call',
  'A request from a program to the operating system. Opening a file, sending data or starting another program all need one.',
  { names: ['system call', 'system calls'], see: ['cmd:strace', 'imports'] },
);
t(
  'imports',
  'Malware',
  'Imported functions',
  'Functions that a program does not contain itself but borrows from the system. The list shows what it is able to do.',
  { names: ['imported function', 'imported functions', 'imports'], see: ['cmd:nm', 'static-analysis'] },
);
t(
  'obfuscation',
  'Malware',
  'Obfuscation',
  'Writing a program so that people and scanners find it hard to read, while it still does the same.',
  { names: ['obfuscation', 'obfuscated'], see: ['encoding', 'packer', 'macro'] },
);
t(
  'macro',
  'Malware',
  'Macro',
  'A small program inside an office document. Some macros run as soon as the document is opened.',
  { names: ['macro', 'macros'], see: ['cmd:olevba', 'phishing', 'obfuscation'] },
);
t(
  'packer',
  'Malware',
  'Packer',
  'A tool that compresses a program and adds a small part that unpacks it again when it runs. From the outside you see only noise.',
  { names: ['packer', 'packers', 'packed', 'UPX'], see: ['entropy', 'cmd:upx', 'obfuscation'] },
);
t(
  'entropy',
  'Malware',
  'Entropy',
  'A measure of how random data is. For bytes it goes from 0, always the same, to 8, no pattern at all.',
  { names: ['entropy'], see: ['cmd:ent', 'packer', 'encryption'] },
);
t(
  'xor',
  'Malware',
  'XOR',
  'A way to combine two numbers bit by bit. Combine the result with the same key again, and the original is back.',
  { names: ['XOR'], see: ['cmd:xortool-xor', 'encryption', 'obfuscation'] },
);
t(
  'infection-marker',
  'Malware',
  'Infection marker',
  'Something that malware leaves behind to recognize a machine it has already taken, such as a file or a fixed text.',
  { names: ['infection marker', 'infection markers'], see: ['yara-rule', 'kill-switch', 'ioc'] },
);
t(
  'yara-rule',
  'Malware',
  'YARA rule',
  'A description of malware: texts or bytes to look for, and a condition that says how many of them must be there.',
  {
    names: ['YARA', 'YARA rule', 'YARA rules'],
    why: 'A hash fits one file. A good rule fits the whole family, including files that do not exist yet.',
    see: ['cmd:yara', 'ioc', 'false-positive'],
  },
);
t(
  'kill-switch',
  'Malware',
  'Kill switch',
  'A built-in brake. The malware checks something before it starts, for example whether a certain domain exists, and stops if it does.',
  { names: ['kill switch', 'kill switches'], see: ['sinkhole', 'malware', 'infection-marker'] },
);
t(
  'sinkhole',
  'Malware',
  'Sinkhole',
  'A DNS entry that sends a dangerous name to a machine of your own, where nothing happens.',
  { names: ['sinkhole', 'sinkholes'], see: ['dns', 'kill-switch', 'beacon'] },
);
