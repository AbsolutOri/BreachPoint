import { md5 as _md5, sha1 as _sha1 } from '@noble/hashes/legacy.js';
import { sha256 as _sha256, sha512 as _sha512 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export const enc = (s) => new TextEncoder().encode(s);
export const md5 = (s) => bytesToHex(_md5(enc(s)));
export const sha1 = (s) => bytesToHex(_sha1(enc(s)));
export const sha256 = (s) => bytesToHex(_sha256(enc(s)));
export const sha512 = (s) => bytesToHex(_sha512(enc(s)));
export const b64e = (s) => btoa(String.fromCharCode(...enc(s)));
export const b64d = (s) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s+/g, '')), (c) => c.charCodeAt(0)));

const col = (n) => (s) => `\x1b[${n}m${s}\x1b[0m`;
export const c = {
  red: col(31),
  green: col(32),
  yellow: col(33),
  blue: col(34),
  magenta: col(35),
  cyan: col(36),
  dim: col(90),
  accent: col(95),
  bold: col(1),
};
/* what the simulated desktop reports about itself; the UI keeps it in step with the color theme */
export const DESKTOP = { theme: 'BlackArch-red' };
export const strip = (s) => s.replace(/\x1b\[\d+m/g, '');

export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m],
  );
export const pad = (s, n) => String(s).padEnd(n);
export const lpad = (s, n) => String(s).padStart(n);
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
export const hms = (t) => {
  const d = new Date(t);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
};
export const syslogDate = (t) => {
  const d = new Date(t);
  return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hms(t)}`;
};
export const lsDate = (t) => {
  const d = new Date(t);
  return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
export const clfDate = (t) => {
  const d = new Date(t);
  return `${p2(d.getDate())}/${MON[d.getMonth()]}/${d.getFullYear()}:${hms(t)} +0000`;
};

export const isIp = (s) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s);
export const net24 = (ip) => ip.split('.').slice(0, 3).join('.');
const ipn = (ip) => ip.split('.').reduce((a, b) => a * 256 + +b, 0);
export const inCidr = (ip, cidr) => {
  if (cidr === 'any') return true;
  const [n, m = '32'] = cidr.split('/');
  if (!isIp(n) || !isIp(ip)) return false;
  const size = 2 ** (32 - +m);
  return Math.floor(ipn(ip) / size) === Math.floor(ipn(n) / size);
};
