import { byId, findTerms } from './match.js';
import { COMMAND_ENTRIES } from './commands.js';
import { hintCommands } from './explain.js';

/* Glossary links per hint: one line per mission, one group per step, "$x" is a command. Unlisted missions use the words of the hint. */
const MAP = {
  'term-1': '$pwd $ls path, $cat, $cd path $cat, hidden-file $ls home-folder, flag $submit',
  'term-2': '$wc log, $grep http-status, $awk $sort $uniq pipe, $cat flag',
  'term-perms':
    'permissions $ls, $chmod permissions, ssh-key $ssh permissions, $chmod ssh-key, ssh-key $ssh, permissions $chmod $cat',
  'net-address':
    'ip-address $ip network-interface, gateway $ip routing-table, $ping icmp gateway, arp mac-address $ip, subnet cidr gateway $ip, $curl http',
  'net-ports': 'port loopback $ss, open-port $nc, open-port $nmap firewall, port-scan $nmap, banner $nc',
  'pkt-handshake':
    'handshake $tcpdump $nc, tcp-flags open-port $tcpdump, open-port firewall $tcpdump, open-port tcp-flags $tcpdump, http-header $tcpdump $curl',
  'recon-1': 'ping-sweep $nmap cidr, port-scan $nmap banner, bind open-port $nmap, html $curl',
  'def-harden':
    'sshd-config $ssh $sudo, root $sed sshd-config, ssh-key $sed brute-force, $systemctl service, default-deny $ufw firewall, hardening $cat',
  'term-services':
    'process pid $top, $kill pid, service $systemctl, $systemctl service, port $ss loopback, $curl loopback',
  'term-crypto': 'encoding $base64, hash integrity $sha256sum, encryption $openssl symmetric, decryption $openssl',
  'recon-dns': 'dns-record $dig, zone-transfer $dig, dns-record reconnaissance, $gobuster wordlist, $curl backup',
  'def-brute':
    'brute-force log $grep $uniq, fail2ban $sed, $systemctl fail2ban, $fail2ban-client fail2ban, ssh-key sshd-config $sed, $labcheck hardening',
  'net-subnet':
    'cidr subnet $ipcalc, subnet $ipcalc, broadcast subnet, cidr subnet, subnet cidr $ip $ipcalc, $ip cidr, $curl',
  'net-dns':
    'dns-record $dig, dns-record $dig, reverse-dns $dig, $curl dns, $getent hosts-file $dig, hosts-file $sed, $curl hosts-file',
  'pkt-cleartext':
    'pcap $tcpdump packet, http $tcpdump ip-address, plaintext sniffing $tcpdump, https tls $tshark, session cookie $curl',
  'nd-firewall':
    'attack-surface $nmap, firewall $ufw, rule-order $ufw, rule-order $ufw least-privilege, least-privilege $ufw, $labcheck firewall',
  'web-sqli':
    'sql-injection $curl sql, sql-injection http-status $curl, union-select hash $curl, cracking $john md5, cookie session $curl',
  'creds-1': 'port-scan $nmap ssh-protocol, brute-force $hydra wordlist, $ssh credentials, foothold $cat',
  'def-hunt':
    'siem brute-force detection-rule, breach siem, privilege-escalation persistence backdoor, firewall $ufw, $sudo $cat',
  'web-lfi':
    'parameter $curl, lfi etc-passwd $curl, etc-passwd account, lfi config-file $curl, credential-stuffing $ssh, $cat flag',
  'def-ransom':
    'ransomware siem, containment $isolate, ransomware $ls, backup integrity $sha256sum, $cp $rm backup, $labcheck',
  'net-route':
    'hop $traceroute router, routing-table $traceroute, routing-table $ip, routing-table $ip, $traceroute hop, $curl',
  'net-trouble':
    'network-interface osi $ip, gateway $ip $ping, routing-table $ip $ping, gateway routing-table $ip, dns resolv-conf $tee, $curl osi',
  'pkt-scan':
    'port-scan tcp-flags $tcpdump, port-scan $tcpdump $wc, open-port tcp-flags $tcpdump, http $tshark, exfiltration $tcpdump',
  'nd-segment':
    'segmentation $nc, default-deny $ufw router, segmentation $ufw, least-privilege $ufw, default-deny $ufw, segmentation $nc, $labcheck segmentation',
  'privesc-1': 'sudoers $sudo, privilege-escalation $find, root $cat',
  'def-webfix':
    'sql-injection union-select $curl, config-file $ssh, prepared-statement escaping idor command-injection $sed, $systemctl config-file, sql-injection prepared-statement, $cat',
  'web-cmdi':
    'parameter $curl, command-injection $id, reverse-shell $nc, reverse-shell command-injection $bash, service-account $cat',
  'privesc-cron': 'cron $cat, permissions cron $ls, suid $chmod redirect-output, suid $ls, suid $bash, root $cat',
  'def-persist':
    'backdoor $ss socket, $kill persistence, persistence cron $pkill, uid $awk $userdel, ssh-key persistence $sed, $labcheck persistence',
  'pkt-beacon':
    'pcap $tshark, beacon $tcpdump, beacon $tcpdump, beacon containment, dns-tunnel $tshark, dns-tunnel hexadecimal $xxd',
  'for-image':
    '$lsblk evidence, write-protection $blockdev, disk-image $dd, hash integrity $sha256sum, partition sector $mmls, $mount write-protection partition, evidence $labcheck',
  'for-deleted':
    'deleted-file $fls, inode $icat, inode $istat, inode $istat deleted-file, carving $foremost magic-bytes, $strings, $strings flag',
  'for-photo':
    'magic-bytes $file, $unzip magic-bytes, metadata $exiftool, metadata $exiftool, $unzip magic-bytes, $unzip $cat',
  'for-memory':
    'process-tree $vol memory-image, fileless encoding $base64 $iconv, process-tree $vol pid, memory-image $vol socket, memory-image $vol, $strings memory-image',
  'for-timeline':
    'timeline $fls $mactime, timeline web-shell $grep, web-shell $icat log, timestomping timeline $istat, deleted-file $icat $fls, evidence $nano $labcheck, $labcheck',
  'wifi-survey':
    '$nmcli ssid bssid, wep $nmcli, monitor-mode $airmon-ng, $airodump-ng ssid, $nmcli monitor-mode, $ip $curl',
  'wifi-handshake':
    'monitor-mode $airodump-ng, $airodump-ng deauth $aireplay-ng, $aircrack-ng wifi-handshake wordlist, $nmcli $airmon-ng, $nmap $curl',
  'wifi-wps': '$wash wps, wps brute-force, $reaver wps, $nmcli $ssh, wps $sed $systemctl, $labcheck wps',
  'wifi-twin':
    'evil-twin bssid $grep, evil-twin $grep, wifi $grep, evil-twin log $grep, evil-twin $sed $passwd, $labcheck evil-twin',
  'wifi-harden': 'wpa3, wpa3 pmf $nano $systemctl, wps $sed wpa2, segmentation $sed access-point, $labcheck hardening',
  'wifi-jam':
    'deauth $tail bssid, pmf $sed $systemctl, mac-address $hostapd_cli, wpa2 $sed $systemctl, $labcheck incident-response',
  'sc-loop': 'loop $for, $for $ping, script $nano $if, shell-variable $curl script, flag $submit',
  'sc-pin': 'http $curl, rate-limit http-status $for, condition $while $sleep, rate-limit brute-force, flag $submit',
  'sc-tickets': 'token $curl, shell-variable $cut $grep, $while loop $if, encoding $base64, flag $submit',
  'sc-fleet': 'loop $ssh $for, $grep $ssh, condition $if $sed, script redirect-output, $labcheck loop',
  'sc-guard': 'log $uniq $grep, allowlist $cat, $read condition $ufw, $labcheck allowlist',
  'sc-watch': 'loop $cmp, script condition $cp, cron $tee, $labcheck shell-variable',
  'mw-triage':
    'static-analysis permissions $chmod, integrity $sha256sum hash, static-analysis $strings ip-address, imports $nm, ioc hash $grep, $strings $grep',
  'mw-cage':
    'virtual-machine $virsh, snapshot $virsh, dynamic-analysis system-call $strace $scp, $strace dynamic-analysis, persistence $strace $grep, ioc dns $cat, snapshot $virsh, $grep',
  'mw-macro': 'macro $olevba, obfuscation $rev macro, hex $xxd, xor $xortool-xor, static-analysis $cat, $grep',
  'mw-packed':
    'entropy packer $ent, packer $upx $xxd, $sed $upx packer, static-analysis $strings, ioc $sha256sum $strings false-positive, $labcheck ioc',
  'mw-yara':
    'infection-marker $strings $uniq, yara-rule $yara $sed, false-positive yara-rule magic-bytes, $yara $rm yara-rule, $labcheck yara-rule',
  'mw-outbreak':
    'dynamic-analysis $strace virtual-machine, kill-switch dynamic-analysis, sinkhole kill-switch $tee $systemctl, xor $xortool-xor $scp, $xortool-xor ransomware, $labcheck incident-response',
  'ph-inbox':
    'lookalike-domain domain $grep, url lookalike-domain $grep, phishing social-engineering $inbox $report, $labcheck phishing',
  'ph-trace':
    'email-header $grep, received-line mail-server $head, received-line ip-address $grep, $whois, received-line $grep, mail-server $tee $systemctl, $labcheck received-line',
  'ph-auth':
    'spf $dig dns-record, spf $dig cidr, spf received-line $ipcalc, dmarc spf $grep, spf $sed $systemctl, dmarc $sed $dig, $labcheck dmarc',
  'ph-link': 'url encoding $base64, redirect $curl, user-agent $curl, html $curl, http proxy $grep, $curl html',
  'ph-invoice':
    'dmarc dkim $grep, email-header $whois $grep, bec $grep, bec social-engineering, $sed bec, $labcheck bec',
  'ph-wave':
    'received-line $grep, mail-server containment $tee, $grep $rm phishing, log credentials $grep, revocation $passwd $pkill, forwarding-rule persistence $rm, $labcheck incident-response',
  'pt-key':
    '$gobuster wordlist $curl, ssh-key $curl $chmod, ssh-key $ssh, $defend purple-team, $grep log http-status, $rm $replay, revocation ssh-key $sed, $labcheck purple-team',
  'pt-session':
    'escaping html $curl, $python3 http, xss cookie $curl, cookie $curl, $defend purple-team, log http $grep, escaping xss $sed, revocation cookie $rm, $labcheck purple-team',
  'pt-jump':
    'credentials $ssh, $ls $cat, lateral-movement ssh-key $ssh, $defend purple-team, log lateral-movement $grep, segmentation least-privilege $ufw, $replay purple-team, revocation $passwd, $labcheck purple-team',
  'pt-backdoor':
    'command-injection sudoers $curl, ssh-key $tee command-injection, root $ssh, backdoor persistence $useradd, backdoor $ssh $sudo, $defend purple-team, log sudoers $grep, sudoers $sed $systemctl, persistence backdoor $userdel, $labcheck purple-team',
  'nd-arp':
    'mitm $traceroute hop, arp-spoofing mac-address $ip, arp-spoofing $tcpdump, mac-address arp, arp $ip, $traceroute mitm, $labcheck arp-spoofing',
};
export const HINTS = Object.fromEntries(
  Object.entries(MAP).map(([id, s]) => [
    id,
    s.split(',').map((g) =>
      g
        .trim()
        .split(' ')
        .map((x) => x.replace('$', 'cmd:')),
    ),
  ]),
);

const isCommand = (
  (names) => (n) =>
    names.has(n)
)(new Set(COMMAND_ENTRIES.map((e) => e.title)));
const SUPPORT = new Set(['cmd:cat', 'cmd:exit', 'cmd:submit', 'cmd:head', 'cmd:cd', 'flag']);

/* for hints without a line in MAP, such as the campaign: the idea behind a command */
const IDEAS = [
  [/fls .*-d/, 'deleted-file'],
  [/icat |istat /, 'inode'],
  [/foremost /, 'carving'],
  [/blockdev /, 'write-protection'],
  [/\bdd if=/, 'disk-image'],
  [/exiftool /, 'metadata'],
  [/UNION SELECT/i, 'union-select'],
  [/category=bags'/, 'sql-injection'],
  [/john /, 'cracking'],
  [/hydra /, 'brute-force'],
  [/robots\.txt/, 'robots'],
  [/-b "session=/, 'cookie'],
  [/authorized_keys|ssh -i|publickey/, 'ssh-key'],
  [/cron\.d/, 'cron'],
  [/sudoers/, 'sudoers'],
  [/find .* -exec/, 'privilege-escalation'],
  [/nmap -sn/, 'ping-sweep'],
  [/filtered/, 'open-port'],
  [/\btype:|\bip:\d|Watch the alerts/, 'siem'],
  [/user number 0/, 'uid'],
  [/isolate /, 'containment'],
  [/auth\.log/, 'log'],
  [/ls -la/, 'hidden-file'],
  [/> ?~?\//, 'redirect-output'],
  [/usermod -L/, 'account'],
];

/* -> { entries, commands }: what to read about, and the command lines in the hint */
export function forHint(text, { missionId, step } = {}) {
  const commands = hintCommands(text || '', isCommand);
  let ids = HINTS[missionId]?.[step];
  if (!ids) {
    const found = new Set(
      commands
        .flatMap((c) => findTerms(c, { code: true }).map((x) => x.entry.id))
        .filter((id) => id.startsWith('cmd:')),
    );
    for (const [re, id] of IDEAS) if (re.test(text)) found.add(id);
    if (found.size < 2) findTerms(text || '').forEach((x) => found.add(x.entry.id));
    ids = [...found];
    const main = ids.filter((id) => !SUPPORT.has(id));
    ids = (main.length ? main : ids).slice(0, 4);
  }
  return { entries: ids.map((id) => byId.get(id)).filter(Boolean), commands };
}
