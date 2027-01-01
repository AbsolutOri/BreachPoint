import { h } from './dom.js';
import { drawScene } from './scenes.js';
import { getTheme, onTheme } from './theme.js';
import { looks, onLooks } from './looks.js';
import { calm, move, onFrames, EASE } from './motion.js';
import { onTension } from './sound.js';

export const OF_THEME = {
  crimson: 'names',
  archblue: 'mountains',
  graphite: 'contours',
  evergreen: 'forest',
  daylight: 'dunes',
};
export const wallNow = () => (looks().wall === 'theme' ? OF_THEME[getTheme()] : looks().wall);

const TOOLS =
  'nmap masscan rustscan hydra medusa john hashcat sqlmap gobuster ffuf dirb feroxbuster wfuzz nikto wpscan nuclei amass subfinder theharvester recon-ng maltego netcat socat tcpdump wireshark tshark ettercap bettercap responder mitm6 impacket crackmapexec evil-winrm mimikatz bloodhound kerbrute enum4linux smbclient smbmap ldapsearch snmpwalk dnsrecon dnsenum fierce whatweb httpx katana hakrawler arjun dalfox xsstrike commix tplmap jwt-tool hashid hash-identifier cewl crunch cupp aircrack-ng reaver wifite kismet bully hcxdumptool macchanger proxychains tor sshuttle chisel ligolo frp msfconsole msfvenom searchsploit exploitdb empire covenant sliver havoc villain pwncat radare2 ghidra gdb pwndbg ltrace strace binwalk volatility autopsy foremost steghide exiftool openvas nessus nexpose lynis chkrootkit rkhunter clamav yara snort suricata zeek fail2ban ufw iptables nftables wireguard hping3 scapy mitmproxy burpsuite zaproxy sqlninja beef setoolkit gophish king-phisher'.split(
    ' ',
  );
/* some of the names are elements of their own, so that they can light up */
function toolWall() {
  const box = h('div', { class: 'names' }),
    hot = [];
  let text = '';
  for (let i = 0; i < 90; i++) {
    let wide = 0;
    for (let n = 0; wide < 260 && n < 18; n++) {
      const name = TOOLS[(i * 7 + n * 13) % TOOLS.length],
        rest = `  ${520 + ((i * 29 + n * 101) % 480)})  `;
      wide += name.length + rest.length;
      if ((i * 5 + n * 3) % 8) text += name + rest;
      else {
        const b = h('b', {}, name);
        box.append(text, b);
        hot.push(b);
        text = rest;
      }
    }
    text += '\n';
  }
  box.append(text);
  return { box, hot };
}

/* a soft cloud that repeats without a seam, in one color */
function cloud(color, W = 256, H = 128) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'),
    d = g.createImageData(W, H),
    sum = new Float32Array(W * H);
  for (const [cells, weight] of [
    [4, 0.55],
    [8, 0.28],
    [16, 0.17],
  ]) {
    const rows = cells / 2,
      v = Array.from({ length: cells * rows }, Math.random),
      ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = (x / W) * cells,
          w = (y / H) * rows,
          i = Math.floor(u),
          j = Math.floor(w),
          a = ease(u - i),
          b = ease(w - j),
          at = (p, q) => v[(q % rows) * cells + (p % cells)];
        sum[y * W + x] +=
          weight *
          ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
  }
  for (let i = 0; i < sum.length; i++) {
    d.data.set(color, i * 4);
    /* fades out at the top and the bottom */
    d.data[i * 4 + 3] = Math.max(0, sum[i] - 0.38) * 400 * Math.sin((Math.floor(i / W) / (H - 1)) * Math.PI) ** 1.5;
  }
  g.putImageData(d, 0, 0);
  return c;
}
const numbers = (s) => (s.match(/[\d.]+/g) || [200, 200, 200]).slice(0, 3).map(Number);

/* The desk behind the windows: a wallpaper, drifting mist and ash, and how all of it answers to danger.
   How tense it gets is one number from 0 to 1, the same one that drives the background sound. */
export class Scenery {
  constructor(desk) {
    this.desk = desk;
    this.alarm = this.shown = 0;
    this.scene = h('div', { class: 'scene' });
    const { box, hot } = toolWall();
    this.names = hot;
    this.air = h('canvas', { class: 'air' });
    this.node = h(
      'div',
      { id: 'wall' },
      this.scene,
      h('div', { class: 'moon' }),
      box,
      h('img', { class: 'emblem', src: 'brand.webp', alt: '' }),
      this.air,
      h('div', { class: 'heat' }),
    );
    this.edge = h('div', { id: 'edge', 'aria-hidden': 'true' });
    this.sweep = h('div', { class: 'sweep' });
    this.node.append(this.sweep);
    onTheme(() => this.paint());
    onLooks(() => this.paint());
    onTension((x) => this.feel(x));
    this.flakes = Array.from({ length: 54 }, () => this.flake({}, Math.random()));
    onFrames(this.node, (dt) => this.draw(dt), { budget: 2 });
  }
  paint() {
    const wall = wallNow(),
      key = wall + getTheme();
    if (key === this.key) return;
    this.key = key;
    if (wall !== this.wall) this.scene.innerHTML = drawScene(wall);
    this.wall = wall;
    this.desk.dataset.wall = wall;
    this.tint = null;
  }
  feel(x) {
    this.alarm = x;
    const level = x <= 0 ? 0 : x < 0.34 ? 1 : x < 0.67 ? 2 : 3;
    if (+(this.desk.dataset.alarm || 0) !== level) this.desk.dataset.alarm = level;
  }
  /* the end of an attack: a wave of light when it was won, a dark moment when it was lost */
  settle(won) {
    if (!won) {
      this.node.classList.add('fell');
      clearTimeout(this.rise);
      this.rise = setTimeout(() => this.node.classList.remove('fell'), 3800);
      return;
    }
    move(
      this.sweep,
      [
        { transform: 'scale(.05)', opacity: 0.9 },
        { transform: 'scale(1)', opacity: 0 },
      ],
      { ms: 1900, ease: EASE.out },
    );
  }
  flake(f, x = 0) {
    return Object.assign(f, {
      x: x || Math.random(),
      y: x ? Math.random() : 1.03,
      z: 0.35 + Math.random() * 0.65,
      w: Math.random() * 6.3,
    });
  }
  /* is there anything to see? With solid windows all over it, drawing would be for nobody. */
  bare() {
    const d = document.documentElement.dataset,
      c = document.body.classList;
    return (
      c.contains('locked') ||
      c.contains('photo') ||
      !this.desk.querySelector('.page.on > .win') ||
      (d.glass === 'true' && !!this.desk.querySelector('.page.on .term'))
    );
  }
  draw(dt) {
    if (calm() || (this.look = (this.look || 0) + dt) < 0.04) return; // 25 pictures a second are plenty for mist
    dt = this.look;
    this.look = 0;
    const c = this.air,
      bare = this.bare();
    c.style.visibility = bare ? '' : 'hidden';
    if (!bare) return;
    const W = Math.ceil(this.desk.clientWidth / 2),
      H = Math.ceil(this.desk.clientHeight / 2);
    if (c.width !== W || c.height !== H) Object.assign(c, { width: W, height: H });
    if (!this.tint) {
      const s = getComputedStyle(document.documentElement);
      this.light = s.colorScheme === 'light';
      this.tint = numbers(s.getPropertyValue('--glow'));
      this.soft = cloud(this.light ? [255, 255, 255] : this.tint.map((v) => Math.round(v * 0.55 + 60)));
      this.hard = cloud([200, 20, 34]);
    }
    this.shown += (this.alarm - this.shown) * Math.min(1, dt * 1.4);
    const a = this.shown,
      g = c.getContext('2d');
    this.t = (this.t || 0) + dt * (1 + 3.5 * a);
    g.clearRect(0, 0, W, H);
    const band = (pic, alpha, speed, top, tall) => {
      if (alpha < 0.01) return;
      const w = Math.max(W * 1.25, 600),
        x = -((((this.t * speed) % w) + w) % w);
      g.globalAlpha = alpha;
      for (let i = 0; i < 3; i++) g.drawImage(pic, x + i * w, H * top, w, H * tall);
    };
    const base = this.light ? 0.5 : 0.34;
    band(this.soft, base * (1 - a * 0.6), 5, 0.32, 0.8);
    band(this.soft, base * 0.7 * (1 - a * 0.6), -8, 0.55, 0.65);
    band(this.hard, 0.3 * a, 11, 0.2, 0.85);
    band(this.hard, 0.24 * a, -16, 0.45, 0.75);
    const [r, q, b] = this.light ? [60, 66, 74] : this.tint.map((v) => Math.round(v * 0.5 + 120));
    const many = 20 + Math.round(34 * a);
    for (const f of this.flakes.slice(0, many)) {
      f.y -= dt * (0.012 + 0.05 * a) * f.z;
      f.x += dt * (0.006 + 0.01 * Math.sin(this.t * 0.5 + f.w)) * f.z;
      if (f.y < -0.03 || f.x > 1.03) this.flake(f);
      g.globalAlpha = (0.16 + 0.34 * a) * f.z * (0.6 + 0.4 * Math.sin(this.t * 1.3 + f.w * 3));
      g.fillStyle = a > 0.3 && !this.light ? '#ff9a8c' : `rgb(${r},${q},${b})`;
      const s = f.z * 1.3;
      g.fillRect(f.x * W, f.y * H, s, s);
    }
    g.globalAlpha = 1;
    /* names on the wall light up, a few while it is quiet and many under attack */
    if (this.wall === 'names' && Math.random() < dt * (0.9 + 9 * a)) {
      const n = this.names[Math.floor(Math.random() * this.names.length)];
      n.classList.add('hot');
      setTimeout(() => n.classList.remove('hot'), 900);
    }
  }
}
