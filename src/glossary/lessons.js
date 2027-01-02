/* The lesson in each glossary entry. how: how it works, use: [command, what it gives you], watch: the usual beginner mistake. */
const L = {};
const l = (id, how, use = [], watch = '') => {
  L[id] = { how, use, watch };
};
export default L;

/* ================= COMMANDS ================= */
l(
  'cmd:pwd',
  'Your shell is always "standing" in one folder. Commands that take a file name look for it there first. pwd prints that folder as a full path, starting from /, the top of the system.',
  [['pwd', 'where am I?']],
  'If a file "does not exist" although you can see it, you are probably in a different folder. Check with pwd.',
);
l(
  'cmd:ls',
  'It reads the list of names kept in a folder and prints it. With -l each line gets details. In "-rw-r--r-- 1 learner learner 120 notes.txt" you read, from left to right: permissions, owner, group, size and name.',
  [
    ['ls', 'names only'],
    ['ls -la ~', 'everything in your home folder, hidden files included'],
    ['ls -l /etc/passwd', 'who owns one file, and who may change it'],
  ],
  'An empty answer does not always mean an empty folder. Try ls -a before you believe it.',
);
l(
  'cmd:cd',
  'It changes the folder your shell stands in. A path that starts with / counts from the top of the system. A path without it counts from where you are now.',
  [
    ['cd /var/log', 'go to an exact place'],
    ['cd ..', 'one folder up'],
    ['cd ~', 'back to your home folder'],
  ],
  'cd prints nothing when it works. Look at your prompt to see the new folder.',
);
l(
  'cmd:cat',
  'It opens the file, sends every byte to the screen and stops. The name comes from "concatenate": give it several files and it prints them one after the other.',
  [
    ['cat /etc/hosts', 'read one file'],
    ['sudo cat /etc/shadow', 'read a file only root may open'],
  ],
  '"Permission denied" means the file exists but you may not read it. Check who may with ls -l.',
);
l(
  'cmd:cp',
  'It reads the first file and writes the same contents to the second place. With several files, or a *, the last word must be a folder.',
  [['cp notes.txt notes.bak', 'keep a copy before you edit']],
  'If the target already exists it is replaced without a question.',
);
l(
  'cmd:rm',
  'It removes the name of the file from its folder, and the system may then reuse the space. There is no recycle bin, so a restore is only possible from a backup.',
  [
    ['rm old.txt', 'delete one file'],
    ['ls /srv/share/*.locked', 'check what a * matches before you use it with rm'],
  ],
  'A * in the wrong place deletes far more than you meant. Run ls with the same pattern first.',
);
l(
  'cmd:grep',
  'It reads the text one line at a time and prints a line only if your pattern occurs in it. That works on a file, or on the output of another command after a | sign.',
  [
    ['grep "Failed password" /var/log/auth.log', 'only the failed logins'],
    ['grep -c 403 access.log', 'count matching lines'],
    ['ps aux | grep ssh', 'search the output of another command'],
  ],
  'Put quotes around a pattern that contains spaces, or grep takes the second word for a file name.',
);
l(
  'cmd:awk',
  'It splits every line into columns at the spaces and numbers them $1, $2 and so on. The instruction between { } then runs once for each line. A test in front of it, such as $3 == 0, limits it to matching lines.',
  [
    ["awk '{print $1}' access.log", 'the first column: visitor addresses'],
    ["awk -F: '{print $1,$7}' /etc/passwd", 'split on : and print two columns'],
  ],
  'Use single quotes around the instruction. Inside double quotes the shell would replace $1 itself.',
);
l(
  'cmd:sed',
  'It runs an edit on every line. The usual one is s/old/new/, which means "substitute". Normally it only prints the result, and with -i it writes the result back to the file.',
  [
    ["sed 's/yes/no/' settings.conf", 'preview: the file does not change'],
    ["sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config", 'really change a setting'],
    ["sed -i '/oldname/d' hosts.txt", 'delete lines that contain a word'],
  ],
  'If the old text is not there exactly as written, sed changes nothing and says nothing. Check the file afterwards with grep.',
);
l(
  'cmd:sort',
  'It collects all lines first and then prints them in order. Without -n it compares letter by letter, so 10 comes before 9.',
  [
    ['sort names.txt', 'alphabetical'],
    ['sort access.log | uniq -c | sort -rn', 'the classic: count repeats, most frequent first'],
  ],
);
l(
  'cmd:uniq',
  'It compares each line with the one just before it and keeps only the first of a run. Repeats that are far apart stay, which is why sort comes first.',
  [
    ['sort ips.txt | uniq', 'each line once'],
    ['sort ips.txt | uniq -c', 'and how often it appeared'],
  ],
  'Forgetting sort gives wrong counts without any error.',
);
l(
  'cmd:wc',
  'It counts as it reads. The three numbers it prints are lines, words and bytes. With -l you get just the lines.',
  [
    ['wc -l access.log', 'how many requests were logged'],
    ['grep 404 access.log | wc -l', 'how many lines matched'],
  ],
);
l(
  'cmd:xxd',
  'Every byte is a number from 0 to 255, which fits in two hexadecimal digits. xxd prints those digits, and with -r it goes the other way: digits in, bytes out. So hex that hides text can be turned back into it.',
  [
    ['xxd notes.txt', 'see the bytes of a file'],
    ['echo 68656c6c6f | xxd -r -p', 'hex back to text: hello'],
  ],
);
l(
  'cmd:tee',
  'It works like a T-piece in a water pipe: what comes in goes to the screen and into a file as well. It is needed with sudo because in "sudo echo x > file" your own shell opens the file, without root rights. In "| sudo tee file", tee opens it as root.',
  [
    ['echo "nameserver 10.50.0.53" | sudo tee /etc/resolv.conf', 'replace a file that belongs to root'],
    ['echo "a new line" | sudo tee -a file.conf', 'add to the end instead'],
  ],
  'Without -a the old contents are gone.',
);
l(
  'cmd:echo',
  'It prints its own words. The interesting part is usually the > after it, which sends those words into a file instead of to the screen.',
  [
    ['echo "admin:HASH" > h.txt', 'make a one-line file'],
    ['echo "more" >> h.txt', 'add a line to it'],
  ],
  'One > replaces the file. Two add to it.',
);
l(
  'cmd:id',
  'Linux knows you by numbers, not by name. id shows your user number (uid) and the groups (gid) you are in. Those numbers decide which files and commands you may use.',
  [['id', 'who am I, and what am I a member of?']],
  'uid=0 means root, even if the name next to it is something else.',
);
l(
  'cmd:sudo',
  'The system looks in a rules file, sudoers, for a line that allows you to run this command. If there is one, it asks for your own password (unless the rule says NOPASSWD), runs that single command as root and writes it in the log.',
  [
    ['sudo -l', 'what am I allowed to run?'],
    ['sudo cat /etc/shadow', 'one command as root'],
  ],
  'Think before you add it. A typing mistake as root can break the whole system.',
);
l(
  'cmd:userdel',
  'It removes the account from /etc/passwd and /etc/shadow. With -r it deletes the home folder too. Programs that the user started keep running until you stop them.',
  [['sudo userdel -r support', 'remove an account and its files']],
  'In a real incident, copy the home folder first. It is evidence.',
);
l(
  'cmd:top',
  'It asks the system how much processor time and memory each program uses, and sorts the list so the busiest is on top. The columns that matter are PID (its number), USER (who runs it), %CPU and COMMAND.',
  [['top', 'what is making this machine slow?']],
  'High use is not bad by itself. Ask whether the program belongs there, who runs it and which folder it runs from.',
);
l(
  'cmd:ps',
  'The system gives every running program a number, the PID. ps takes a snapshot of that list at this moment. The USER column says who started a program, and COMMAND says exactly how it was started.',
  [
    ['ps aux', 'everything that is running'],
    ['ps aux | grep python', 'only lines with that word'],
  ],
  'Attackers give their programs harmless names. Look at who runs it and from which folder, not only at the name.',
);
l(
  'cmd:usermod',
  'It changes one line in the files where the system keeps its accounts. With -L it puts a ! in front of the stored password hash, so no password can match any more. The account and its files stay as they are.',
  [
    ['sudo usermod -L deploy', 'lock the password of deploy'],
    ['sudo usermod -U deploy', 'unlock it again'],
  ],
  'Locking the password does not stop a login with an SSH key, and it does not end a session that is already open.',
);
l(
  'cmd:scp',
  'It logs in over SSH, just like the ssh command, and sends the file through that encrypted connection. You name the source first and the destination second. A path on the other machine is written as user@machine:/path.',
  [
    ['scp notes.txt ops@web01:/tmp/', 'send a file to web01'],
    ['scp ops@web01:/etc/hosts .', 'fetch a file into the current folder'],
  ],
  'Without the : after the machine name, scp takes it for the name of a local file.',
);
l(
  'cmd:kill',
  'It sends the program a signal that means "please stop". A well-behaved program tidies up and ends. You may stop your own programs, and with sudo anyone\'s.',
  [
    ['ps aux', 'find the PID first'],
    ['sudo kill 4312', 'then stop that number'],
  ],
  'If the program comes back with a new number, something restarts it. Look for a scheduled job or a service.',
);
l(
  'cmd:pkill',
  'It searches the running programs for a name and sends all that match the same stop signal as kill. With -f it searches the full command line, which helps when a program runs from an odd path.',
  [
    ['sudo pkill nc', 'stop programs by name'],
    ['sudo pkill -u mallory', 'stop everything a user runs'],
  ],
  'It stops every match. Check with ps aux | grep NAME what you are about to hit.',
);
l(
  'cmd:ss',
  'The system keeps a list of all its network connections, and ss prints it. A line with LISTEN is a program waiting for visitors at a port. A line with ESTAB is a conversation going on now, with the other side in the Peer column.',
  [
    ['ss -tulpn', 'which programs are waiting, and at which port?'],
    ['sudo ss -tnp', 'who is connected right now, and through which program?'],
  ],
  'Without sudo you do not see the names of programs that belong to other users.',
);
l(
  'cmd:systemctl',
  'A program called systemd starts and watches all services. systemctl gives it orders. "start" acts now, while "enable" means "also after a reboot". They are separate, so a service can be running today and missing tomorrow.',
  [
    ['systemctl', 'list the services'],
    ['systemctl status ssh', 'is it running?'],
    ['sudo systemctl restart ssh', 'read changed settings'],
  ],
  'Editing a settings file changes nothing until the service restarts.',
);
l(
  'cmd:ip',
  'It has a part for each layer. "ip link" is the network card, on or off. "ip addr" is the addresses on it. "ip route" is where packets go. "ip neigh" is which MAC address belongs to which nearby IP. Adding set, add, del or replace changes things instead of showing them.',
  [
    ['ip addr', 'my addresses: look for the inet line'],
    ['ip route', 'the way out: look for "default via"'],
    ['ip neigh', 'the machines I talked to nearby'],
    ['ip route get 10.10.10.20', 'which way would a packet go?'],
  ],
  'Changes made with ip are gone after a reboot. Permanent settings live in config files.',
);
l(
  'cmd:ping',
  'It sends a small ICMP message, "echo request", and the other machine sends back "echo reply". The time shown is the trip there and back. If ping works, both directions of the network path work.',
  [
    ['ping -c 3 web01', 'three questions, then stop'],
    ['ping -c 1 10.10.10.20', 'use an address to rule out name problems'],
  ],
  'No reply does not prove a machine is off. Many firewalls drop ping while web pages still work.',
);
l(
  'cmd:arp',
  'It prints the same neighbour list as ip neigh, in an older layout: each IP address nearby, with the MAC address that answered for it.',
  [['arp -a', 'the whole list']],
);
l(
  'cmd:ipcalc',
  'It writes the address as 32 bits and splits it at the prefix. The first part is the network. From there it works out the first address, the last (broadcast) address and how many machines fit in between.',
  [
    ['ipcalc 192.168.40.0/26', 'a quarter of a /24'],
    ['ipcalc 10.10.10.77/27', 'which subnet is this machine in?'],
  ],
  'Read the Network line, not the address you typed. An address in the middle belongs to the network that starts below it.',
);
l(
  'cmd:traceroute',
  'Every packet carries a counter, the TTL, and each router lowers it by one. At zero the router drops the packet and reports back. traceroute sends packets with TTL 1, then 2, then 3, so each router on the way reveals itself in turn.',
  [['traceroute www', 'one line for each router, then the target']],
  'A line with * * * only means that router does not answer. The way may still continue. !N means the router knows no route any further.',
);
l(
  'cmd:getent',
  'Programs do not ask DNS first. They follow a system setting that normally says: look in /etc/hosts, then ask DNS. getent hosts takes exactly that road, while dig skips the file and asks DNS directly.',
  [
    ['getent hosts shop.tayri.lab', 'what a browser on this machine would get'],
    ['dig +short shop.tayri.lab', 'what DNS says'],
  ],
  'If the two answers differ, look for an old line in /etc/hosts.',
);
l(
  'cmd:dig',
  'It sends one question to a DNS server and prints the reply as it came. A question has a name and a record type; if you leave the type out, it asks for A, the address. With @ you choose which server to ask.',
  [
    ['dig shop.tayri.lab', 'name to address'],
    ['dig tayri.lab MX', 'which servers take the mail'],
    ['dig -x 10.10.10.20', 'address back to name'],
    ['dig +short shop.tayri.lab', 'only the answer'],
  ],
  'Read the ANSWER section. The rest is about the question itself.',
);
l(
  'cmd:curl',
  'It does what a browser does, minus the drawing: it opens a connection, sends a request and prints the reply. That makes it good for testing, because you control every part of the request and see the raw answer.',
  [
    ['curl http://shop.tayri.lab/', 'fetch a page'],
    ['curl -i http://shop.tayri.lab/', 'with the headers and the status code'],
    ['curl -d "user=nora&pass=x" http://shop.tayri.lab/login', 'send a form'],
  ],
  'Put quotes around an address that contains & or ?. The shell gives those characters a meaning of its own.',
);
l(
  'cmd:ssh',
  'Your machine and the server first agree on a secret key, so the rest is encrypted. Next the server proves who it is. Then you prove who you are, with a password or a private key. After that you have a shell on the other machine, and your prompt shows its name.',
  [
    ['ssh deploy@web01', 'log in as deploy on web01'],
    ['ssh -i backup_key backup@files01', 'log in with a key file'],
    ['exit', 'come back'],
  ],
  'Always look at the prompt before you type. Many mistakes are made on the wrong machine.',
);
l(
  'cmd:nc',
  'It opens a bare connection and passes text through it, with no rules of its own. As a client it connects to a port and shows what comes back. With -l it turns round and waits for somebody to connect to you.',
  [
    ['nc -zv web01 22', 'is this door open?'],
    ['nc web01 22', 'connect and read the banner'],
    ['nc -lvnp 4444', 'wait for a connection'],
  ],
  '"Refused" and no answer are different. Refused means the machine is there but the port is closed. Silence points to a firewall.',
);
l(
  'cmd:tcpdump',
  'It asks the network card for a copy of every packet and prints one line for each: time, sender > receiver, and flags. The number after the last dot of an address is the port. A filter at the end keeps only the packets you want.',
  [
    ['sudo tcpdump -n -c 10 host 10.10.10.20', 'ten packets to or from one machine'],
    ['sudo tcpdump -n -A -c 5 port 80', 'web traffic, with the text inside'],
    ['tcpdump -n -r capture.pcap', 'read a saved capture'],
  ],
  'Start it before you cause the traffic. It cannot show packets that have already gone by.',
);
l(
  'cmd:tshark',
  'It understands hundreds of protocols, so it can take a packet apart into named fields, such as ip.src or http.request.uri. -Y keeps the packets you want, and -T fields with -e prints only the columns you name. Wireshark is the same tool with windows.',
  [
    ['tshark -r office.pcap -q -z conv,ip', 'who talked to whom'],
    ["tshark -r office.pcap -Y 'http.request'", 'only the web requests'],
    ["tshark -r office.pcap -Y 'dns' -T fields -e ip.src -e dns.qry.name", 'who asked for which name'],
  ],
  'Its filters look different from those of tcpdump. tcpdump says "host 10.0.0.5", tshark says ip.addr == 10.0.0.5.',
);
l(
  'cmd:nmap',
  'For a normal scan it tries to connect to many ports and sorts them by the reply: "yes" is open, "no" is closed, silence is filtered. With -sV it then talks to each open port to learn which program is there. With -sn it skips ports and only checks which machines answer.',
  [
    ['nmap -sn 10.10.10.0/24', 'which machines are there?'],
    ['nmap web01', 'which common ports are open?'],
    ['nmap -sV web01', 'which software runs there?'],
    ['nmap -p- web01', 'every port, also the unusual ones'],
  ],
  'By default it tries only the 1000 most common ports. A service on a strange port stays hidden until you add -p-. And scan only what you have permission to scan.',
);
l(
  'cmd:gobuster',
  'It reads a wordlist and asks the web server for each word as if it were a page: /admin, /backup, /test. The status code gives the answer. 404 means nothing is there, while 200, 301 or 403 means something is.',
  [['gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt', 'look for hidden pages']],
  'It only finds what is in the list. A 403 is a find as well: the page exists, but you may not see it.',
);
l(
  'cmd:hydra',
  'It opens many logins side by side and tries one password from the list in each. The server checks every guess like a normal login, so the speed depends on the server, and every failure is logged there.',
  [['hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01', 'one user name, many passwords']],
  'It is slow and loud compared with cracking a hash. Rate limits, bans or key-only login stop it completely.',
);
l(
  'cmd:john',
  'A hash cannot be turned back, but anyone can hash a guess. john takes each word from the list, hashes it in the same way and compares. When the two hashes match, that word is the password.',
  [
    ['john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt', 'try a list on MD5 hashes'],
    ['john --show h.txt', 'see what is already cracked'],
  ],
  'If nothing is found, the password is not in the list, or you chose the wrong format.',
);
l('cmd:submit', 'It compares what you typed with the flags hidden in this mission. A correct one completes the step.', [
  ['submit FLAG{...}', 'paste the whole flag, braces included'],
]);
l(
  'cmd:answer',
  'Some mission steps ask a question. This command hands in your answer from the terminal, exactly like the answer box in the lesson panel.',
  [['answer 10.10.10.20', 'answer the open question']],
);
l(
  'cmd:labcheck',
  'It looks at the real state of the machines in the mission: settings, firewall rules, running programs. For each requirement it says whether it is met. When all are, it gives you the flag.',
  [['labcheck', 'what is still open?']],
  'It checks the result, not the road. There is often more than one right way to fix something.',
);
l(
  'cmd:python3',
  'With -m http.server it turns the current folder into a small website, and prints one line for every request that arrives. An attacker uses it to hand out files, or to read what a stolen page sends home: it is all in the address of the request.',
  [['python3 -m http.server 8000', 'listen for web requests on port 8000']],
  'It keeps running and holds the terminal. Work on in a second one, and stop it with Ctrl+C.',
);
l(
  'cmd:passwd',
  'It asks for the new password twice and stores only its hash, in /etc/shadow. Everybody may change their own. Root may change any, without knowing the old one.',
  [
    ['passwd', 'change your own password'],
    ['sudo passwd deploy', 'give another account a new one'],
    ['sudo passwd -l deploy', 'lock an account, so that no password fits'],
  ],
  'Nothing appears while you type. That is on purpose.',
);
l(
  'cmd:useradd',
  'It adds a line to /etc/passwd and makes a home folder. The new account has no password yet, so nobody can log in to it before passwd sets one.',
  [['sudo useradd nora', 'create an account']],
  'Defenders read /etc/passwd as well. An account nobody can explain is one of the first things they look for.',
);
l(
  'cmd:defend',
  'It ends the sessions you opened as the attacker and opens a shell on the defense console. What you changed on the other machines stays as it is. Then your attack is played once from a foreign address, so that it stands in the logs for you to find.',
  [['defend', 'change sides once you have the prize']],
  'The command exit takes you back to the machine of the attacker, in case you want to try something by hand.',
);
l(
  'cmd:replay',
  'While you attacked, your commands and the passwords you typed were written down. replay types them again, each time from a new address. It keeps what you had already stolen, and if a trick now shows a new password or session, it uses the new one.',
  [['replay', 'does my attack still work?']],
  'If it is stopped at the first command, that does not mean everything is repaired. labcheck also looks at the weaknesses behind it.',
);
l(
  'cmd:head',
  'It prints the beginning of a file and stops, which is enough to see what a long file is about. In an email the beginning is the headers.',
  [
    ['head access.log', 'the first ten lines'],
    ['head -20 inbox/1.eml', 'the first twenty'],
  ],
  'For the newest lines of a log you want the other end. That is tail.',
);
l(
  'cmd:whois',
  'Every domain and every block of addresses is registered to somebody, and the registers can be asked by anyone. For an address you learn which company runs it and where to send a complaint.',
  [
    ['whois tayri.lab', 'who registered this name?'],
    ['whois 203.0.113.40', 'who runs this address?'],
  ],
  'It names the provider, not the person. The provider knows its customer, and only tells the police.',
);
l(
  'cmd:tail',
  'Programs write new lines at the end of a log, so the end shows what has just happened. tail prints the last ten lines, or as many as you ask for.',
  [
    ['tail -5 /var/log/syslog', 'the five newest lines'],
    ['tail -f /var/log/syslog', 'keep watching. Ctrl+C stops'],
  ],
  'For the top of a file there is head.',
);
l(
  'cmd:nmcli',
  'It asks the card which networks it hears and prints one line for each access point. SIGNAL goes from 0 to 100, and SECURITY says how the network is protected. Two dashes there mean that it is open, and two dashes as a name mean that it is hidden.',
  [
    ['nmcli dev wifi list', 'what is in the air?'],
    ['nmcli dev wifi connect Tayri-Setup', 'join an open network'],
    ['nmcli dev wifi connect Tayri-Studio password PASSWORD', 'join a protected one'],
  ],
  'It finds no card while monitor mode is on.',
);
l(
  'cmd:airmon-ng',
  'It gives the card a new job and a new name. wlan0 connects to networks, wlan0mon only listens and sends raw messages. One card cannot do both at once.',
  [
    ['sudo airmon-ng start wlan0', 'begin to listen'],
    ['sudo airmon-ng stop wlan0mon', 'back to normal'],
  ],
  'Most trouble afterwards has one reason: the card is still listening. Stop it before you join a network.',
);
l(
  'cmd:airodump-ng',
  'It jumps from channel to channel and notes what it hears. The upper table lists access points: PWR is the signal, CH the channel, ENC the encryption. The lower table lists devices, where they are connected, and which names they have called out.',
  [
    ['sudo airodump-ng wlan0mon', 'look around'],
    ['sudo airodump-ng -c 6 --bssid a4:2b:b0:12:34:56 -w office wlan0mon', 'stay with one network and record it'],
  ],
  'To record a handshake it has to run at the moment when a device connects. Start it first.',
);
l(
  'cmd:aireplay-ng',
  'A disconnect message carries only an address, and anybody can write any address in it. The tool writes the one of the access point, and the devices believe it. Seconds later they connect again.',
  [
    ['sudo aireplay-ng --deauth 5 -a a4:2b:b0:12:34:56 wlan0mon', 'push everybody off for a moment'],
    ['sudo aireplay-ng --deauth 5 -a a4:2b:b0:12:34:56 -c 02:5a:11:ab:cd:ef wlan0mon', 'only one device'],
  ],
  'It interrupts people at work. Use it only with permission, and as little as you can.',
);
l(
  'cmd:aircrack-ng',
  'For each word on the list it computes what the handshake would have looked like, and compares that with the recording. If they are the same, the word is the password. The access point takes no part in this and cannot stop it.',
  [['aircrack-ng -w /usr/share/wordlists/common.txt studio-01.cap', 'is the password a common one?']],
  'KEY NOT FOUND does not mean that the password is strong. It was only not on this list.',
);
l(
  'cmd:wash',
  'Access points say in their announcements whether they offer WPS. wash collects those. Lck shows Yes when an access point has stopped taking PINs for now.',
  [['sudo wash -i wlan0mon', 'who offers WPS?']],
  'The list shows every network in range, also those of other people.',
);
l(
  'cmd:reaver',
  'It starts a WPS connection with one PIN after the other. The access point answers after the first four digits whether they were right, so the two halves are guessed one after the other.',
  [['sudo reaver -i wlan0mon -b a4:2b:b0:12:34:56', 'try the PINs of this access point']],
  'It talks to the access point the whole time, so unlike a recording this leaves traces.',
);
l(
  'cmd:hostapd_cli',
  'hostapd is the program that turns a Linux machine into an access point. all_sta prints one line for each connected device: its address, the signal, and how long it has been there.',
  [
    ['sudo hostapd_cli all_sta', 'who is connected?'],
    ['sudo hostapd_cli status', 'which networks does it send out?'],
  ],
  'A device can change its address. One you know proves little, one you do not know is worth a look.',
);
l(
  'cmd:inbox',
  'It reads the files in ~/inbox and shows them as a mail program would. That is exactly the view a phishing message is made for. To see what is hidden behind it, open the same file with cat.',
  [
    ['inbox', 'all messages'],
    ['inbox 3', 'read message 3'],
    ['cat inbox/3.eml', 'the same message with its headers and links'],
  ],
  'A name you know in this list proves nothing. Look at the address.',
);
l(
  'cmd:report',
  'It writes down your decision. You can change it at any time with keep.',
  [['report 3 5', 'messages 3 and 5 are fake']],
  'Reporting everything is a mistake too. Somebody is waiting for the real ones.',
);
l(
  'cmd:ufw',
  'It keeps an ordered list of rules. For each new connection it reads them from top to bottom, and the first rule that fits decides. If none fits, the default applies. "ufw route" rules are for traffic that passes through the machine to somewhere else.',
  [
    ['sudo ufw status numbered', 'read the rules, with their numbers'],
    ['sudo ufw default deny incoming', 'close everything not listed'],
    ['sudo ufw allow from 10.10.14.0/24 to any port 22', 'open one port for one network'],
  ],
  'A new rule goes to the bottom, where an older rule may already have decided. Use "insert 1" to put it on top, or delete the old rule.',
);
l(
  'cmd:fail2ban-client',
  'It talks to the fail2ban service that runs in the background. Each "jail" watches one log. "status sshd" shows how many failed logins that jail counted and which addresses are banned now.',
  [['sudo fail2ban-client status sshd', 'who is banned?']],
);
l(
  'cmd:console',
  'Every server has a screen and keyboard of its own, or a small chip that passes them on. They do not go through SSH or the firewall, so a wrong rule cannot shut them. You are root there at once.',
  [['console web01', 'sit down at web01']],
  'Locked out after a firewall change? Use the console, undo the rule, and go back to SSH.',
);
l(
  'cmd:isolate',
  'It tells the network to stop carrying traffic to and from one machine. The machine stays switched on, so its memory, with traces of the attack, is kept.',
  [
    ['sudo isolate ws07', 'cut a machine off'],
    ['sudo isolate ws07 off', 'let it back'],
  ],
  'Isolate the source of the trouble first, then look at the victims.',
);
l(
  'cmd:base64',
  'It takes three bytes at a time and writes them as four characters chosen from A to Z, a to z, 0 to 9, + and /. A = at the end fills up the last group. Nothing is secret about the table, so anyone can go back.',
  [
    ['echo hello | base64', 'encode'],
    ['base64 -d note.b64', 'decode'],
  ],
  'Text that ends in = or == is often base64. Try decoding it before you think of cracking.',
);
l(
  'cmd:sha256sum',
  'It runs the whole file through SHA-256 and prints 64 hexadecimal digits. Change one letter in the file and the digits are completely different. With -c it does this for a list of files and compares each with the fingerprint in the list.',
  [
    ['sha256sum report.txt', 'fingerprint of one file'],
    ['sha256sum -c SHA256SUMS', 'check many files: OK or FAILED'],
  ],
  'It only helps if the list comes from a trusted place. Someone who can change the file may be able to change a list lying next to it.',
);
l(
  'cmd:openssl',
  'With "enc" it encrypts a file. Your passphrase is turned into a key by PBKDF2, thousands of rounds of hashing that make guessing slow. AES then scrambles the file with that key. Decrypting runs the same steps the other way, so all options must match and -d is added.',
  [
    ['openssl enc -aes-256-cbc -pbkdf2 -a -in secret.txt -out secret.enc', 'lock a file'],
    ['openssl enc -d -aes-256-cbc -pbkdf2 -a -in secret.enc', 'unlock it'],
  ],
  '"bad decrypt" means a wrong passphrase, or options that differ from those used to encrypt.',
);
l(
  'cmd:bash',
  'It shows a prompt, reads a line, finds the program you named, runs it and waits for the next line. It can also read its lines from a file, and that is all a script is. Started as root, it is a root shell.',
  [
    ['bash scan.sh', 'run a script'],
    ['bash -n scan.sh', 'look for mistakes without running it'],
    ['bash -x scan.sh', 'see every command it runs'],
    ['bash -p', 'keep rights borrowed through SUID'],
  ],
);
l(
  'cmd:for',
  'The word after for is a variable. In each round it holds the next item of the list, and the commands between do and done run once with it. The list can be written out, be a range like {1..20}, a pattern like *.log, or the output of another command in $( ).',
  [
    ['for i in 20 30 40; do ping -c 1 10.10.10.$i; done', 'three machines, one line'],
    ['for h in $(cat hosts.txt); do echo "checking $h"; done', 'the list comes from a file'],
  ],
  'Try it with echo in front of the real command first. Then you see what it would do.',
);
l(
  'cmd:while',
  'Before every round it runs the command behind while. If that works, the round starts. If it fails, the loop is over. With read as the test, it goes through a file line by line, because read fails at the end.',
  [
    ['while read -r ip name; do echo "$name has $ip"; done < hosts.txt', 'one round for every line'],
    ['while ping -c 1 web01; do sleep 5; done', 'as long as it answers'],
  ],
  'If the test never fails, the loop never ends. Ctrl+C stops it.',
);
l(
  'cmd:until',
  'It is while the other way round: it repeats as long as the command fails, and ends as soon as it works. Good for waiting.',
  [['until ping -c 1 web01; do sleep 2; done', 'wait until a machine is back']],
  'Put a sleep into it, or it asks hundreds of times a second.',
);
l(
  'cmd:if',
  'It runs a command and looks at the exit code. 0 means yes, and the part after then runs. Any other number means no, and the part after else runs, if there is one. fi, which is if backwards, ends it.',
  [
    ['if grep -q root /etc/passwd; then echo yes; fi', 'any command can be the question'],
    ['if [ $n -ge 5 ]; then echo many; else echo few; fi', 'compare numbers'],
  ],
  'There is a ; or a new line in front of then.',
);
l(
  'cmd:[',
  'It looks like punctuation and is a command: [ reads its arguments up to the ] and answers with an exit code. Numbers are compared with -eq, -ne, -lt, -le, -gt and -ge, texts with = and !=. -f and -d ask whether a file or folder is there. With two brackets, [[ $answer == *word* ]] asks whether a word is somewhere in a text.',
  [
    ['[ $n -ge 5 ]', 'is n at least 5?'],
    ['[ "$name" = admin ]', 'is it this text?'],
    ['[ -f notes.txt ]', 'is there such a file?'],
  ],
  'The spaces inside belong to it. And put quotes around a variable: if it is empty, [ would see nothing at all.',
);
l(
  'cmd:read',
  'It takes one line, cuts it at the spaces and hands the words to the variables you name. IFS says where to cut, so "IFS=, read" splits a line with commas. At the end of a file it fails, and that ends the loop around it.',
  [
    ['while read -r ip name; do echo "$name"; done < hosts.txt', 'two columns'],
    ['read -p "Target: " ip', 'ask the person at the keyboard'],
  ],
  'Put < file behind done. In front of a pipe, as in cat file | while, the loop works on copies, and your counters are back at 0 afterwards.',
);
l(
  'cmd:cut',
  'It takes every line apart at one character, and prints the columns you ask for. -d names the character, -f the number of the column.',
  [
    ["cut -d ' ' -f 2 hosts.txt", 'the second word of every line'],
    ['cut -d : -f 1 /etc/passwd', 'the names of all accounts'],
  ],
  'Two spaces in a row count as an empty column. For text like that, awk is better.',
);
l(
  'cmd:sleep',
  'The script stands still for that many seconds and then goes on. Attackers use it to stay below a limit, defenders to look again every few seconds.',
  [['sleep 2', 'two seconds']],
);
l(
  'cmd:seq',
  'It prints numbers one below the other, which makes a list for a loop.',
  [
    ['seq 20 40', 'from 20 to 40'],
    ['for i in $(seq 1 5); do echo $i; done', 'as the list of a loop'],
  ],
  'With fixed numbers {20..40} does the same. seq also takes variables.',
);
l(
  'cmd:case',
  'It holds one value next to several patterns, from top to bottom. The first that fits wins, its commands run up to the ;; and the rest is skipped. * means any text, and | means or.',
  [],
  'Put *) at the end. It catches everything you did not think of.',
);
l(
  'cmd:function',
  'After name() { ... } the name works like a command of your own. What you write behind it arrives inside as $1, $2 and so on. return says whether it went well.',
  [],
  'It has to stand above the line that uses it.',
);
l(
  'cmd:find',
  'It walks through a folder and everything below it, and tests each file against your conditions. Those that pass are printed, or handed to a program with -exec. That program runs with the rights of find, so "sudo find" can start anything as root.',
  [
    ['find / -name "*.bak" 2>/dev/null', 'forgotten backup files'],
    ['find / -perm -4000 2>/dev/null', 'programs with the SUID bit'],
  ],
  'Searching from / prints many "Permission denied" lines. 2>/dev/null hides them.',
);
l(
  'cmd:chmod',
  'Every file has three sets of rights: owner, group, everybody else. In each set read counts 4, write 2 and run 1, and you add them up. So 640 is 4+2 for the owner, 4 for the group and 0 for others.',
  [
    ['chmod 600 backup_key', 'only the owner can read and write'],
    ['chmod +x scan.sh', 'let a script be run'],
    ['ls -l backup_key', 'check the result'],
  ],
  '777 makes an error go away by letting everybody change the file. It is almost never the right answer.',
);

/* ================= BASICS ================= */
l(
  'terminal',
  'You type a line and press Enter, the shell runs it, and the result appears below. Nearly every command has the same shape: a name, options that start with -, and then what to work on.',
  [
    ['ls -l /etc', 'name, option, target'],
    ['help', 'every command on this machine'],
  ],
);
l(
  'shell',
  'It splits your line at the spaces, expands signs such as * and ~, finds the program and starts it. Every shell belongs to a user, and everything you start from it has the rights of that user.',
  [['whoami', 'whose shell is this?']],
);
l(
  'prompt',
  'In [ learner@tayri ~ ]$ you read the user, then the machine, then the folder. After ssh the machine name changes, and after becoming root the $ turns into #.',
  [['ssh deploy@web01', 'watch the prompt change']],
  'Read it before every dangerous command.',
);
l(
  'path',
  'Folders are nested, and / separates the levels. /var/log/auth.log means: start at the top, go into var, then log, and take the file auth.log. A path without the first / starts in the folder you are in. One dot is this folder and two dots are the one above.',
  [
    ['cd /var/log', 'an absolute path'],
    ['cat ../notes.txt', 'a relative path, starting one folder up'],
  ],
);
l(
  'home-folder',
  'Each person gets a folder under /home, and root has /root. Your settings, keys and command history are kept there, mostly in hidden files. That makes home folders the first place an attacker looks.',
  [
    ['ls -la ~', 'what is in mine?'],
    ['cat ~/.ssh/authorized_keys', 'which keys may log in as me'],
  ],
);
l(
  'hidden-file',
  'The dot is only an agreement: ls and file managers skip such names. Settings files use it so they do not clutter your folder. Attackers use it for the same reason, to stay out of sight.',
  [
    ['ls -la', 'show them'],
    ['cat ~/.secret', 'they open like any other file'],
  ],
);
l(
  'flag',
  'Each flag is planted somewhere you can reach only after solving the step: in a file only root may read, or on a page behind a login. Reading it is the proof.',
  [['submit FLAG{...}', 'hand it in, braces included']],
);
l(
  'ctf',
  'There are two common kinds. In one you solve separate puzzles for points. In the other, teams defend their own machines and attack those of others. TAyriBox free-play is a small version of the first kind.',
);
l(
  'root',
  'File permissions do not apply to root, whose user number is 0. That is needed to install software and change settings. It also means that whoever becomes root controls the machine completely, logs included.',
  [
    ['id', 'uid=0 is root'],
    ['sudo cat /etc/shadow', 'one command as root'],
  ],
  'Do daily work as a normal user and use sudo for single commands. Then a mistake stays small.',
);
l(
  'uid',
  'The system stores the number, not the name, with every file and program. /etc/passwd links the two: its third column is the UID. People usually start at 1000, and lower numbers are for services.',
  [
    ["awk -F: '$3 == 0 {print $1}' /etc/passwd", 'who has number 0? Only root should'],
    ['id deploy', 'the number of one user'],
  ],
);
l(
  'account',
  'Each account is one line in /etc/passwd: name, number, home folder and shell. A shell of /usr/sbin/nologin means nobody can log in with it, which is normal for service accounts. A line ending in /bin/bash can be a real person.',
  [
    ['cat /etc/passwd', 'all accounts'],
    ['last', 'who logged in recently'],
  ],
);
l(
  'service-account',
  'The program runs under this account, so it can open only what the account may open. If the web server is broken into, the attacker is www-data and not root, and needs a second step to go further.',
  [['ps aux', 'the first column shows who runs what']],
);
l(
  'group',
  'A file belongs to one user and one group, and the group has its own set of rights. Put people in a group and give the group access, and you do not have to repeat it for each person. Being in the sudo group usually means being able to become root.',
  [
    ['id', 'my groups'],
    ['groups deploy', 'the groups of someone else'],
  ],
);
l(
  'permissions',
  'ls -l shows ten characters, such as -rw-r-----. The first is the type (d for a folder). Then come three groups of three: owner, group, everybody else. r is read, w is write (change), x is run, and - means "not allowed".',
  [
    ['ls -l shared', 'read the rights'],
    ['chmod 640 file.txt', 'owner reads and writes, group reads, others nothing'],
    ['chmod 600 backup_key', 'private: the owner only'],
  ],
  'Look at the last three characters first. A w there means anybody on the machine can change the file.',
);
l(
  'suid',
  'Normally a program has the rights of the person who starts it. With the SUID bit it has the rights of the file owner. passwd needs this, because it must write to a file only root may change. In ls -l you see an s where the x of the owner would be.',
  [
    ['ls -l /tmp', 'look for an s, as in -rwsr-xr-x'],
    ['find / -perm -4000 2>/dev/null', 'list all SUID programs'],
  ],
  'A copy of bash with this bit and owner root is an instant root shell. Finding one on a server means somebody was there.',
);
l(
  'process',
  'When you start a program, the system loads it into memory, gives it a number and notes who started it. Ask three things about one you do not know: who runs it, from which folder, and which network connections it has.',
  [
    ['ps aux', 'everything that is running'],
    ['top', 'the busiest first'],
    ['sudo ss -tnp', 'which of them talk to the network'],
  ],
  'Real services live in folders like /usr/sbin. A program running from /tmp or a hidden folder deserves suspicion.',
);
l(
  'pid',
  'Numbers are handed out in rising order and used only while the program runs. Start the same program again and it gets a new one.',
  [
    ['ps aux', 'the PID is in the second column'],
    ['sudo kill 4312', 'stop that one'],
  ],
  'Look the number up right before you use it. An old one may belong to something else by now.',
);
l(
  'service',
  'It starts with the machine, runs without a window and listens at a port or waits for work. systemd starts it, restarts it if needed and keeps its log.',
  [
    ['systemctl', 'which services exist, and are they active?'],
    ['ss -tulpn', 'which ones listen on the network?'],
    ['sudo systemctl restart nginx', 'make one read its settings again'],
  ],
);
l(
  'config-file',
  'Most are plain text under /etc, with one setting per line. A # at the start turns a line into a comment that the program ignores. The program reads the file when it starts.',
  [
    ['sudo cat /etc/ssh/sshd_config', 'read one'],
    ['sudo nano /etc/shop/shop.conf', 'change one'],
    ['sudo systemctl restart nginx', 'make the change count'],
  ],
  'Settings files often contain passwords. If others can read the file, they can read the password too.',
);
l(
  'log',
  'Each event becomes one line with the time, the machine, the program and what happened. Login attempts go to /var/log/auth.log, and web servers keep an access log. A single line says little. Patterns, such as thirty failures in one minute, tell the story.',
  [
    ['sudo tail -20 /var/log/auth.log', 'the newest logins'],
    ['grep "Failed password" /var/log/auth.log', 'only the failures'],
  ],
  'An attacker with root can delete logs on that machine. That is why companies send a copy elsewhere.',
);
l(
  'pipe',
  'Both commands run at the same time. What the first would print on the screen goes into the second as its input. Read a long line from left to right, one step at a time.',
  [
    [
      "awk '{print $1}' access.log | sort | uniq -c | sort -rn",
      'take column 1, put equal lines together, count them, biggest first',
    ],
  ],
  'Build it up piece by piece, and look at the output before you add the next |.',
);
l(
  'redirect-output',
  'A program has two outputs: number 1 for results and number 2 for errors. > catches the first. 2> catches the second. /dev/null is a bin that swallows everything sent to it.',
  [
    ['ls -l > list.txt', 'save the result'],
    ['echo "one more" >> list.txt', 'add a line'],
    ['find / -name "*.bak" 2>/dev/null', 'throw the errors away'],
  ],
  'A single > empties the file first, even if the command then fails.',
);
l(
  'regex',
  'Ordinary letters stand for themselves and some signs have a meaning. ^ is the start of a line, $ the end, . any one character, * "any number of the thing before", and [0-9] any digit.',
  [
    ['grep "^root" /etc/passwd', 'lines that start with root'],
    ['grep -o "from [0-9.]*" /var/log/auth.log', '"from" and the address behind it'],
  ],
);
l(
  'script',
  'The first line, such as #!/bin/bash, says which program should read the rest. The file needs the x permission to be started by name. It runs with the rights of whoever starts it.',
  [
    ['cat /opt/backup/backup.sh', 'read before you run'],
    ['bash scan.sh', 'run it'],
  ],
  'If root runs a script, only root should be able to change it.',
);
l(
  'loop',
  'A computer does not get bored, so let it repeat things. "for" goes through a list, "while" goes on as long as something is true. Inside, a variable says which round it is.',
  [
    ['for i in {1..5}; do echo $i; done', 'five rounds'],
    ['while read -r line; do echo "$line"; done < hosts.txt', 'one round for each line'],
  ],
  'Ctrl+C stops a loop that got away from you.',
);
l(
  'shell-variable',
  'name=value puts something in, and $name takes it out. name=$(command) keeps the output of a command, and name=$((name+1)) counts up. Everything is text, also numbers.',
  [
    ['n=0', 'start to count'],
    ['n=$((n+1))', 'one more'],
    ['today=$(date)', 'keep what a command prints'],
  ],
  'No spaces around the = sign. And write "$name" with quotes, or a value with a space falls apart into two.',
);
l(
  'condition',
  'A script asks by running a command: it worked, or it did not. grep -q answers "is this text in there", and [ ] compares numbers, texts and files.',
  [
    ['if grep -q Failed auth.log; then echo found; fi', 'is the word in the file?'],
    ['[ $n -ge 5 ] && echo many', 'the short form'],
  ],
  'Test the no as well. A check that always says yes looks fine until the day you need it.',
);
l(
  'exit-code',
  'Every program leaves a number when it ends. 0 means it worked, everything else is some kind of no. $? shows the last one. if, while, && and || all look at it.',
  [
    ['ping -c 1 web01; echo $?', 'did it answer?'],
    ['grep -q root /etc/passwd && echo there', 'go on only if it worked'],
  ],
  '$? belongs to the last command only. Look at it at once, or keep it in a variable.',
);
l(
  'script-argument',
  'What you write behind the name of a script arrives inside as $1, $2, $3. $# is how many there are and "$@" is all of them. This way one script works for every machine.',
  [['bash check.sh web01', 'inside, $1 is web01']],
  'Check that it is there, for example with [ -z "$1" ].',
);
l(
  'rate-limit',
  'The server counts how often you ask. Above the limit it answers 429, which means too many requests, and does not look at what you sent. For a person the limit is far away. For a script it is the wall.',
  [
    ['curl -s -i http://shop.tayri.lab/login', 'the status is in the first line'],
    ['sleep 2', 'wait, then ask the same thing again'],
  ],
  'A limit for each address alone is weak: an attacker has many addresses. Count for each account too.',
);
l(
  'allowlist',
  'You write down what is known and good, and a script leaves it alone whatever it finds. It is the safety catch of every automatic defense.',
  [['grep -qxF 10.10.14.5 allow.txt && echo "leave it"', 'is this address on the list?']],
  'Without one, somebody can make your script lock out your own people.',
);
l(
  'cron',
  'A service wakes up every minute and checks its lists. Each line in /etc/cron.d has five time fields (minute, hour, day, month, weekday), then the user, then the command. "*/5 * * * * root /opt/backup.sh" means every five minutes, as root.',
  [
    ['cat /etc/cron.d/*', 'the jobs of the system'],
    ['sudo crontab -l', 'the jobs of root'],
    ['ls -l /opt/backup', 'who can change the scripts they run?'],
  ],
  'Two questions matter: who runs the job, and who can change the file it runs?',
);
l(
  'environment-variable',
  'The shell keeps a list of names and values and gives a copy to every program it starts. You read one by putting $ in front of the name.',
  [
    ['env', 'the whole list'],
    ['echo $HOME', 'one value'],
  ],
  'Other programs you start can read them, so they are a poor place for passwords.',
);
l(
  'path-variable',
  'It is a row of folders with : in between. When you type nmap, the shell looks in each folder in turn and starts the first nmap it finds.',
  [
    ['echo $PATH', 'the folders, in order'],
    ['which nmap', 'which one is used'],
  ],
  'If an attacker can put a fake program in an earlier folder, yours is never reached.',
);
l(
  'kernel',
  'Programs cannot touch the disk or the network themselves. They ask the kernel, which checks the rights and does it. A hole in the kernel is serious, because it sits above all permissions.',
  [['uname -a', 'which version is running?']],
);
l(
  'etc-passwd',
  'One line per account, with seven parts split by colons: name, x (the hash has moved to /etc/shadow), user number, group number, description, home folder and shell.',
  [
    ['cat /etc/passwd', 'read it'],
    ["awk -F: '{print $1,$7}' /etc/passwd", 'names and shells only'],
  ],
  'Attackers read it for user names. Real people usually have a folder in /home and a shell such as /bin/bash.',
);
l(
  'etc-shadow',
  'Each line holds the hash of a password, with a mark in front that names the method: $6$ is SHA-512 and $y$ is yescrypt. When you log in, the system hashes what you typed and compares.',
  [
    ['ls -l /etc/shadow', 'who may read it?'],
    ['sudo cat /etc/shadow', 'look inside, as root'],
  ],
  'A copy of this file lets someone guess passwords at home, without a single line in your logs.',
);
l(
  'sudoers',
  'A rule reads: who, where = (as whom) what. "deploy ALL=(ALL) NOPASSWD: /usr/bin/find" lets deploy run find as root without a password. Because find can start other programs, that rule quietly gives away everything.',
  [['sudo -l', 'the rules that apply to you']],
  'Editors, find, less and many others can start a shell. Allowing one of them as root is the same as allowing root.',
);
l(
  'host',
  'To take part in a network a machine needs a network card and an address. Most also have a name, because names are easier to remember.',
  [
    ['nmap -sn 10.10.10.0/24', 'which hosts are up?'],
    ['hostname', 'which one am I on?'],
  ],
);
l(
  'server',
  'It waits at a port. A client connects, sends a request, gets an answer and leaves. One machine can run many servers at once, each at its own port.',
  [['nmap -sV web01', 'which servers run on this machine?']],
);
l(
  'database',
  'Data is kept in tables, like sheets with named columns. An application sends a question in SQL and gets rows back. Users normally never reach the database directly, only through the application.',
  [['nmap -p 3306,5432 10.10.10.40', 'is a database port reachable from here?']],
  'A database that answers the whole network is a common and serious mistake.',
);
l(
  'hexadecimal',
  'After 9 come a to f, so one digit counts to 15 and two digits to 255, exactly one byte. The text "Hi" is 48 69 in hex, because H is number 72 and i is 105.',
  [
    ['echo 4869 | xxd -r -p', 'hex to text'],
    ['xxd notes.txt', 'text to hex'],
  ],
);
l(
  'hosts-file',
  'Each line holds an address and the names that belong to it. The system reads this file before it asks DNS, so an entry here wins. It is handy for tests, and a trap when somebody forgets an old line.',
  [
    ['cat /etc/hosts', 'read it'],
    ['getent hosts intranet.tayri.lab', 'what programs get'],
    ["sudo sed -i '/intranet/d' /etc/hosts", 'remove an old entry'],
  ],
  'Malware sometimes adds lines here to send you to a false site.',
);

/* ================= NETWORKING ================= */
l(
  'network',
  'Machines are joined by cables or Wi-Fi to a switch, and networks are joined to each other by routers. Every message carries the address of the sender and of the receiver, so each device on the way knows what to do with it.',
  [
    ['ip addr', 'which network am I in?'],
    ['nmap -sn 10.10.10.0/24', 'who else is there?'],
  ],
);
l(
  'ip-address',
  'An IPv4 address is 32 bits, written as four numbers from 0 to 255. The first part names the network and the rest names the machine. The prefix behind it, such as /24, says where the split is.',
  [
    ['ip addr', 'mine is on the inet line'],
    ['dig +short shop.tayri.lab', 'the address behind a name'],
    ['ping -c 1 10.10.10.20', 'does this address answer?'],
  ],
  'One machine can have several addresses, one for each network card.',
);
l(
  'ipv6',
  'It has 128 bits instead of 32, written in hexadecimal groups with colons. One row of empty groups may be shortened to ::. Most systems use both kinds side by side.',
  [['ip addr', 'look for inet6']],
  'If you protect only IPv4 with a firewall, the same service may still be open over IPv6.',
);
l(
  'private-ip',
  'These ranges are free for everyone to use at home or at work, so the same address exists in millions of networks. Internet routers drop them. To get out, NAT swaps the private address for a public one.',
  [['ip addr', 'yours very likely starts with 10. or 192.168.']],
);
l(
  'public-ip',
  'Each one is unique in the world and handed out by an internet provider. Anything that listens on one gets scanned by strangers within minutes.',
  [['whois tayri.lab', 'ask a public register who owns a name']],
);
l(
  'subnet',
  'Your machine compares the first bits of the target with its own. If they are the same, the target is nearby and it delivers directly. If not, it hands the packet to the gateway. Each subnet has two reserved addresses: the first is the network itself and the last is broadcast.',
  [
    ['ipcalc 192.168.40.0/26', 'first, last and number of machines'],
    ['ip route get 10.20.6.171', '"via" means: not in my subnet'],
  ],
  'With a wrong prefix a machine misjudges who is nearby. Some machines are then reachable and others mysteriously are not.',
);
l(
  'cidr',
  'An address has 32 bits. /24 means the first 24 are fixed, which leaves 8 for machines: 2 to the power 8 is 256 addresses. Each step up halves it: /25 is 128, /26 is 64, /27 is 32. Subtract two for the network and broadcast addresses.',
  [
    ['ipcalc 192.168.40.0/26', '62 usable addresses'],
    ['nmap -sn 10.10.10.0/24', 'check a whole range'],
  ],
  'A bigger number after the slash is a smaller network.',
);
l(
  'netmask',
  'Write the mask in bits and it is a row of ones followed by zeros. The ones cover the network part. 255.255.255.0 has 24 ones, so it equals /24. 255.255.255.192 equals /26.',
  [['ipcalc 192.168.40.0/26', 'shows the mask next to the prefix']],
);
l(
  'broadcast',
  'It is the last address of the subnet, where all machine bits are 1. In 192.168.40.64/26 the next subnet starts at .128, so the broadcast address is .127. DHCP and other services use broadcasts to find each other.',
  [['ipcalc 192.168.40.85/26', 'read the Broadcast line']],
  'Routers do not pass broadcasts on, so they stay inside one network.',
);
l(
  'port',
  'A packet carries an address and a port number. The address brings it to the machine, and the port tells the system which program should get it. A program "listens" at a port to receive visitors. Numbers below 1024 are kept for well-known services.',
  [
    ['ss -tulpn', 'which ports are open on my machine?'],
    ['nc -zv web01 80', 'is that one open over there?'],
    ['nmap web01', 'all the common ones'],
  ],
  'Moving a service to an odd number does not hide it. One full scan finds it.',
);
l(
  'open-port',
  'Knocking means sending a SYN. An open port says SYN-ACK. A closed port says RST, "nobody here", which at least proves the machine is alive. If nothing comes back at all, something swallowed your packet, usually a firewall. That is called filtered.',
  [
    ['nmap web01', 'read the STATE column'],
    ['nc -zv web01 81', '"refused" means closed'],
  ],
  'A service bound to 127.0.0.1 looks closed from outside, although it is running.',
);
l(
  'tcp-flags',
  'Flags are single bits in every TCP packet that say what it is for. tcpdump shows them as letters: [S] SYN, may I connect? [S.] SYN-ACK, yes. [.] ACK, received. [P.] here is data. [F.] FIN, I am done. [R.] RST, go away.',
  [
    ['sudo tcpdump -n -c 3 host 10.10.10.20', 'watch the flags pass'],
    ["tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn'", 'only the packets that start a connection'],
  ],
  'The dot means ACK. [S] and [S.] look alike but are question and answer.',
);
l(
  'protocol',
  'It fixes who speaks first, what each message looks like and what to do when something goes wrong. Protocols are stacked: HTTP rides on TCP, TCP rides on IP, and IP rides on Ethernet or Wi-Fi.',
);
l(
  'packet',
  'In front of the data sits a header with the sender, the receiver, the port numbers and a counter. Each router reads the receiver address and passes the packet on. The far end puts the pieces back in order.',
  [
    ['sudo tcpdump -n -c 10 host 10.10.10.20', 'one line per packet'],
    ['sudo tcpdump -n -A -c 5 port 80', 'and what is inside'],
  ],
);
l(
  'pcap',
  'A program like tcpdump writes every packet it sees into a file, with the exact time. You can open the file later, on another machine, as often as you like. That makes it good evidence.',
  [
    ['tcpdump -n -r cafe.pcap | head -20', 'the first packets'],
    ['tshark -r office.pcap -q -z conv,ip', 'an overview: who talked to whom'],
  ],
  'A capture can contain passwords and private messages. Treat it as carefully as the data itself.',
);
l(
  'frame',
  'The frame carries the MAC address of the next device on the link, not of the final target. The IP packet inside keeps the real source and destination all the way.',
);
l(
  'tcp',
  'After the handshake every piece of data has a number. The receiver confirms what arrived, and the sender repeats what is missing. That costs a little time and makes the connection reliable.',
  [
    ['ss -tnp', 'my open TCP connections'],
    ['nc -zv web01 80', 'open one'],
  ],
);
l(
  'udp',
  'A packet is simply sent, with no handshake and no confirmation. If it is lost, the program has to notice by itself. Because nothing proves the sender address, it is also easy to fake.',
  [['dig shop.tayri.lab', 'a DNS question normally travels over UDP']],
);
l(
  'tcp-ip',
  'It works in four layers: the link (cable or Wi-Fi), the internet layer (IP), the transport layer (TCP or UDP) and the application (HTTP, SSH, DNS). Each wraps the one above it, like an envelope in an envelope.',
);
l(
  'handshake',
  'Both sides pick a starting number for counting their data and confirm that of the other side. That takes three packets. After it, both know that the line works in both directions.',
  [
    ['sudo tcpdump -n -c 3 host 10.10.10.20', 'watch in one terminal: [S], [S.], [.]'],
    ['nc -zv 10.10.10.20 80', 'connect in the other'],
  ],
  'Many SYNs that are never followed by an ACK are a sign of a scan or a flood.',
);
l(
  'icmp',
  'It has no ports. Its messages have types: echo request and echo reply for ping, "destination unreachable", and "time exceeded", which traceroute relies on.',
  [['ping -c 3 web01', 'echo request and reply']],
  'Blocking all of it breaks useful error messages, so firewalls usually block only some types.',
);
l(
  'ttl',
  'The sender sets it, often to 64. Each router subtracts one, and the router that reaches zero drops the packet and reports it. traceroute uses exactly that to make each router reveal itself.',
  [
    ['ping -c 1 web01', 'the ttl is shown in the reply'],
    ['traceroute www', 'TTL 1, 2, 3 and so on'],
  ],
);
l(
  'hop',
  'At each hop a router looks only at its own table and picks the next one. No device knows the whole way. If one of them has no matching line, the journey ends there.',
  [['traceroute www', 'one line per hop']],
);
l(
  'osi',
  'From the bottom: 1 physical (cables), 2 data link (MAC, switches), 3 network (IP, routers), 4 transport (TCP, ports), 5 session, 6 presentation and 7 application (HTTP, DNS). To find a fault, test from the bottom up.',
  [
    ['ip link', 'layers 1 and 2: is the card up?'],
    ['ping -c 1 10.10.10.20', 'layer 3: does the address answer?'],
    ['nc -zv web01 80', 'layer 4: is the port open?'],
    ['curl http://shop.tayri.lab/', 'layer 7: does the page load?'],
  ],
);
l(
  'mac-address',
  'It is 48 bits, written as six pairs of hexadecimal digits, and the first three pairs name the maker of the card. Switches use it to deliver inside one network. It never travels past a router.',
  [
    ['ip link', 'mine is after link/ether'],
    ['ip neigh', 'those of machines nearby'],
  ],
  'If two IP addresses share one MAC address, find out why. It can be harmless, or it can be ARP spoofing.',
);
l(
  'arp',
  'To send something to a nearby address, your machine calls out to the whole network: "who has 10.20.5.1?" The owner answers with its MAC address. Your machine remembers that for a while, so it does not have to ask for each packet.',
  [
    ['ip neigh', 'what has been remembered'],
    ['sudo tcpdump -n -c 2 arp', 'watch the questions and answers'],
  ],
  'Any machine can answer, and nobody checks. That weakness has a name: ARP spoofing.',
);
l(
  'arp-spoofing',
  'The attacker keeps sending "10.40.0.1 is at MY address", although nobody asked. Your machine updates its list and from then on sends traffic for the gateway to the attacker, who passes it on so that nothing seems wrong.',
  [
    ['ip neigh', 'does one MAC address appear twice?'],
    ['sudo tcpdump -n -c 2 arp', 'who keeps announcing the gateway?'],
    ['traceroute portal.tayri.lab', 'is there an extra first hop?'],
  ],
  'Protection: a permanent entry for the gateway, switches that check ARP answers, and encryption, so that reading along gives nothing.',
);
l(
  'dhcp',
  'It takes four messages: the new device shouts "discover", the server makes an "offer", the device sends a "request" and the server "acknowledges" it. The address is lent for a limited time, called a lease.',
  [
    ['ip addr', 'the address you were given'],
    ['ip route', 'the gateway you were given'],
  ],
  'A false DHCP server can hand out itself as gateway and read all traffic.',
);
l(
  'dns',
  'Your machine asks a resolver. If that does not know the answer, it asks from the top down: the root servers, then those of the ending (.lab), then those of tayri.lab. The answer is remembered for as long as its TTL allows.',
  [
    ['dig shop.tayri.lab', 'ask DNS'],
    ['cat /etc/resolv.conf', 'which server do I ask?'],
    ['ping -c 1 10.10.10.20', 'if this works but the name does not, DNS is the problem'],
  ],
  'Almost every network lets DNS out, which is why attackers like to hide in it.',
);
l(
  'dns-record',
  'A question names a record type and gets only records of that type back. Mail servers in MX records have a number in front, and the lowest is tried first. A CNAME sends you on to another name, which is then looked up in turn.',
  [
    ['dig shop.tayri.lab', 'type A: the address'],
    ['dig tayri.lab MX', 'mail servers'],
    ['dig tayri.lab NS', 'the servers in charge of the domain'],
  ],
  'Old records are easily forgotten and can point an attacker to machines nobody looks after.',
);
l(
  'reverse-dns',
  'Addresses have their own corner of DNS, with records of type PTR. The owner of the address decides what it says, so it is a hint and no proof of who is behind it.',
  [['dig -x 10.10.10.75', 'which name belongs to this address?']],
);
l(
  'resolv-conf',
  'It is a short text file. Each "nameserver" line gives the address of a DNS server to ask. If the address is wrong, names stop working while plain addresses still work.',
  [
    ['cat /etc/resolv.conf', 'read it'],
    ['echo "nameserver 10.50.0.53" | sudo tee /etc/resolv.conf', 'set it'],
  ],
  'On many systems a program writes this file, so a change by hand can disappear.',
);
l(
  'zone-transfer',
  'A second DNS server needs a copy of all records, so it asks the first with a request of type AXFR. The first server should answer only that one machine. If it answers anyone, your whole network plan is public.',
  [
    ['dig tayri.lab NS', 'find the server first'],
    ['dig @ns1.tayri.lab tayri.lab AXFR', 'ask it for everything'],
  ],
  'Protection: allow transfers only to the addresses of your own second server.',
);
l(
  'dns-tunnel',
  'The attacker owns a domain, so every question about it reaches their server. The malware cuts stolen data into pieces and asks for names such as 4c6f67.evil.test. The question itself carries the data out, and nobody has to allow a connection.',
  [["tshark -r office.pcap -Y 'dns' -T fields -e ip.src -e dns.qry.name", 'who asks for which names?']],
  'Signs: many long, random-looking names under one domain, all from the same machine.',
);
l(
  'dns-spoofing',
  'The false answer can come from a fake server, from someone in the middle, or from a resolver that was tricked into remembering a lie. DNSSEC signs the real answers so that false ones can be recognised.',
  [
    ['dig +short shop.tayri.lab', 'what does DNS say?'],
    ['getent hosts shop.tayri.lab', 'what does this machine believe?'],
  ],
);
l(
  'domain',
  'Read it from right to left: the ending (.lab), then the name somebody registered (tayri), then parts the owner adds freely (shop, mail, staging). In paypal.example.com the owner is example.com, not PayPal.',
  [
    ['whois tayri.lab', 'who registered it?'],
    ['dig tayri.lab NS', 'who runs its DNS?'],
  ],
);
l(
  'router',
  'It has a card in each network it joins. For every packet it looks up the target in its routing table and sends the packet out on the right side. A router can also filter, which makes it a natural place for a firewall.',
  [
    ['ip route', 'which router do I use?'],
    ['traceroute www', 'the routers on the way'],
  ],
);
l(
  'switch',
  'It learns by watching: when a frame comes in, it notes which MAC address is behind which socket. Later frames for that address go only to that socket, so other machines do not see them.',
  [],
  'Because of this, sniffing on a switched network shows mostly your own traffic, unless someone uses ARP spoofing.',
);
l(
  'gateway',
  'For each packet your machine checks whether the target is in its own subnet. If not, the packet goes to the gateway, which takes care of the rest. Without a gateway you can reach your neighbours and nothing else.',
  [
    ['ip route', 'the address after "default via"'],
    ['ping -c 2 10.20.5.1', 'does it answer?'],
    ['sudo ip route add default via 10.50.0.1', 'set one'],
  ],
  'The gateway must itself be inside your own subnet. Otherwise you have no way to reach it.',
);
l(
  'routing-table',
  'Each line says: for this network, use that way. When several lines fit, the most precise one wins, so /24 beats /16. The line "default" fits everything and is used last. If no line fits, the packet cannot be sent.',
  [
    ['ip route', 'read the table'],
    ['ip route get 10.3.0.10', 'which line would be used?'],
    ['sudo ip route add 10.3.0.0/24 via 10.12.0.2', 'add a line'],
  ],
  'Answers need a way back as well. A route in one direction only is not enough.',
);
l(
  'network-interface',
  'Each one has its own MAC address and can hold one or more IP addresses. Its state is UP or DOWN. "lo" is not a real card but the machine talking to itself.',
  [
    ['ip link', 'the cards and their state'],
    ['sudo ip link set eth0 up', 'switch one on'],
  ],
  'If the card is down, nothing above it can work. Check it first.',
);
l(
  'loopback',
  'Packets to 127.0.0.1 never leave the machine. Developers and databases use it on purpose, so that only programs on the same machine can connect.',
  [
    ['ss -tulpn', 'which services listen only on 127.0.0.1?'],
    ['curl http://localhost:8080/', 'open a page that only this machine can see'],
  ],
  'localhost always means the machine you are typing on. After ssh, that is the other machine.',
);
l(
  'bind',
  'When a program starts to listen, it tells the system on which address. On 127.0.0.1 only local programs reach it. On 0.0.0.0 everybody who can reach the machine can knock.',
  [
    ['ss -tulpn', 'read the "Local Address:Port" column'],
    ['nmap -p 3306 10.10.10.40', 'compare with the view from outside'],
  ],
  'If only the machine itself needs a service, bind it to 127.0.0.1. That is safer than relying on a firewall alone.',
);
l(
  'socket',
  'Two sockets make one connection, for instance 10.10.14.5:49152 to 10.10.10.20:80. Your side gets a random high port, and the server uses its known one. That is how you can have many tabs open to the same site.',
  [['sudo ss -tnp', 'local socket, peer socket, program']],
);
l(
  'nat',
  'When a packet leaves, the router replaces the private sender address with its own public one and notes the port. When the answer comes back to that port, it looks up the note and passes it on. Port forwarding is a permanent note for connections from outside.',
  [],
  'It hides machines from outside, but it is no firewall: anything that connects out by itself still gets out.',
);
l(
  'lan',
  'Machines in it talk directly through a switch or Wi-Fi, without a router. That is fast, and it means a broken-into laptop can reach its neighbours straight away.',
  [['nmap -sn 10.10.10.0/24', 'who is on my LAN?']],
);
l(
  'wan',
  'Local networks are joined over long distances by lines from telecom companies. Speeds are lower and delays higher than inside a building, and you do not control the part in between, so encrypt what crosses it.',
);
l(
  'vlan',
  'The switch gives each frame a number and passes it only to ports with the same number. To get from one VLAN to another, traffic has to go through a router, and there a firewall can decide.',
  [],
  'A VLAN separates only as well as the rules on the router between them.',
);
l(
  'segmentation',
  'You put machines with the same job in one zone, such as office, servers and guests, each in its own subnet. A router with firewall rules joins the zones. Write down which connections are really needed, allow those, and deny the rest.',
  [
    ['nc -zv db 5432', 'test from the guest side'],
    ['sudo ufw default deny routed', 'on the router: close everything else'],
    ['sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80', 'and open what is needed'],
  ],
  'Traffic inside one zone never passes the router, so its rules do not apply there.',
);
l(
  'dmz',
  'Rules on both sides control it: the internet may reach the web server in the DMZ, and that server may reach only what it needs inside, for instance one database port.',
);
l(
  'vpn',
  'Your packets are encrypted, wrapped inside new packets and sent to the VPN server, which unwraps them and passes them on. To the network inside you seem to be sitting there.',
  [],
  'A VPN hides your traffic from the network you are on. The company that runs the VPN server can still see where it goes.',
);
l(
  'proxy',
  'It ends your connection and opens a new one to the target. That lets it filter, log or store pages. A reverse proxy sits in front of servers instead and spreads the visitors over them.',
);
l(
  'bandwidth',
  'It is counted in bits, not bytes, so 100 Mbit/s moves about 12 megabytes per second. The slowest link on the way sets the limit.',
);
l(
  'latency',
  'Distance, the number of routers and waiting lines all add to it. A line can have a lot of bandwidth and still feel slow because each question takes long to be answered.',
  [['ping -c 3 web01', 'read time= in ms']],
);
l(
  'ssh-protocol',
  'First both sides agree on a secret without ever sending it. Then the server shows its host key, which your machine remembers from last time. Only after that do you log in, and every byte is encrypted.',
  [
    ['ssh deploy@web01', 'log in'],
    ['nmap -p 22 web01', 'is it reachable?'],
    ['sudo cat /etc/ssh/sshd_config', 'how is the server set up?'],
  ],
  'A warning that the host key has changed can mean the server was reinstalled, or that someone is in between. Find out which.',
);
l(
  'ftp',
  'It uses one connection for commands and another for the files. User name and password travel as readable text, so anyone who captures the traffic has them.',
);
l('telnet', 'Each key you press is sent as it is. It is still found on old devices, where it should be switched off.');
l(
  'smb',
  'A client connects to port 445, logs in and opens a "share", a folder on the server. Weak passwords and shares open to everybody make it a favourite target, and ransomware uses it to lock files on servers.',
  [['nmap -p 445 files01', 'is it reachable?']],
  'Never leave port 445 open to the internet.',
);

/* ================= WEB ================= */
l(
  'http',
  'The browser sends a method and a path, such as GET /products, plus some headers. The server answers with a status code, headers and the page. Each request stands alone, so sites use cookies to remember you.',
  [
    ['curl -i http://shop.tayri.lab/', 'the whole answer'],
    ['sudo tcpdump -n -A -c 5 port 80', 'and why anyone on the way can read it'],
  ],
);
l(
  'https',
  'Before the first request, both sides set up TLS: the server shows a certificate and they agree on a key. After that the same HTTP conversation continues, scrambled. The site name is still visible at the start, but the page and the password are not.',
  [
    [
      "tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e tls.handshake.extensions_server_name",
      'the site names that still leak',
    ],
  ],
  'The padlock says nobody is listening in. It does not say the site is honest.',
);
l(
  'url',
  'http://shop.tayri.lab/invoice?id=1041 has four parts: the protocol (http), the machine (shop.tayri.lab), the page (/invoice) and the input (id=1041). A port can follow the machine name, as in :8080.',
  [['curl "http://shop.tayri.lab/products?category=bags"', 'change the last part and see what happens']],
);
l(
  'redirect',
  'The server answers with a status such as 302 and a Location header, and the browser goes there. Logins and short links use this every day. Phishing uses it to hide the last page behind a harmless first one.',
  [
    ['curl -I http://go.linkhop.example/r', 'where would it send me?'],
    ['curl -s -L http://go.linkhop.example/r', 'follow it to the end'],
  ],
  'Go one step at a time when you do not trust the link.',
);
l(
  'user-agent',
  'It is a line of text in the request, and the site can use it to send a small screen another page. Phishing pages use it to show something harmless to the tools of defenders. That is why you ask twice, once as yourself and once as a browser.',
  [['curl -A "Mozilla/5.0" https://shop.example/', 'ask as a browser would']],
  'It proves nothing about who is asking. Never use it to let somebody in.',
);
l(
  'mail-server',
  'Mail for a domain goes to the server in its MX record. That server decides whether to take a message, stamps it with a Received line, and puts it in the mailbox or passes it on. Its log has a line for every message and every login.',
  [
    ['dig tayri.lab MX', 'which server takes the mail?'],
    ['sudo tail -5 /var/log/mail.log', 'what came in last?'],
    ['sudo systemctl reload postfix', 'read the rules again'],
  ],
  'Changing a rule file does nothing until the server has read it again.',
);
l(
  'email-header',
  'A message is one text file: headers, an empty line, then the content. From, Reply-To and Subject are written by the sender and can say anything. Received and Authentication-Results are added by the servers on the way.',
  [
    ['head -20 inbox/1.eml', 'the headers of one message'],
    ['grep "^Reply-To" inbox/1.eml', 'where would my answer go?'],
  ],
  'The name next to the address is free text as well. Mail programs on phones often show only that.',
);
l(
  'received-line',
  'Each server puts its line on top, so the oldest is at the bottom. "from" is what the sender called itself. In the brackets is the address the server really talked to. "by" is the server that wrote the line. Start at the top and go down as long as you know the server after "by".',
  [
    ['grep "^Received" inbox/1.eml', 'the route in short'],
    ['head -20 inbox/1.eml', 'the route in full'],
  ],
  'Below the first line you cannot trust, everything may be invented, however real it looks.',
);
l(
  'parameter',
  'After the ? come pairs of name=value, joined by &. Form data has the same shape but travels in the body of the request. The user controls all of it, including fields the page never shows.',
  [
    ['curl "http://shop.tayri.lab/products?category=camp"', 'in the address'],
    ['curl -d "user=nora&pass=x" http://shop.tayri.lab/login', 'in the body'],
  ],
  'Testers try every parameter with a quote, a ../ and a ; to see whether the server handles it safely.',
);
l(
  'http-status',
  'The first digit tells the kind: 2 is success, 3 is "go somewhere else", 4 is a mistake on your side and 5 is a problem on the server. In a log, many 404s from one address point to a tool guessing pages, and many 401s to password guessing.',
  [
    ['curl -i http://shop.tayri.lab/admin', 'the code is on the first line'],
    ['grep " 403 " access.log', 'who was refused?'],
  ],
  'After a login form, a 302 often means success: you are being sent on to the next page.',
);
l(
  'http-header',
  'Each is one line, "Name: value", sent before the page. Set-Cookie hands you a cookie, Location says where a redirect goes, and Server may give away the software version. Browsers hide them, but tools show them.',
  [['curl -i http://shop.tayri.lab/', 'read the headers of an answer']],
  'Headers sent by a visitor can be faked like any other input.',
);
l(
  'cookie',
  'The server sends "Set-Cookie: session=abc". From then on your browser adds "Cookie: session=abc" to each request, and the server looks up who that is. The cookie stands in for your password until it expires.',
  [
    ['curl -i -d "user=nora&pass=PASSWORD" http://shop.tayri.lab/login', 'copy the value from Set-Cookie'],
    ['curl -b "session=VALUE" http://shop.tayri.lab/invoice?id=1041', 'send it along'],
  ],
  'Mark session cookies HttpOnly, so scripts cannot read them, and Secure, so they travel only over HTTPS.',
);
l(
  'session',
  'After a correct login the server makes a long random number, remembers that it belongs to you and gives it to you as a cookie. Logging out deletes it on the server.',
  [['curl -b "session=VALUE" http://shop.tayri.lab/admin', 'show the number, get in']],
  'If the number can be guessed or stolen, the password no longer matters.',
);
l(
  'html',
  'Text is marked with tags: <h1> starts a heading, <a> a link, and <form> an input form. The browser receives all of it, including comments and hidden fields, and only then decides what to draw.',
  [['curl -s http://10.10.10.20/', 'read the source; comments start with <!--']],
  'Never leave a password or an internal note in the page source.',
);
l(
  'javascript',
  'The browser downloads it with the page and runs it with access to that page: it can read what you type, change what you see and send requests as you. That power is why XSS is dangerous.',
  [],
  'Checks done in JavaScript are only a convenience. An attacker skips the page and talks to the server directly.',
);
l(
  'api',
  'Instead of a page with a layout you get plain data back, often in a format called JSON. Phone apps talk to their servers this way.',
  [],
  'An API needs the same checks as a page. Who is asking, and may they see this?',
);
l(
  'nginx',
  'It listens at ports 80 and 443, reads each request and either sends a file or passes the request to an application behind it. Its settings are under /etc/nginx, and it runs as the user www-data.',
  [
    ['nmap -sV web01', 'see it from outside'],
    ['sudo systemctl restart nginx', 'load new settings'],
  ],
);
l(
  'robots',
  'It is a list of "Disallow: /path" lines for well-behaved search engines. Everyone can open it, so a secret path written there is no longer secret.',
  [['curl http://shop.tayri.lab/robots.txt', 'read it']],
  'Protect private pages with a login, not with this file.',
);
l(
  'sql',
  'A question reads almost like English: SELECT which columns FROM which table WHERE a condition is true. Text values stand between single quotes, and -- starts a comment.',
  [['curl "http://shop.tayri.lab/products?category=bags\'"', 'an error message can show you the query']],
);
l(
  'query',
  'The app fills your input into a prepared question and sends it. The Log Search window works in a similar way: you combine filters such as type:ssh_fail and get back the events that match.',
);
l(
  'sql-injection',
  "The app writes: SELECT ... WHERE name = 'YOUR INPUT'. If you type a single quote, you close the text early, and whatever comes next is read as SQL. With admin' -- - the rest of the line, including the password check, becomes a comment.",
  [
    ['curl -s "http://shop.tayri.lab/products?category=bags\'"', 'one quote: does it cause an SQL error?'],
    ['curl -s -i -d "user=admin\' -- -&pass=x" http://shop.tayri.lab/login', 'log in without the password'],
  ],
  'The fix is parameterized queries. Trying to filter out "bad" characters always misses some.',
);
l(
  'union-select',
  'UNION puts two results under each other. Both must have the same number of columns, so an attacker first finds out how many the page uses. Then they select columns from another table, and the page prints them as if they were products.',
  [
    [
      'curl -s "http://shop.tayri.lab/products?category=x\' UNION SELECT name,password,role FROM users -- -"',
      'names and hashes appear in the product table',
    ],
  ],
  'The category "x" does not exist on purpose, so that only the stolen rows are shown.',
);
l(
  'prepared-statement',
  'The app sends the query with a ? where the value belongs, and the value separately. The database has already understood the query before it sees your input, so a quote in it is just a quote.',
  [
    ['sudo cat /etc/shop/shop.conf', 'unsafe_sql = no switches the shop to this'],
    ['sudo systemctl restart nginx', 'and makes it count'],
  ],
);
l(
  'xss',
  'A page prints something a visitor wrote, such as a review. If it is not escaped and contains <script>, the browser of the next visitor runs it as part of the site. The script then has the same access as that visitor.',
  [['curl http://shop.tayri.lab/reviews', 'where does the site show what others wrote?']],
  'The victim does nothing wrong. Opening a page they trust is enough.',
);
l(
  'escaping',
  '< becomes &lt; and > becomes &gt;. The browser shows the characters but no longer sees a tag. It has to happen at the moment of printing, and in the right way for that place.',
  [["sudo sed -i 's/escape_html = no/escape_html = yes/' /etc/shop/shop.conf", 'switch it on in the shop']],
);
l(
  'idor',
  'The page checks that you are logged in, but not that the thing you ask for is yours. Because the numbers follow each other, you can simply try the next one. The fix is one question on the server: does this belong to the person asking?',
  [['curl -b "session=VALUE" "http://shop.tayri.lab/invoice?id=1042"', 'an invoice that is not yours']],
  'Making numbers harder to guess is not a fix. The check is.',
);
l(
  'lfi',
  'The server glues your file name to a folder: /var/www/shop/manuals/ + stove.txt. Two dots mean "one folder up", so enough ../ brings you to the top, and from there you can name any file the web server may read.',
  [
    ['curl "http://shop.tayri.lab/download?file=stove.txt"', 'the normal use'],
    ['curl "http://shop.tayri.lab/download?file=../../../../etc/passwd"', 'climb out and read another file'],
  ],
  'Too many ../ do no harm, because above / you simply stay at /. The fix is to check that the final path is still inside the folder.',
);
l(
  'command-injection',
  'The page builds a command line such as "ping -c 1 " + your input and gives it to a shell. In a shell, ; ends one command and starts another. Your part then runs with the rights of the web server.',
  [['curl -d "host=127.0.0.1; id" http://shop.tayri.lab/admin/ping', 'which user does it run as?']],
  'The fix is to start the program directly, without a shell, and to accept only input that looks like an address.',
);
l(
  'input-validation',
  'You describe what is allowed, for example "only digits, at most six", and refuse everything else. A list of forbidden things is weaker, because attackers find what you forgot.',
  [],
  'Validate on the server. It works together with parameterized queries and escaping and does not replace them.',
);
l(
  'authentication',
  'There are three kinds of proof: something you know (a password), something you have (a phone or key) and something you are (a fingerprint). Using two different kinds is much stronger than two passwords.',
  [['ssh -i backup_key backup@files01', 'proof by key']],
);
l(
  'authorization',
  'It comes after the login and has to be checked for every single action, on the server. On Linux, file permissions and sudo rules do this job. On a website, the app has to do it itself.',
  [
    ['sudo -l', 'what may I do here?'],
    ['ls -l /etc/shadow', 'who may read this?'],
  ],
);

/* ================= ATTACK ================= */
l(
  'pentest',
  'It follows fixed steps: agree on the scope in writing, look around, find weaknesses, prove a few of them carefully, and write down how to fix them. The report is the real product.',
  [],
  'Without written permission the same actions are a crime.',
);
l(
  'scope',
  'It names address ranges, domains and times, and says what is forbidden, for instance attacks that could stop a service. If you find something interesting outside it, you ask first.',
  [['nmap -sn 10.10.10.0/24', 'stay inside the range you were given']],
);
l(
  'reconnaissance',
  'Passive recon asks others: DNS, public registers, search engines. The target notices nothing. Active recon touches the target, for instance with a scan, and leaves traces. Work from wide to narrow: which machines, which ports, which software.',
  [
    ['dig tayri.lab NS', 'start with public information'],
    ['nmap -sn 10.10.10.0/24', 'then: which machines?'],
    ['nmap -sV web01', 'then: which software?'],
  ],
  'Write everything down. A small detail from the start often opens the door later.',
);
l(
  'enumeration',
  'You take one service at a time and ask it for all it will tell: version, user names, folders, settings. Being thorough here matters more than clever tricks later.',
  [
    ['nmap -sV web01', 'versions'],
    ['gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt', 'pages'],
  ],
);
l(
  'ping-sweep',
  'On a local network nmap asks with ARP. Further away it sends ping and a few other small packets. Every address that answers is listed as up.',
  [['nmap -sn 10.10.10.0/24', 'all 256 addresses in a few seconds']],
  'A machine that ignores ping can be missed.',
);
l(
  'port-scan',
  'The scanner sends a SYN to each port and sorts the replies: SYN-ACK is open, RST is closed, silence is filtered. In a capture it looks like one address trying many ports within seconds, most of them refused.',
  [
    ['nmap web01', 'do it'],
    ["tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn'", 'recognise it in a capture'],
  ],
  'A normal visitor uses one or two ports. Dozens in one second is a tool.',
);
l(
  'banner',
  'Many services speak first. SSH, for example, sends a line like "SSH-2.0-OpenSSH_9.2". With the version, an attacker can look up known holes.',
  [
    ['nc web01 22', 'connect and read'],
    ['nmap -sV web01', 'let nmap collect them'],
  ],
  'Hiding the banner helps a little. Updating the software helps a lot.',
);
l(
  'vulnerability',
  'It can be a programming mistake, a careless setting or a weak password. How bad it is depends on what an attacker gains and how easily they can reach it.',
  [['nmap -sV web01', 'an old version is the first hint']],
);
l(
  'exploit',
  'It sends input the program did not expect, in just the right shape to make it do something else. Typing a quote into a badly built login form is already a very simple one.',
);
l(
  'cve',
  'The ID holds the year and a number. The entry says which versions are affected, and usually comes with a score from 0 to 10 for how serious it is. The normal routine is: find your version, look it up, install the update.',
  [['nmap -sV web01', 'first, know your versions']],
);
l(
  'zero-day',
  'The name means the maker has had zero days to fix it. You cannot patch it, so other layers have to help: few open ports, separated networks, and someone watching the logs.',
);
l(
  'payload',
  'The exploit opens the door, and the payload is what walks in. It can be a single command, a reverse shell or a complete program.',
  [['curl -d "host=127.0.0.1; id" http://shop.tayri.lab/admin/ping', 'here the payload is just: id']],
);
l(
  'brute-force',
  'There are two kinds. Online, you try passwords on a live login: slow, and every failure is logged. Offline, you have stolen the hashes and guess on your own machine: fast and silent.',
  [
    ['hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01', 'online'],
    ['sudo grep "Failed password" /var/log/auth.log', 'what the defender sees'],
  ],
  'Many failures from one address and then a success is the pattern to look for: they got in.',
);
l(
  'wordlist',
  'People pick passwords that are easy to remember, so the same few thousand cover a surprising share of them. Lists are built from real leaks. The same idea works for page names, such as admin, backup and test.',
  [
    ['head /usr/share/wordlists/common.txt', 'look inside one'],
    ['wc -l /usr/share/wordlists/common.txt', 'how many guesses?'],
  ],
  'A long random password is in no list.',
);
l(
  'credential-stuffing',
  'One hacked website leaks its passwords. Programs then try each pair on mail, bank and company logins. The password is correct at once, so there is no guessing to notice.',
  [['ssh USER@shop.tayri.lab', 'does the password from one place work in another?']],
  'A different password for every service, kept in a password manager, stops it.',
);
l(
  'credentials',
  'They turn up in settings files, scripts, notes and command history. Attackers search for those first, because logging in normally raises less suspicion than breaking in.',
  [['grep -r password /var/www 2>/dev/null', 'search files for them']],
);
l(
  'cracking',
  'Take a guess, hash it, compare it with the stolen hash, and repeat. With a fast hash such as MD5 a graphics card does this billions of times per second. With a slow one such as bcrypt it manages only thousands.',
  [
    ['john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt', 'try a list'],
    ['hashid 5f4dcc3b5aa765d61d8327deb882cf99', 'not sure which hash it is?'],
  ],
  'Length helps more than strange characters. Each extra character multiplies the work.',
);
l(
  'foothold',
  'It often comes from a guessed password, a hole in a website or a phishing mail. The first thing to do is look around: who am I, where am I, what may I run?',
  [
    ['id', 'who am I?'],
    ['sudo -l', 'what may I run as root?'],
    ['ls -la ~', 'what is lying around?'],
  ],
);
l(
  'privilege-escalation',
  'You look for something that runs with more rights than you have and that you can influence: a sudo rule, a SUID program, a root job whose script you can change, or a password in a file. Then you make it work for you.',
  [
    ['sudo -l', 'sudo rules'],
    ['find / -perm -4000 2>/dev/null', 'SUID programs'],
    ['cat /etc/cron.d/*', 'jobs that run as root'],
  ],
  'In a log it shows as a user number changing from 1000 to 0. That should never happen without a reason.',
);
l(
  'reverse-shell',
  'You wait at a port on your machine. On the victim you start a shell whose input and output are tied to a connection to that port. What you type travels there, and the results come back.',
  [
    ['nc -lvnp 4444', 'first wait, in a second terminal'],
    ['sudo ss -tnp', 'defender: look for a shell with a connection to outside'],
  ],
  'Defence: servers rarely need to open connections to the internet, so block outgoing traffic they do not need.',
);
l(
  'backdoor',
  'It can be an extra account, a key added to authorized_keys, a changed program, or something that calls out at fixed times. After a break-in, assume there is more than one.',
  [
    ['cat ~/.ssh/authorized_keys', 'any key you do not know?'],
    ['sudo ss -tnp', 'any connection you cannot explain?'],
    ["awk -F: '$3 == 0 {print $1}' /etc/passwd", 'any second root account?'],
  ],
);
l(
  'persistence',
  'Attackers tie themselves to something that happens anyway: a cron job, a service, a login. If you remove only the running program, that something starts it again. Remove the cause first, then the program.',
  [
    ['cat /etc/cron.d/*', 'scheduled jobs'],
    ['cat ~/.ssh/authorized_keys', 'login keys'],
    ["awk -F: '$3 == 0 {print $1}' /etc/passwd", 'hidden administrators'],
  ],
  'After cleaning, wait and look again. If it comes back, you missed one.',
);
l(
  'lateral-movement',
  'From the first machine they look for passwords, keys and open ports on its neighbours, and log in there. Step by step they reach the machine they really want.',
  [['nmap -sn 10.10.10.0/24', 'what can be reached from here?']],
  'Separate networks and different passwords per machine make each step hard.',
);
l(
  'exfiltration',
  'Data leaves as an ordinary download, through a web page, or hidden in DNS questions. Defenders look at amounts and destinations: why does this machine send so much, to somewhere new, at night?',
  [['tshark -r office.pcap -q -z conv,ip', 'who sent how much to whom?']],
);
l(
  'beacon',
  'The malware asks its controller for orders at fixed times, for instance every minute, usually over port 443 so that it blends in. You cannot read the contents, but the regular rhythm gives it away.',
  [
    [
      "tcpdump -ttt -n -r office.pcap 'dst host ADDRESS and tcp[tcpflags] == tcp-syn'",
      'the time between two connections',
    ],
  ],
  'Not every regular connection is bad. Update checks and clocks have a rhythm too, so also look at who is on the other side.',
);
l(
  'kill-chain',
  'Each stage needs the one before it. That is good news for defenders: they do not have to stop everything, only one link. The earlier, the cheaper.',
  [],
  'In live defense mode you see all the stages: scan, guess, log in, become root, hide, steal.',
);
l(
  'malware',
  'It arrives by mail, by download or through a hole, then usually does three things: makes sure it starts again, calls its controller, and does its job. You can look for each of those.',
  [
    ['ps aux', 'programs from odd folders'],
    ['sudo ss -tnp', 'connections to unknown places'],
    ['strings suspicious.bin', 'addresses and texts inside a file'],
  ],
);
l(
  'ransomware',
  'It walks through all files it can write to, including shared folders on servers, encrypts them and leaves a note. Many gangs also copy the data first and threaten to publish it.',
  [
    ['sudo isolate ws07', 'first: cut off the source'],
    ['sha256sum -c SHA256SUMS', 'then: which backup is intact?'],
    ['sudo cp /backup/DAY/* /srv/share/', 'last: restore'],
  ],
  'The newest backup may already contain locked files. Check it before you restore.',
);
l(
  'phishing',
  'The message creates pressure ("your account will be closed today") and leads to a page that looks real. What you type there goes to the attacker. Check the real address of the link, not its text.',
  [],
  'If you are unsure, do not use the link. Open the site the way you always do.',
);
l(
  'bec',
  'Nothing in the message is technically wrong, because it comes from the real account. The attacker has read the conversation, knows names, amounts and dates, and waits for an invoice. What gives it away is the request: a new account, in a hurry, and often a new phone number along with it.',
  [
    ['grep Originating inbox/*.eml', 'was it written from the same place as the others?'],
    ['grep ACCOUNT payments.csv', 'which payments go to the new account?'],
  ],
  'Call the number you had before. The number in the message belongs to whoever wrote the message.',
);
l(
  'lookalike-domain',
  'Registering a domain takes minutes, and everybody can pick a free one. Some swap a letter, some add a word, and some put the real name in front: in tayri.lab.login.example the owner is login.example. The padlock in the browser does not help, because the fake gets a certificate for its own name.',
  [
    ['grep "^From" inbox/*.eml', 'which domain is behind each name?'],
    ['grep href inbox/*.eml', 'where do the links really lead?'],
  ],
  'Read from right to left, and stop after the ending and the name in front of it. That is the owner.',
);
l(
  'forwarding-rule',
  'On Linux mail servers a file called .forward in the home folder lists where new mail goes. Other systems keep such rules in the mailbox settings. The rule keeps working after the password is changed, and the owner sees nothing unusual.',
  [
    ['sudo cat /home/marek/.forward', 'where does new mail go?'],
    ['sudo rm /home/marek/.forward', 'back to normal'],
  ],
  'Ask before you delete. A rule that points to a colleague is probably a holiday.',
);
l(
  'wifi',
  'An access point and the devices around it share a channel, a small piece of the radio band. All of them hear all of it. The signal is given in negative numbers: -30 is right next to you, -70 is weak, and -90 is almost gone.',
  [['nmcli dev wifi list', 'what is around me?']],
  'Walls do not end a network. It can often be heard from the parking lot.',
);
l(
  'access-point',
  'It announces its network about ten times a second, takes in the devices that know the password, and passes their traffic on to the cable. On Linux the program hostapd does this, with its settings in /etc/hostapd.',
  [['sudo hostapd_cli status', 'which networks does this one send out?']],
  'Change the settings and nothing happens until hostapd restarts.',
);
l(
  'ssid',
  'Your devices remember the names of networks you have used, and join again when they hear one. If a network is hidden, they have to call out its name to find it, and everybody can hear that.',
  [
    ['nmcli dev wifi list', 'the names around you'],
    ['sudo airodump-ng wlan0mon', 'the names that devices call out'],
  ],
  'Hiding the name is no protection.',
);
l(
  'bssid',
  'In a list with the same name several times, each line is another access point with its own BSSID. To find out whether one of them is yours, compare the BSSIDs with your own list.',
  [['nmcli dev wifi list', 'the BSSID is in the second column']],
  'An attacker can copy a BSSID too. Then the signal and the encryption give it away.',
);
l(
  'monitor-mode',
  'Normally the card throws away everything that is not meant for it. In monitor mode it keeps all of it, without being connected and without sending anything.',
  [
    ['sudo airmon-ng start wlan0', 'switch it on'],
    ['iw dev', 'check the mode'],
  ],
  'You see who talks to whom. What they say stays encrypted, except on open networks.',
);
l(
  'wifi-handshake',
  'Both sides know the password, and neither says it. Each sends a random number, and a proof that can only be computed with the password. An attacker who recorded that can compute the proof for one guess after the other until it fits.',
  [
    ['sudo airodump-ng -c 6 --bssid a4:2b:b0:12:34:56 -w office wlan0mon', 'record it'],
    ['aircrack-ng -w /usr/share/wordlists/common.txt office-01.cap', 'guess at home'],
  ],
  'Against this only the password helps. Make it long, or use WPA3.',
);
l(
  'deauth',
  'The message exists for good reasons, for example when an access point shuts down. Before 802.11w nobody signed it. A flood of it is easy to notice: people lose the Wi-Fi again and again, and a sensor writes it down.',
  [['tail -5 /var/log/syslog', 'does the sensor report a flood?']],
  'Somebody who does this may be collecting handshakes. Look for unknown devices as well.',
);
l(
  'evil-twin',
  'The attacker sends out a known name, often with a stronger signal. Without the password they cannot offer the same encryption, so the twin is usually open and shows a page that asks for a password.',
  [
    ['grep Tayri-Office sensors/*.csv', 'who uses our name?'],
    ['nmcli dev wifi list', 'is one of them open?'],
  ],
  'Set devices so that they refuse an open network with a name they know as a protected one.',
);
l(
  'wep',
  'It mixes the password with a short number that repeats after a while. Two messages with the same number give away part of the secret, and after enough of them all of it.',
  [['nmcli dev wifi list', 'is WEP still in the last column?']],
  'If one old device needs it, replace the device. Until then give it a network of its own.',
);
l(
  'wpa2',
  'A password of 8 to 63 characters protects the network, and CCMP encrypts the traffic. TKIP is its older and weaker relative and should be off. What breaks WPA2 in practice is a short password, or one that can be looked up.',
  [['sudo grep wpa /etc/hostapd/office.conf', 'how is this network protected?']],
  'Four words that have nothing to do with each other are easier to remember than P4ssw0rd! and much harder to guess.',
);
l(
  'wpa3',
  'With SAE every guess needs a conversation with the access point, so nobody can try millions of them at home. It also requires signed management frames. In hostapd, "SAE WPA-PSK" offers WPA3 and WPA2 side by side.',
  [['sudo grep wpa_key_mgmt /etc/hostapd/office.conf', 'SAE means WPA3']],
  'As long as WPA2 is offered too, its weaknesses are still there. Long passwords stay important.',
);
l(
  'pmf',
  'When a device connects, both sides agree on a key for these messages. A forged one does not fit and is thrown away. In hostapd the setting is ieee80211w: 0 is off, 1 is for devices that can, 2 is for everybody.',
  [["sudo sed -i 's/ieee80211w=0/ieee80211w=2/' /etc/hostapd/office.conf", 'require it']],
  'With 2, devices that do not know it can no longer connect. Check your old ones first.',
);
l(
  'wps',
  'The PIN has eight digits, but the last is a checksum, and the access point confirms the first four before it looks at the rest. That leaves 10000 and 1000 tries instead of 100 million.',
  [
    ['sudo wash -i wlan0mon', 'which access points offer it?'],
    ["sudo sed -i 's/wps_state=2/wps_state=0/' /etc/hostapd/annex.conf", 'switch it off'],
  ],
  'Some routers switch it on again after an update. Check now and then.',
);
l(
  'social-engineering',
  'It uses normal human habits: helping, obeying the boss, fearing trouble. The answer is a fixed procedure, such as calling back on a known number, that also applies to the boss.',
);
l(
  'sniffing',
  'A network card can hand over every packet it sees. On open Wi-Fi, or after ARP spoofing, those include the packets of others. Plain HTTP, FTP and Telnet can then be read like a postcard.',
  [
    ['sudo tcpdump -n -A -c 5 port 80', 'read live web traffic'],
    ['tcpdump -n -A -r cafe.pcap port 80 | grep pass=', 'find a password in a capture'],
  ],
  'Use HTTPS and SSH. Then what is captured is only noise.',
);
l(
  'mitm',
  'The attacker first gets into the path, for example by ARP spoofing or with a false Wi-Fi network. Then they pass everything on so nothing seems wrong. TLS defeats this, because they cannot show the right certificate.',
  [
    ['traceroute portal.tayri.lab', 'an extra hop at the start?'],
    ['ip neigh', 'two addresses with the same MAC?'],
  ],
  'Never click away a certificate warning on a network you do not know.',
);
l(
  'spoofing',
  'Many old protocols simply believe what a message says about its sender. ARP, UDP packets and email are easy to fake. Cryptographic proof, such as certificates and signatures, is the way out.',
  [['ip neigh', 'who claims to be whom on my network?']],
);
l(
  'ddos',
  'Either the line is filled with traffic, or the server is kept busy with half-open connections or expensive requests. Because it comes from thousands of machines, blocking single addresses does not help, so large providers filter it.',
  [],
  'In a SYN flood the last step of the handshake never comes, and the server keeps waiting.',
);
l(
  'red-team',
  'It works like a real attacker, with a goal and as quietly as possible, and tests whether the defenders notice. A penetration test looks for many weaknesses. A red team tests the whole response.',
);

/* ================= DEFENSE ================= */
l(
  'purple-team',
  'You repeat one attack until the defense holds. Attack, look at what the logs and alerts showed, repair, and run exactly the same attack again. That answers two questions no checklist can: would we have seen it, and does the repair really stop it?',
  [['replay', 'run the same attack again after a repair']],
  'Blocking the address of the attacker stops one machine, not the attack. It works again from the next address.',
);
l(
  'revocation',
  'Deleting a leaked secret from the place where it leaked changes nothing for the person who already copied it. What has to change is the side that accepts it: take the key off the list, set a new password, or end the session.',
  [
    ["sudo sed -i '/laptop/d' /home/deploy/.ssh/authorized_keys", 'this key opens nothing any more'],
    ['sudo passwd deploy', 'the old password is worthless'],
  ],
  'Changing a password often leaves open sessions alive. End those as well.',
);
l(
  'spf',
  'The receiving server takes the domain from the Return-Path, looks up its TXT record and compares the address of the sender. Terms are read from left to right: ip4 names addresses, mx means the mail servers of the domain, include brings in the list of another company. The end decides about everybody else: -all refuses them, ~all is unsure, and +all lets the whole world in.',
  [
    ['dig tayri.lab TXT', 'who may send for this domain?'],
    ['dig _spf.postfleet.example TXT', 'the list behind an include'],
  ],
  'SPF checks the Return-Path, which people never see. The From line can still say something else. DMARC closes that gap.',
);
l(
  'dkim',
  'The server signs the text and some headers with a private key, and the public key is in DNS. If the signature fits, the message was sent by a server of that domain and was not changed. It says nothing about the intentions of the person who wrote it.',
  [['grep -A3 "^Authentication" inbox/5.eml', 'what did the checks say?']],
  'A stolen mailbox sends perfectly signed mail.',
);
l(
  'dmarc',
  'The record is at _dmarc in front of the domain. It asks for two things: SPF or DKIM has to pass, and the domain that passed has to fit the one in the From line. p= says what happens otherwise. none only watches, quarantine puts the message aside, and reject refuses it.',
  [['dig _dmarc.tayri.lab TXT', 'what should others do with fakes?']],
  'It begins to protect you at quarantine or reject. Many companies stay at none and believe they are done.',
);
l(
  'blue-team',
  'Before an attack it hardens systems and sets up logging. During one it detects, blocks and cleans up. Afterwards it learns from what happened. In live defense mode that is you.',
);
l(
  'soc',
  'Alerts come in, and an analyst decides for each: harmless, or worth a closer look? Real ones become an incident and go to the people who respond. Your analyst account and the Alerts and Log Search windows are a small SOC.',
);
l(
  'siem',
  'Each machine sends its log lines to one place. There they are cut into fields, such as source, type, user and ip, so you can filter and count them. Rules run all the time and raise an alert when a pattern appears.',
  [],
  'In Log Search, type:ssh_fail | count by ip > 5 in 60s means: take failed logins, group them by address, and show addresses with more than five in a minute.',
);
l(
  'alert',
  'It names the rule, the machine, the address and how serious it is. Work through it with questions: is it true, what happened before and after, did it succeed, and what else did that address do?',
  [['sudo grep "Accepted" /var/log/auth.log', 'did the guessing succeed?']],
);
l(
  'detection-rule',
  'It has a filter (which events), a threshold (how many) and a time window (how fast). A low threshold catches more and also raises more false alarms. A high one lets slow attackers through.',
  [],
  'Attackers who know the limit stay just below it. Do not rely on one rule.',
);
l(
  'false-positive',
  'A colleague who mistypes a password three times looks a bit like an attacker. The usual fix is to make the rule more precise, not to switch it off. The opposite, a missed attack, is a false negative.',
);
l(
  'severity',
  'It combines how likely an event is a real attack and how much damage it could do. "Port scan" is low because it happens all day. "A normal user became root" is critical.',
);
l(
  'triage',
  'The word comes from hospitals: treat the most urgent first, not the first in line. Ask what is happening right now, what is at stake, and what can wait.',
);
l(
  'incident',
  'Not every event is one. A failed login is an event, while a stranger logged in with a stolen password is an incident. From then on you keep notes with exact times.',
);
l(
  'incident-response',
  'The order matters. If you clean up before you understand, you miss a backdoor. If you study for too long, the damage grows. So contain first, then investigate, then remove everything at once, and then restore.',
  [
    ['sudo isolate ws07', 'contain'],
    ['sudo ss -tnp', 'investigate'],
    ['labcheck', 'in fix-it missions: is everything gone?'],
  ],
);
l(
  'breach',
  'The question is not only "did they get in?" but also "what did they reach?" In the logs you look for the first successful login from an address that does not belong, and follow it from there.',
  [
    ['last', 'recent logins'],
    ['sudo grep "Accepted" /var/log/auth.log', 'successful logins and where they came from'],
  ],
  'When personal data is involved, the law often sets a deadline for reporting it.',
);
l(
  'containment',
  "You take away the attacker's room to move: cut the machine off, block the address or lock the account. You do not switch the machine off, because its memory holds evidence that is lost without power.",
  [
    ['sudo isolate ws07', 'cut off a machine'],
    ['sudo ufw insert 1 deny from 203.0.113.66', 'block an address'],
    ['sudo usermod -L deploy', 'lock a password'],
  ],
);
l(
  'ioc',
  'Teams share lists of them: addresses, file hashes and domain names seen in earlier attacks. You search your own logs for each. Addresses change quickly, while ways of working change slowly.',
  [
    ['sudo grep 203.0.113.66 /var/log/auth.log', 'was this address here?'],
    ['sha256sum suspicious.bin', 'a file hash to compare'],
  ],
);
l(
  'threat-hunting',
  'You start with a suspicion, such as "someone may have guessed an SSH password", think about what that would leave in the logs, and go and look. If you find nothing, you have learned what normal looks like.',
  [
    ['sudo grep "Accepted" /var/log/auth.log', 'logins that worked'],
    ['sudo ss -tnp', 'connections nobody can explain'],
  ],
);
l(
  'firewall',
  'For each new connection it looks at who is calling, which port they want and in which direction, and goes through its rules from the top. The first one that fits decides. Replies to connections that were allowed get through by themselves.',
  [
    ['sudo ufw status numbered', 'read the rules'],
    ['sudo ufw allow from 10.10.14.0/24 to any port 22', 'let one network in'],
    ['nmap web01', 'check from outside what is really open'],
  ],
  'It does not look at what is said over an allowed port. A hole in your website stays a hole.',
);
l(
  'rule-order',
  'A firewall stops reading at the first rule that fits. If rule 2 allows everybody and rule 5 forbids one network, rule 5 is never reached. Put exact rules above general ones.',
  [
    ['sudo ufw status numbered', 'see the order'],
    ['sudo ufw insert 1 deny from 203.0.113.66', 'put a rule on top'],
    ['sudo ufw delete 2', 'remove the one that is too wide'],
  ],
  'Numbers shift after you delete a rule. List them again before you delete the next.',
);
l(
  'default-deny',
  'You turn the question round. Not "what should I block?" but "what do I need?" Everything else, including things you never thought of, stays closed.',
  [
    ['sudo ufw default deny incoming', 'close by default'],
    ['sudo ufw allow 22', 'open what is needed'],
    ['sudo ufw enable', 'then switch it on'],
  ],
  'Allow SSH before you enable it. Otherwise you lock yourself out.',
);
l(
  'ids',
  'Some compare traffic with a list of known attacks. Others learn what is normal and report what is not. An IPS stands in the path, so it can stop a packet, but a wrong decision also stops real users.',
);
l(
  'fail2ban',
  'It follows a log and counts failures for each address. maxretry sets how many are allowed, findtime within which period, and bantime how long the ban lasts. At the limit it adds a firewall rule against that address.',
  [
    ['sudo cat /etc/fail2ban/jail.local', 'its settings'],
    ['sudo systemctl enable --now fail2ban', 'start it, also after a reboot'],
    ['sudo fail2ban-client status sshd', 'who is banned?'],
  ],
  'Attackers with many addresses try only a few passwords from each. Turning off password logins solves the problem at its root.',
);
l(
  'hardening',
  'Go through a machine with three questions: what runs here that is not needed, who can reach the rest, and who has more rights than necessary? Each "not needed" is something you switch off.',
  [
    ['ss -tulpn', 'what is listening?'],
    ['sudo ufw status', 'who can reach it?'],
    ['sudo cat /etc/ssh/sshd_config', 'who may log in, and how?'],
  ],
  'Test after each change, and keep one session open while you change SSH.',
);
l(
  'attack-surface',
  'You measure it from outside, because that is where the attacker stands. Every port, page and account you remove is one you no longer have to protect or update.',
  [
    ['nmap -p- web01', 'every port, seen from outside'],
    ['ss -tulpn', 'and from inside'],
  ],
);
l(
  'least-privilege',
  'Start with nothing and add what is needed. A backup program needs to read files, not to be root. A web server needs one database, not all of them. If it is broken into, the attacker gets only that much.',
  [
    ['sudo -l', 'does this user need all of this?'],
    ['sudo ufw allow from 10.10.10.20 to any port 5432', 'one machine instead of everybody'],
  ],
  'Rights pile up over the years. Review them now and then.',
);
l(
  'defense-in-depth',
  'Assume each layer will fail some day. A guessed password is stopped by a second factor, a break-in on a web server by a separate network, and ransomware by an offline backup.',
);
l(
  'patch',
  'After an update is released, attackers compare the old and new versions to find the hole. From that moment, machines without it are easy targets, so speed counts.',
  [['nmap -sV web01', 'which version is running?']],
  'Test on one machine first, and restart the service so that the new version is really used.',
);
l(
  'mfa',
  'After the password, the site asks for something from a device you own. A thief with only the password stops there. Hardware keys also resist phishing, because they check the address of the site.',
  [],
  'Never approve a login request that you did not start yourself.',
);
l(
  'sshd-config',
  'Each line is a setting and a value. The two that matter most are "PermitRootLogin no", so attackers must also guess a user name, and "PasswordAuthentication no", so there is no password to guess at all.',
  [
    ['sudo cat /etc/ssh/sshd_config', 'read the settings'],
    ["sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", 'keys only'],
    ['sudo systemctl restart ssh', 'make it count'],
  ],
  'Make sure your key works before you turn passwords off. Otherwise you lock yourself out.',
);
l(
  'honeypot',
  'It looks like a normal, slightly neglected machine and logs everything. It gives very few false alarms and shows you which methods attackers use.',
  [],
  'Keep it apart from real systems, or it becomes a way in.',
);
l(
  'backup',
  'A good rule is 3-2-1: three copies, on two kinds of storage, with one somewhere else. Keep fingerprints of the files, so you can check later that a copy is intact.',
  [
    ['sha256sum -c SHA256SUMS', 'is this backup intact?'],
    ['ls /backup', 'which days are there?'],
  ],
  'A backup you have never restored is only a hope. Practise it.',
);

/* ================= CRYPTO ================= */
l(
  'encryption',
  'A public, well-tested method such as AES mixes your data with a secret key. The method can be known to everybody. Only the key has to stay secret.',
  [['openssl enc -aes-256-cbc -pbkdf2 -a -in report.txt -out report.enc', 'lock a file with a passphrase']],
  'Never invent your own method. And if you lose the key, the data is gone for you too.',
);
l(
  'decryption',
  'The same method runs the other way, with the matching key. With a wrong key you get an error or noise, never "almost right".',
  [
    [
      'openssl enc -d -aes-256-cbc -pbkdf2 -a -in vault.enc',
      '-d means decrypt; use the same options as for encrypting',
    ],
  ],
);
l(
  'encoding',
  'It swaps each piece of data for another symbol using a public table. Computers need this to send pictures by email, or special characters in a web address.',
  [
    ['echo hello | base64', 'there'],
    ['echo aGVsbG8K | base64 -d', 'and back, without any key'],
  ],
  'If something looks scrambled, try decoding it first. People often mistake base64 for encryption.',
);
l(
  'plaintext',
  'Data can be readable in two places: while travelling (HTTP, FTP, Telnet) and while stored (a file with passwords). Encryption is needed for both.',
  [
    ['sudo tcpdump -n -A -c 5 port 80', 'read it as it travels'],
    ['curl "http://shop.tayri.lab/download?file=../config.php"', 'or where it is stored'],
  ],
);
l(
  'symmetric',
  'Both sides hold the same key, like two copies of one house key. AES works on blocks of 16 bytes and is built into modern processors. Because a key is hard to hand over safely, public-key methods are often used to agree on it first.',
  [['openssl enc -aes-256-cbc -pbkdf2 -a -in secret.txt -out secret.enc', 'the passphrase becomes the key']],
);
l(
  'public-key',
  'The two keys belong together mathematically, but the private one cannot be worked out from the public one. What is locked with the public key can be opened only with the private key. What is signed with the private key can be checked with the public one.',
  [['ls -l ~/.ssh', 'your private key should be -rw-------']],
  'Send people your .pub file. If the private one ever leaves your machine, make a new pair.',
);
l(
  'ssh-key',
  'The server keeps your public key in ~/.ssh/authorized_keys. When you log in, your machine signs a fresh message with the private key, and the server checks the signature. The private key itself is never sent.',
  [
    ['ssh -i backup_key backup@files01', 'log in with a key'],
    ['chmod 600 backup_key', 'SSH refuses a key that others can read'],
    ['cat ~/.ssh/authorized_keys', 'which keys may log in here?'],
  ],
  'A strange line in authorized_keys is a backdoor. It keeps working after a password change.',
);
l(
  'hash',
  'The function chews through the data and always ends with the same length. A tiny change gives a completely different result. Two different inputs with the same hash exist in theory, but with a good function nobody can find them.',
  [
    ['sha256sum report.txt', 'the fingerprint of a file'],
    ['echo hello | md5sum', 'same input, always the same hash'],
  ],
  'Hashing is not encryption. There is no key and no way back, only guessing.',
);
l(
  'md5',
  'It gives 32 hexadecimal digits. People can now make two different files with the same MD5, so it no longer proves that a file is genuine.',
  [
    ['hashid 5f4dcc3b5aa765d61d8327deb882cf99', 'recognise it by its length'],
    ['john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt', 'why it is bad for passwords'],
  ],
);
l(
  'sha256',
  'It gives 64 hexadecimal digits. You meet it on download pages, in backups and inside HTTPS certificates.',
  [['sha256sum update.bin', 'compare with the number on the website']],
  'Being fast is good for files and bad for passwords.',
);
l(
  'bcrypt',
  'It repeats its work many times, and you choose how many. That costs you a fraction of a second per login and costs an attacker years. It also adds a salt by itself. Its hashes start with $2.',
);
l(
  'salt',
  'It is not secret and is stored next to the hash. Without it, one ready-made table of hashes would crack everybody at once. With it, each password has to be attacked separately.',
);
l(
  'integrity',
  'You make a fingerprint while you know the data is good, and compare later. A match means not one bit has changed.',
  [['sha256sum -c SHA256SUMS', 'OK or FAILED for each file']],
  'A hash shows that something changed, not who changed it. For that you need a signature.',
);
l(
  'signature',
  'The maker hashes the file and signs that hash with their private key. You check it with their public key. If the file or the signature was changed, the check fails.',
  [],
  'It proves who signed it, not that the software is harmless.',
);
l(
  'tls',
  'The server shows its certificate, both sides agree on a fresh key, and then everything is encrypted with it. The key is thrown away afterwards, so a recording made today cannot be opened later.',
  [
    [
      "tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e tls.handshake.extensions_server_name",
      'the site name is sent before the encryption starts',
    ],
  ],
);
l(
  'certificate',
  'It contains the domain name, a public key and an end date, signed by an authority. Your browser has a list of authorities it trusts and checks the signature, the name and the date.',
  [],
  'A valid certificate says you reached that domain. A false shop can have a valid one for its own name.',
);

/* ================= FORENSICS ================= */
l(
  'cmd:lsblk',
  'It asks the system for every storage device. Disks are called sda, sdb and so on. The parts of a disk get a number behind the name, such as sdb1. RO shows a 1 when the disk is locked.',
  [['lsblk', 'which disks are there, and how big are they?']],
  'The letters are given out in the order the disks were found. The same stick can be sdb today and sdc tomorrow, so look every time.',
);
l(
  'cmd:blockdev',
  'It sets a switch inside the system: from now on, every attempt to write to this disk is refused, whoever tries. Reading still works.',
  [
    ['sudo blockdev --setro /dev/sdb', 'lock it'],
    ['sudo blockdev --getro /dev/sdb', 'is it locked? 1 means yes'],
  ],
  'This is a lock made of software, and root can open it again. For a court case, people use a hardware write blocker as well.',
);
l(
  'cmd:dd',
  'It reads a block from the input, writes it to the output, and repeats until the input ends. No names and no folders are involved, so the copy also contains deleted data.',
  [
    ['sudo dd if=/dev/sdb of=stick.dd bs=1M', 'copy a whole stick into a file'],
    ['dd if=stick.dd of=part.dd bs=512 skip=2048', 'only the partition, without the table before it'],
  ],
  'If you swap "if" and "of", the empty file overwrites your evidence. Read the line twice before you press Enter.',
);
l(
  'cmd:mount',
  'It finds the file system on the disk or image and shows it as part of your folders. With an image of a whole disk you must say where the partition starts, in bytes: the sector from mmls times 512.',
  [
    ['sudo mount -o ro,loop,offset=1048576 stick.dd /mnt', 'open a copy, read-only'],
    ['mount', 'what is open right now?'],
  ],
  'Without "ro", the system writes to the disk the moment it opens it, even if you only look.',
);
l(
  'cmd:umount',
  'It takes the files out of the folder again and finishes everything that was still to be written.',
  [['sudo umount /mnt', 'close it']],
  '"target is busy" means that you are still standing in that folder. Type cd first.',
);
l(
  'cmd:mmls',
  'The first sector of a disk holds a table with up to four partitions. mmls prints it, and shows the gaps between them as well.',
  [['mmls stick.dd', 'where do the partitions start?']],
  'Start is given in sectors. fls, icat and istat want that number after -o. mount wants bytes, so multiply it by 512.',
);
l(
  'cmd:fsstat',
  'It reads the superblock, the page where a file system describes itself: its size, its name and when it was last mounted.',
  [['fsstat -o 2048 stick.dd', 'when was it last written to?']],
);
l(
  'cmd:fls',
  'A folder is a list of names with an inode number next to each. fls reads those lists straight from the image. A crossed-out name is still in the list, and gets a star.',
  [
    ['fls -r -o 2048 stick.dd', 'every file in the image'],
    ['fls -r -d -o 2048 stick.dd', 'only the deleted ones'],
    ['fls -r -m / -o 2048 stick.dd > body.txt', 'all times, ready for mactime'],
  ],
  '"Cannot determine file system type" usually means that you forgot -o. mmls gives you the number.',
);
l(
  'cmd:icat',
  'It looks up the inode, reads the list of blocks in it, and prints those blocks. It never asks for a name, so it does not matter that the name was deleted.',
  [
    ['icat -o 2048 stick.dd 15', 'print it'],
    ['icat -o 2048 stick.dd 15 > saved.txt', 'save it'],
  ],
  'If nothing comes out, the inode has lost its list. The data may still be there: try foremost.',
);
l(
  'cmd:istat',
  'It prints the inode record. The four times are the most interesting part: changed, read, inode changed, and created. A deleted file has a fifth.',
  [['istat -o 2048 stick.dd 15', 'everything about inode 15']],
  '"Inode Modified" also moves when only the owner, the permissions or a faked date changed.',
);
l('cmd:blkls', 'The file system keeps a map of used blocks. blkls copies all the others into one file.', [
  ['blkls -o 2048 stick.dd > free.bin', 'save the free space'],
  ['blkls -o 2048 stick.dd | strings', 'readable text in deleted data'],
]);
l(
  'cmd:mactime',
  'Each file in the list has four times. mactime makes a line for each moment and sorts them all. Four letters show which times fall on that moment: m, a, c and b, with a dot for the others.',
  [
    ['mactime -b body.txt > timeline.txt', 'the whole story'],
    ['grep " 02:" timeline.txt', 'what happened between two and three'],
  ],
  'It shows the last time a file was read, not every time. Later visits hide earlier ones.',
);
l(
  'cmd:foremost',
  'It goes through the data from start to end. When it meets the first bytes of a known kind, it copies until it meets the last bytes of that kind. The name of the result is the sector where it was found.',
  [
    ['foremost -t pdf -i laptop.dd -o found', 'all PDFs, deleted or not'],
    ['cat found/audit.txt', 'what was found, and where'],
  ],
  'The real names and dates are lost, because they were stored in the file system and not in the file.',
);
l(
  'cmd:exiftool',
  'Cameras and office programs write a block of labels and values near the start of a file. exiftool prints them. With -TagName you get only the ones you ask for.',
  [
    ['exiftool photo.jpg', 'everything'],
    ['exiftool -SerialNumber *.jpg', 'one detail of many files'],
  ],
  'Metadata can be edited. Treat it as a strong hint and look for a second source.',
);
l(
  'cmd:vol',
  'A memory image is one long row of bytes. Volatility knows how Windows arranges its own lists in memory, and rebuilds them: programs, commands, connections.',
  [
    ['vol -f ws12.mem windows.pstree', 'who started whom?'],
    ['vol -f ws12.mem windows.cmdline', 'with which command?'],
    ['vol -f ws12.mem windows.netscan', 'who talked to whom?'],
  ],
  'A name in the list proves nothing. Check the folder it ran from and its parent as well.',
);
l(
  'cmd:unzip',
  'A zip archive keeps its table of contents at the end. unzip searches for it from the back, so it does not mind if something else comes first, such as a photo.',
  [
    ['unzip -l photos.zip', 'look before you unpack'],
    ['unzip photos.zip -d out', 'unpack into a folder of its own'],
  ],
  'Never open an unknown archive on your everyday computer.',
);
l(
  'cmd:cmp',
  'It walks through both files at the same time and stops at the first byte that differs.',
  [['cmp stick.dd copy.dd', 'no output: identical']],
  'Silence is good news here.',
);
l('cmd:iconv', 'Every encoding has its own way to write letters as bytes. iconv reads one and writes another.', [
  ['iconv -f utf-16le -t utf-8 note.txt', 'Windows text to normal text'],
]);
l(
  'cmd:strings',
  'It looks for runs of at least four readable characters and prints them, whatever is around them. Programs, images and memory all contain some.',
  [
    ['strings suspicious.bin', 'readable text inside a program'],
    ['strings memory.dmp | grep http', 'only the web addresses'],
  ],
  'Attackers know this tool too, and often scramble the interesting texts.',
);
l(
  'cmd:file',
  'It compares the first bytes of a file with a long list of known signatures. The name plays no part.',
  [
    ['file invoice.pdf', 'is it really a PDF?'],
    ['file *', 'check everything in this folder'],
  ],
  'A matching signature does not make a file safe. A real PDF can still be dangerous.',
);
l(
  'cmd:nano',
  'It opens a text file in an editor window. You change the text and save it.',
  [['nano notes.txt', 'open or create a file']],
  'For a system file, put sudo in front, or you cannot save.',
);
l(
  'forensics',
  'The order is always the same: secure, copy, prove, examine, report. Every step is written down, so that somebody else could repeat it and reach the same result.',
  [],
  'Write down what the data shows, and keep it apart from what you believe.',
);
l(
  'evidence',
  'When something is seized, its hash is written down at once. Anyone can work it out again years later. If it is the same, nothing was changed.',
  [['sha256sum stick.dd', 'the fingerprint of a whole disk']],
  'Opening a disk the normal way already changes it. Copy first, look later.',
);
l(
  'disk-image',
  'The copy starts at the first byte of the disk and ends at the last. Tools read it as if it were the disk itself, and you can give it to a colleague or start again from a fresh copy.',
  [
    ['sudo dd if=/dev/sdb of=stick.dd bs=1M', 'make one'],
    ['mmls stick.dd', 'look inside'],
  ],
  'Copying all files is not the same: deleted data and hidden corners stay behind.',
);
l(
  'write-protection',
  'The lock sits between the programs and the disk, and refuses every write. Reading goes through as usual.',
  [
    ['sudo blockdev --setro /dev/sdb', 'lock a disk'],
    ['lsblk', 'the RO column shows 1'],
  ],
);
l(
  'partition',
  'The table in the first sector says for each partition what kind it is, where it starts and how long it is. Between them there can be gaps, and gaps are a place to hide things.',
  [
    ['mmls stick.dd', 'read the table'],
    ['lsblk', 'the partitions of real disks'],
  ],
);
l(
  'sector',
  'A disk numbers its sectors from 0. To get a place in bytes, multiply the number by 512.',
  [['dd if=stick.dd bs=512 count=1 status=none | xxd', 'the very first sector']],
  'Many first partitions start at sector 2048. Do not count on it: look with mmls.',
);
l(
  'file-system',
  'One part of the disk holds the bookkeeping: maps of what is free, and a table of inodes. The rest holds the contents.',
  [['fsstat -o 2048 stick.dd', 'its general facts']],
);
l(
  'inode',
  'The folder says "notes.txt is number 15". Record 15 then says how big the file is, who owns it, when it changed and in which blocks the content lies.',
  [
    ['fls -r -o 2048 stick.dd', 'names with their numbers'],
    ['istat -o 2048 stick.dd 15', 'one record'],
  ],
);
l(
  'deleted-file',
  'Wiping the content would take time, so the system does not do it. It only frees the space. The next new file may be written over it, a minute or a year later.',
  [
    ['fls -r -d -o 2048 stick.dd', 'names that were crossed out'],
    ['icat -o 2048 stick.dd 15 > saved.txt', 'bring one back'],
  ],
  'If you lose a file, stop using that disk at once. Everything you save there could overwrite it.',
);
l(
  'carving',
  'The tool does not ask where a file is. It searches all of the data for a beginning it knows, and copies up to the matching end.',
  [['foremost -t jpg,pdf -i laptop.dd -o found', 'photos and documents']],
  'If a file was stored in several pieces, carving often brings back a damaged one.',
);
l(
  'magic-bytes',
  'Programs write these bytes so that they recognise their own files. JPEG begins with ff d8 ff, PDF with %PDF, zip and Office files with PK.',
  [
    ['file photo.jpg', 'compare with the list'],
    ['xxd -l 16 photo.jpg', 'look at them yourself'],
  ],
);
l(
  'metadata',
  'It is stored inside the file and travels with it when you copy or send it. Many social networks remove it, but mail and shared drives do not.',
  [['exiftool photo.jpg', 'what does this photo tell?']],
  'It can be missing or false. The absence of metadata is a clue too.',
);
l(
  'memory-image',
  'A small tool copies the memory of the running computer into a file. Later, other tools find the lists that the system kept there.',
  [
    ['vol -f ws12.mem windows.pslist', 'which programs were running?'],
    ['strings ws12.mem | grep http', 'texts that were in memory'],
  ],
  'Do not switch off an infected computer in a hurry. Cut it off from the network and save its memory first.',
);
l(
  'process-tree',
  'When a program starts another one, the system writes down the number of the parent, the PPID. Put together, these numbers make a tree with the first process at the top.',
  [
    ['vol -f ws12.mem windows.pstree', 'the tree in a memory image'],
    ['ps aux', 'the programs running now'],
  ],
  'Learn what is normal. On Windows, svchost.exe always comes from services.exe.',
);
l(
  'fileless',
  'Often a document starts a trusted tool such as PowerShell, which fetches a script and runs it straight away. The script itself is never saved as a file.',
  [['vol -f ws12.mem windows.cmdline', 'the commands reveal it']],
  'Look for programs you trust that do things they never do.',
);
l(
  'timeline',
  'One file time says little. Thousands of them, sorted, show the login, the new program and the stolen file, minute by minute.',
  [
    ['fls -r -m / -o 2048 disk.dd > body.txt', 'collect'],
    ['mactime -b body.txt > timeline.txt', 'sort'],
  ],
  'Start from something you are sure of, and read what happened shortly before and after it.',
);
l(
  'timestomping',
  'Any program may set the "changed" and "read" times of its files. The time of birth and the time of the inode are set by the system itself, so they tell the truth more often.',
  [['istat -o 2048 disk.dd 23', 'compare the four times']],
  'A file that was changed before it was born has something to hide. Or it was copied from somewhere else: check.',
);
l(
  'web-shell',
  'The attacker uses an upload form that accepts too much. Then they open their page in the browser, with a command in the address, and the server runs it.',
  [['grep "uploads" access.log', 'who opens pages in the upload folder?']],
  'Look for scripts in folders that should hold only pictures.',
);

/* ================= MALWARE ================= */
l('cmd:rev', 'It takes one line after the other and prints it from the last letter to the first.', [
  ['echo "moc.live" | rev', 'turn a hidden text around'],
]);
l(
  'cmd:ent',
  'It counts how often each of the 256 possible bytes occurs. Text uses only a few of them, a program uses more, and compressed data uses all of them equally often.',
  [['ent sample.bin', 'how random is it?']],
  'A high value is a reason to look closer, not a proof. Photos and zip files are close to 8 too.',
);
l(
  'cmd:nm',
  'A program calls the system by name, so the names have to be in the file. U means that the function is undefined here and comes from somewhere else. connect means it can use the network, XGetImage that it can see the screen.',
  [['nm -D sample.bin', 'what is it able to do?']],
  'A packed program shows nothing here. Unpack it first.',
);
l(
  'cmd:upx',
  'UPX compresses the program and leaves its mark in the header, so that it can find its own files again. With -d it undoes everything and gives you the original.',
  [
    ['upx -l sample.bin', 'is it packed with UPX?'],
    ['upx -d sample.bin -o open.bin', 'unpack it into a new file'],
  ],
  'Malware often has a damaged mark. The program still runs, and upx says "not packed". Repair the mark in a copy.',
);
l(
  'cmd:strace',
  'It starts the program and stands between it and the system. Each line is one request with its answer: openat opens a file, connect calls another machine, unlink deletes, and ENOENT means "not there".',
  [
    ['strace -f -o trace.txt ./sample.bin', 'run it and keep a record'],
    ['grep openat trace.txt', 'which files did it want?'],
    ['grep connect trace.txt', 'whom did it call?'],
  ],
  'strace really runs the program. Use it only in a machine that you can throw away.',
);
l(
  'cmd:olevba',
  'New office documents are zip archives, and the macros lie in a part called vbaProject.bin. olevba takes them out as text. The table below names the parts that start by themselves and the words that are often used to hide something.',
  [['olevba offer.docm', 'read the macros, do not run them']],
  'The table only points at words. Honest macros use some of them too.',
);
l(
  'cmd:xortool-xor',
  'It repeats the key until it is as long as the file and combines them byte by byte. Give it two files instead, one locked and one open, and the key itself appears.',
  [
    ['xortool-xor -r secret -f data.bin', 'decode a file with a known key'],
    ['xortool-xor -f locked.txt -f open.txt', 'find the key from a file you have twice'],
  ],
  'If the result is not readable, the key is wrong.',
);
l(
  'cmd:yara',
  'It reads your rules, goes through the files and prints a line for each one that fits. First test a rule on files that must fit, then on files that must not.',
  [
    ['yara family.yar samples', 'does it find what it should?'],
    ['yara -s family.yar samples', 'which text did it find, and where?'],
    ['yara -r family.yar /srv/share', 'search everything'],
  ],
  'No output means that nothing fits. That is good news in a folder of clean files, and bad news among samples.',
);
l(
  'cmd:virsh',
  'The commands go to the virtual machine from the outside, so nothing inside it can prevent them. Each one takes the name of the machine first.',
  [
    ['virsh domiflist cage', 'which networks is it connected to?'],
    ['virsh domif-setlink cage vnet1 down', 'pull that cable'],
    ['virsh snapshot-create-as cage clean', 'remember this moment'],
    ['virsh snapshot-revert cage clean', 'go back to it'],
  ],
  'Take the snapshot before you run anything, not after.',
);
l(
  'static-analysis',
  'You look at the file as data. The hash tells you whether somebody knows it already, the texts show addresses and messages, and the borrowed functions show what it is able to do.',
  [
    ['sha256sum sample.bin', 'its fingerprint'],
    ['strings sample.bin', 'its texts'],
    ['nm -D sample.bin', 'its functions'],
  ],
  'It tells you what a program could do. Whether it does it is the next question.',
);
l(
  'dynamic-analysis',
  'Prepare a virtual machine, cut it off from the real network, take a snapshot, run the sample and record it. Afterwards go back to the snapshot.',
  [['strace -f -o trace.txt ./sample.bin', 'run it and write everything down']],
  'Some samples look around first and do nothing if the machine seems unused. Doing nothing is also a result.',
);
l(
  'virtual-machine',
  'The real computer lends it some memory, a file that it takes for a disk, and network cards that are only software. That is why you can pull a cable with a command.',
  [['virsh domiflist cage', 'which networks can it reach?']],
  'The wall is only as good as its doors. Check every network card before you run a sample.',
);
l(
  'snapshot',
  'The disk and the running programs are saved together. When you go back, everything that happened since then is gone, including what you never noticed.',
  [
    ['virsh snapshot-create-as cage clean', 'save'],
    ['virsh snapshot-revert cage clean', 'go back'],
  ],
  'Your own notes inside the machine are gone as well. Copy them out first.',
);
l(
  'system-call',
  'A program cannot touch a disk or a network card by itself. It has to ask the system, and the system does it. Whoever watches these questions sees everything that matters.',
  [['strace -f -o trace.txt ./sample.bin', 'write all of them down']],
);
l(
  'imports',
  'Nobody writes the code for opening a connection again. It is in a library of the system, and the program only names it. So its list of names works like a shopping list.',
  [['nm -D sample.bin', 'read the list']],
  'One function alone proves nothing. Ask whether it fits what the program claims to be.',
);
l(
  'obfuscation',
  'Texts are written backwards, as numbers or with a key, and names mean nothing. But the program has to read its own texts, so the way back is always in it.',
  [
    ['echo "moc.live" | rev', 'backwards'],
    ['echo 6576696c | xxd -r -p', 'as hex numbers'],
  ],
  'You do not have to understand every line. Follow the texts that end up as an address or a command.',
);
l(
  'macro',
  'Parts with names such as AutoOpen or Document_Open run when the document is opened. Office programs block them at first, and that is why such documents beg you to press "Enable content".',
  [['olevba offer.docm', 'take the macros out and read them']],
  'A letter that needs a macro to be readable is not a letter.',
);
l(
  'packer',
  'When the program starts, the small part unpacks the rest into memory and jumps into it. So a scanner that reads the file sees nothing, and somebody who unpacks it sees everything.',
  [
    ['ent sample.bin', 'close to 8? Then it is probably packed'],
    ['upx -d sample.bin -o open.bin', 'unpack it'],
  ],
  'Some honest programs are packed too, to save space.',
);
l(
  'entropy',
  'In a text, the letter e is common and the letter q is rare, and that is a pattern. Compression and encryption remove every pattern, so all bytes occur equally often and the value comes close to 8.',
  [['ent sample.bin', 'measure it']],
  'Programs are usually between 4 and 6.5. Above 7.5, something is hidden or compressed.',
);
l(
  'xor',
  'Two equal bits give 0, two different bits give 1. That makes it fast and easy to undo. But if an attacker has one file both locked and open, combining the two gives the key.',
  [
    ['xortool-xor -r secret -f data.bin', 'undo it with the key'],
    ['xortool-xor -f locked.txt -f open.txt', 'get the key from both versions'],
  ],
  'It hides things, but with a short key it is not real encryption.',
);
l(
  'infection-marker',
  'Infecting a machine twice would make it slow and noisy, so malware checks first. The check has to stay the same in all versions, and that makes it a good text for a rule. Sometimes you can create the marker yourself, and the malware stays away.',
  [['strings samples/* | sort | uniq -c | sort -rn', 'which text do all samples share?']],
);
l(
  'yara-rule',
  'A rule has strings and a condition. "$a" means that this text is there, and "any of them" and "all of them" count them. uint32(0) == 0x464c457f asks whether the file begins like a Linux program.',
  [
    ['yara family.yar samples', 'must find all of them'],
    ['yara family.yar clean', 'must find nothing'],
  ],
  'Choose a text that an honest program would never contain. /bin/sh is in thousands of them.',
);
l(
  'kill-switch',
  'Some authors want to be able to stop their malware, or want to notice that it runs in a laboratory. In 2017 a researcher registered a strange domain that he had found in a worm called WannaCry, and it stopped spreading around the world.',
  [['grep "A?" trace.txt', 'which name does it ask for first?']],
  'It stops the malware from starting. It does not repair what it has already done.',
);
l(
  'sinkhole',
  'You enter the name on your own DNS server. Every infected machine that asks for it is sent to you instead of the attacker, and your log shows who asked.',
  [
    ['echo "bad.example. IN A 10.10.20.9" | sudo tee -a /etc/bind/db.sinkhole', 'add a name'],
    ['sudo systemctl reload named', 'make the server read it'],
  ],
  'Without the dot at the end, the server adds its own domain to the name.',
);
