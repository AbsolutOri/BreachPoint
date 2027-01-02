/* Difficulty only changes the guidance, never the lab: beginner sees one step at a time, standard all steps, expert only the goal. */
export const LEVELS = [
  { id: 'beginner', name: 'Beginner', line: 'One step at a time, with the how-to already open.' },
  { id: 'standard', name: 'Standard', line: 'All steps listed. Open a hint when you want one.' },
  { id: 'expert', name: 'Expert', line: 'Only the goal. No steps, no hints.' },
];
export const rank = (id) => LEVELS.findIndex((l) => l.id === id);
export const levelName = (id) => LEVELS[rank(id)]?.name || '';

const store = () => globalThis.localStorage;
const readMap = () => {
  try {
    return JSON.parse(store()?.getItem('bp-levels') || '{}') || {};
  } catch {
    return {};
  }
};
export function getLevel() {
  const v = store()?.getItem('bp-difficulty');
  return rank(v) >= 0 ? v : 'standard';
}
export function setLevel(id) {
  if (rank(id) < 0) return;
  store()?.setItem('bp-difficulty', id);
  globalThis.dispatchEvent?.(new CustomEvent('bp-difficulty', { detail: id }));
}
/* best level each mission was finished at */
export const bestLevel = (id) => readMap()[id] || null;
export function recordLevel(id, level) {
  const m = readMap();
  const first = !m[id] || rank(level) > rank(m[id]);
  if (first) {
    m[id] = level;
    store()?.setItem('bp-levels', JSON.stringify(m));
  }
  return first;
}

/* Goals for experts. `must` lists steps that have to be true at the end, where the flag alone proves too little. */
export const GOALS = {
  'term-1': { goal: 'A flag is hidden somewhere in your home folder. Find it and submit it.' },
  'term-2': {
    goal: 'Work out which address hit the web server hardest in `~/access.log`, then find the flag and submit it.',
  },
  'recon-1': {
    goal: 'Map everything exposed in `10.10.10.0/24`, including software versions. The web shop leaks a flag. Submit it.',
  },
  'web-sqli': {
    goal: 'Get into the admin area of `shop.tayri.lab` with the real admin password, then submit the flag you find there.',
  },
  'creds-1': { goal: 'Get a shell on `shop.tayri.lab` as **deploy** and submit the flag from that account.' },
  'privesc-1': { goal: 'You have a shell as **deploy** on web01. Become root and submit the flag.' },
  'def-harden': {
    goal: 'Harden **web01** before it goes live. SSH must take keys only and never root, and the firewall must let in SSH and HTTPS and nothing else. Your account there is **ops**. The flag is in `/root/REWARD.txt`.',
    must: [1, 2, 3, 4],
  },
  'def-hunt': {
    goal: 'Someone broke into **web01**. Find their address in the logs and block it on the host. Your account there is **ops**. The flag is in `/root/incident-reward.txt`.',
    must: [3],
  },
  'def-webfix': {
    goal: 'Close every hole in the shop at `shop.tayri.lab` without taking it offline. Log in as **ops** with the password **TayriOps-2026**. The flag is in `/root/patched-flag.txt`.',
    must: [2, 4],
  },
  'term-perms': {
    goal: 'Someone put a login key in your home folder with the wrong permissions. In `shared`, one file can be changed by everybody. Close it to `rw-r-----`, log in to **files01** as **backup** with the key, and submit the flag you find there.',
    must: [1],
  },
  'term-services': {
    goal: 'Your machine is slow and its status page is down. Stop what is eating the processor, bring the page back, and submit the flag it shows.',
    must: [1],
  },
  'term-crypto': {
    goal: 'In your home folder, `note.b64`, the `download` folder and `vault.enc` belong together. Find out which download was changed, encrypt `report.txt` into `report.enc`, open the vault and submit its flag.',
    must: [2],
  },
  'recon-dns': {
    goal: 'Get the complete list of machines out of the DNS server for `tayri.lab`. One of them was never meant for visitors. Submit the flag it hides.',
  },
  'def-brute': {
    goal: 'Someone is guessing SSH passwords on **web01** (`ssh ops@web01`). Get fail2ban running with a limit of **5**, starting by itself after a reboot, and leave no password login to guess at. `labcheck` shows what is still open and gives you the flag.',
  },
  'net-address': {
    goal: (m) =>
      `Find your own address, your gateway and its MAC address. A printer at \`${m._near}\` and a scanner at \`${m._far}\` answer web requests, but only one of them is on your network. Submit the flag from the other one.`,
  },
  'net-ports': {
    goal: 'Find every open port on `srv.tayri.lab`, not only the common ones. One of them introduces itself with a flag. Submit it.',
  },
  'net-subnet': {
    goal: 'The office network `192.168.40.0/24` is split into four equal parts. The wiki at `192.168.40.100` is in your part, but your machine cannot reach it. Repair your own address, open the wiki and submit the flag.',
  },
  'net-dns': {
    goal: '`http://intranet.tayri.lab/` opens the wrong server, although DNS has the right address. Find out why, repair it on your machine, and submit the flag from the real intranet.',
  },
  'net-route': {
    goal: 'You can reach `www` (10.2.0.10) but not `vault` (10.3.0.10). Find where the journey ends and repair it. You may log in to the first router with `ssh netadmin@r1`. Submit the flag from the page on vault.',
  },
  'net-trouble': {
    goal: 'This machine has three network faults, one above the other. The right settings are in `~/network-card.txt`. Open `http://news.tayri.lab/` and submit the flag.',
  },
  'pkt-handshake': {
    goal: 'Watch the traffic between you and `10.10.10.20` while you connect to it. The web server sends a flag in a header that the page never shows. Catch it on the wire and submit it. You can open a second terminal with **Alt+Enter**.',
    must: [4],
  },
  'pkt-cleartext': {
    goal: 'In `~/cafe.pcap`, one visitor sent a password in plain text. Find it, log in to `http://shop.tayri.lab` as **nora**, and submit the flag in the note of invoice 1041.',
  },
  'pkt-scan': {
    goal: 'Someone scanned `10.10.10.20` and then took a file. It is all in `~/dmz.pcap`. Find the address, the port and the file, and submit the flag inside it.',
  },
  'pkt-beacon': {
    goal: 'One office machine in `~/office.pcap` is infected. It reports to its controller like clockwork and smuggles data out through DNS. Put the stolen data back together and submit the flag.',
  },
  'nd-firewall': {
    goal: 'Repair the firewall on **db01** (`ssh ops@db01`). Port 5432 is only for web01, `10.10.10.20`. Port 22 is only for the admin network, `10.10.14.0/24`. `labcheck` shows what is still open and gives you the flag.',
  },
  'nd-segment': {
    goal: 'Separate the networks on the router (`ssh netadmin@router`). The office `10.30.10.0/24` may open the erp page at `10.30.20.10` on port 80. Your machine, `10.30.10.5`, may use SSH to anywhere. Nothing else crosses. You can test from `ssh guest@laptop`. `labcheck` shows what is still open and gives you the flag.',
  },
  'nd-arp': {
    goal: 'Someone sits between you and your gateway, `10.40.0.1`, and reads along. Make your machine use the real gateway for good. The office equipment is listed in `~/inventory.csv`. `labcheck` shows what is still open and gives you the flag.',
  },
  'web-lfi': {
    goal: 'The shop at `shop.tayri.lab` offers its manuals through `/download?file=stove.txt`. Turn that link into a login on the server and submit the flag in `flag.txt`.',
  },
  'web-cmdi': {
    goal: 'The shop has a forgotten ping tool at `http://shop.tayri.lab/admin/ping`. Turn it into a shell on the server and submit the flag in `/var/www/flag.txt`. Your address is `10.10.14.5`.',
  },
  'privesc-cron': {
    goal: 'You are **deploy** on the web server (password `dragon2025`), without sudo. Something on this machine runs as root every few seconds. Use it to become root and submit the flag.',
  },
  'wifi-survey': {
    goal: 'Look at the Wi-Fi around you, within the permission in `~/scope.txt`. One network of ours hides its name: find it with monitor mode. Another is open to everybody: join it and submit the flag from the page at its `.1` address.',
    must: [3],
  },
  'wifi-handshake': {
    goal: 'You may test `Tayri-Studio`. Record a handshake, crack it with `/usr/share/wordlists/common.txt`, and join the network. The file storage in there shows a flag on its page.',
  },
  'wifi-wps': {
    goal: 'You may test `Tayri-Annex`. Its password is strong, and there is a way around it. Use it, then repair it: log in to the access point with `~/handover.txt`, close the way in, and replace the password with one of 16 characters or more. `labcheck` gives you the flag.',
  },
  'wifi-twin': {
    goal: 'Somebody sends out a false `Tayri-Office`. Name the **room** it is in, from `~/sensors`. Then, on **fleet01** (`ssh ops@fleet01`), make the laptops refuse open networks in `/etc/fleet/wifi.conf`, and give a new password to the person in `~/joins.log` who fell for it. `labcheck` gives you the flag.',
    must: [2],
  },
  'wifi-harden': {
    goal: 'Repair both networks of **ap01** (`ssh ops@ap01`, files in `/etc/hostapd`). The office network needs modern encryption and a good password, but every device in `~/devices.csv` has to keep working. Guests must reach neither the company nor each other. `labcheck` shows what is still open and gives you the flag.',
  },
  'wifi-jam': {
    goal: 'Somebody is throwing laptops off `Tayri-Office` right now, and has more than that. Make **ap01** and **ap02** ignore the forged messages, find the unknown device, and throw it out for good without locking out the company laptops, which follow **fleet01**. `labcheck` shows what is still open and gives you the flag.',
  },
  'sc-loop': {
    goal: 'Somewhere between `10.10.30.21` and `10.10.30.40` stands a machine that is not an info screen. Write a script that finds all machines that are up and reads their web pages. Submit the flag from the odd one out.',
    must: [2],
  },
  'sc-pin': {
    goal: 'The lock at `http://door.tayri.lab/open?pin=0000` takes a code with four digits, and half of it is in `~/note.txt`. After ten wrong codes it stops listening for two seconds. Write a script that opens it, and submit the flag.',
  },
  'sc-tickets': {
    goal: '`http://files.tayri.lab/export` hands out a file in pieces, and with each piece the ticket for the next, as in `/export?ticket=...`. A ticket works once. Write a script that collects all pieces, unpack them, and submit the flag.',
  },
  'sc-fleet': {
    goal: 'Root may no longer log in over SSH on the servers in `~/servers.txt` (`ssh ops@NAME`), except on the one in `~/exceptions.txt`, which stays as it is. Write `~/report.csv` with a line `NAME,STATE` for each, where the state is **ok**, **fixed**, **exception** or **offline**. `labcheck` gives you the flag.',
  },
  'sc-guard': {
    goal: 'On **web01** (`ssh ops@web01`), write `~/guard.sh`. It reads `/var/log/auth.log` and blocks every address with five or more failed logins in the firewall, except those in `~/allow.txt`. `labcheck` also runs it on another night with another list, and gives you the flag.',
  },
  'sc-watch': {
    goal: 'Somebody keeps changing the website in `/var/www/site` on **web01** (`ssh ops@web01`). Write `/usr/local/bin/watch.sh`. It puts back what differs from `/srv/golden`, and moves files that do not belong there to `/srv/quarantine`. Let cron start it. `labcheck` gives you the flag.',
    must: [2],
  },
  'ph-inbox': {
    goal: 'Nine forwarded messages are in `~/inbox`. Some are phishing and some are genuine. Decide about every one with `report NUMBER` or `keep NUMBER`, without a single mistake. The partners of the company are in `~/contacts.txt`. `labcheck` gives you the flag.',
  },
  'ph-trace': {
    goal: 'Message 1 in `~/inbox` pretends to come from Rhea. Find the address it really came in from, and block it on **mx1** (`ssh ops@mx1`) in `/etc/postfix/client_access.cidr`. Everybody else must still get through. Our real servers are in `~/servers.txt`. `labcheck` gives you the flag.',
  },
  'ph-auth': {
    goal: 'Anybody can send mail as `tayri.lab`. On **ns1** (`ssh ops@ns1`), repair the records in `/etc/bind/db.tayri.lab`: only the senders in `~/senders.txt` may pass SPF, all others must fail, and DMARC has to ask for it to be enforced. `labcheck` gives you the flag.',
  },
  'ph-link': {
    goal: 'Follow the link in `~/inbox/1.eml` without giving away who received it. The page at the end shows its real face only to browsers. Submit the flag from the comment in it, and name the colleague in `~/proxy.log` who sent a password there.',
    must: [4],
  },
  'ph-invoice': {
    goal: 'The last message in `~/inbox` asks for a payment to a new account. It passes every check and is still a fraud. Name the phone number you would call to check it, and set every payment to that account in `~/payments.csv` to **hold**. Change nothing else. `labcheck` gives you the flag.',
    must: [3],
  },
  'ph-wave': {
    goal: 'A phishing wave is landing in the mailboxes on **mail01** (`ssh ops@mail01`) right now, and one mailbox is already in the hands of the attacker. Stop the wave, remove every copy from `/var/mail` and nothing else, and throw the attacker out for good. `labcheck` shows what is still open and gives you the flag.',
  },
  'mw-triage': {
    goal: "Five downloaded programs are in `~/samples`, and the makers' hashes are in `~/vendors.sha256`. Make sure that none of them can be started, find the one that was changed, and name the machine in `~/inventory.csv` that has the same program. Submit the flag from its texts.",
    must: [0, 4],
  },
  'mw-cage': {
    goal: 'Find out what `~/samples/parcel-label` does, in the virtual machine `cage` (`ssh user@cage`, controlled with `virsh`). Nothing may reach the office network, the sample must not run on your bench, and in the end the cage has to be as clean as before. Its message home, with the flag, lands in `~/fakenet.log`.',
  },
  'mw-macro': {
    goal: 'The macro in `~/case/offer.docm` fetches orders from a server and decodes them. A colleague saved them as `~/case/note.dat`. Read the macro, decode the orders into a file in your home folder, and submit the flag in them.',
  },
  'mw-packed': {
    goal: 'One of the programs in `~/samples` is packed, and somebody has broken the unpacker on purpose. Open it, and write both hashes and every server it calls home into `~/iocs.txt`, with nothing harmless among them. `labcheck` gives you the flag.',
  },
  'mw-yara': {
    goal: 'Write a YARA rule that finds every file in `~/family` and nothing in `~/clean`. Then clean `/srv/share` with it, without losing a harmless file. `labcheck` also tries the rule on files you have never seen, and gives you the flag.',
  },
  'mw-outbreak': {
    goal: 'A worm is going through the office. You have a sample in `~/samples/tallow` and a `cage` to run it in. Find what makes it stop, and arrange that for the whole company on **ns1** (`ssh ops@ns1`). Then bring back `/srv/office/payroll.csv` on **files01** (`ssh ops@files01`). `~/notes.txt` helps, and `labcheck` gives you the flag.',
  },
  'pt-key': {
    goal: 'The website at `shop.tayri.lab` still has an old folder that should be gone. Use what is in it to read `customers.csv` in the home folder of **deploy**. Then type `defend`, and stop your own attack on **web01** (`ssh ops@web01`). The key of the nightly build has to keep working. `replay` plays your attack back, and `labcheck` gives you the flag.',
  },
  'pt-session': {
    goal: 'The administrator of `shop.tayri.lab` reads new reviews every few seconds, and the shop prints them as they were written. Get the customer export on `/admin` without a password. Your address is `10.10.14.5`. Then type `defend`, and stop your own attack on **web01** (`ssh ops@web01`). Sessions are kept in `/var/lib/php/sessions`. `replay` plays your attack back, and `labcheck` gives you the flag.',
  },
  'pt-jump': {
    goal: 'The leaked login **deploy** with **dragon2025** still works on `shop.tayri.lab`. Use it to read the payroll in `/srv/payroll` on a machine behind it. Then type `defend`. On **files01**, SSH may only come from your console, `10.10.20.5`, and port 873 must stay open for web01, `10.10.20.20`. The leaked password must be worthless. `replay` plays your attack back, and `labcheck` gives you the flag.',
  },
  'pt-backdoor': {
    goal: 'Become root on `shop.tayri.lab` through the ping tool at `/admin/ping`, read `/root/vault/cards.csv`, and leave at least two ways back in. Use one of them to read the file again. Then type `defend`, close the hole on **web01** (`ssh ops@web01`) and remove every trace of yourself. The key of the office stays. `replay` plays your attack back, and `labcheck` gives you the flag.',
    must: [4],
  },
  'for-image': {
    goal: 'A USB stick is plugged in, and `~/case/label.txt` describes it. Without changing one byte of it, make an identical copy in your home folder, open only the copy, read-only, and submit the flag from the handover note. `labcheck` shows what would not hold up in court.',
    must: [1, 2, 5],
  },
  'for-deleted': {
    goal: 'Someone cleaned up a sales laptop. In `~/case/laptop.dd`, partition at sector 2048, recover the internal price list, and find the letter it was sent with. The file system no longer knows where that letter was. Submit the flag in it.',
    must: [1],
  },
  'for-photo': {
    goal: 'One file in `~/case/shared` is not a photo, and another hides something behind its last byte. Find out whose camera took the picture of the warehouse gate, using `~/case/staff`, and submit the flag from the hidden plan.',
  },
  'for-memory': {
    goal: 'The memory of an infected computer is in `~/case/ws12.mem`. Find the program that only pretends to belong to Windows, take its memory out of the image, and submit the flag it was sending away.',
    must: [4],
  },
  'for-timeline': {
    goal: 'Someone was in **web01** at night. Its disk is `~/case/web01.dd`, partition at sector 2048. Fill in the four blanks in `~/case/report.txt`. `labcheck` compares them with the evidence and gives you the flag.',
    must: [5],
  },
  'def-ransom': {
    goal: 'Something is locking the files on **files01** (`ssh ops@files01`) right now. Cut the source off from your console, then restore `/srv/share` from a backup in `/backup` that you have checked. `labcheck` shows what is still open and gives you the flag.',
  },
  'def-persist': {
    goal: 'An intruder left four ways back into **web01** (`ssh ops@web01`). Find and remove all of them, and keep your own access. `labcheck` shows what is still open and gives you the flag.',
  },
};
export function goalOf(m) {
  const g = m.goal || GOALS[m.id]?.goal || m.brief.split('\n\n')[0];
  return typeof g === 'function' ? g(m) : g;
}
export function mustOf(m) {
  return m.must || GOALS[m.id]?.must || [];
}

/* Experts may take any route, so for them only the last step and the `must` steps count. */
export function progressOf(m, level, done) {
  if (level !== 'expert') {
    const left = m.steps.map((_, i) => i).filter((i) => !done(i));
    return { won: !left.length, left };
  }
  const need = [...new Set([...mustOf(m), m.steps.length - 1])];
  const left = need.filter((i) => !done(i));
  return { won: !left.length, left, flagOnly: left.length > 0 && done(m.steps.length - 1) };
}

/* commands named in a how-to, for the beginner's "commands in this step" list */
export function commandsIn(hint, MAN) {
  const seen = new Set();
  for (const m of String(hint || '').matchAll(
    /(?<=^|[|;`:(]\s*|&&\s*|\bthen:?\s+|\bsudo\s+)([a-z][a-z0-9-]*)(?=\s|$|`|,|;)/g,
  ))
    if (MAN[m[1]]) seen.add(m[1]);
  return [...seen];
}
