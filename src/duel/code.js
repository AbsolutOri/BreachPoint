/* The code one player reads out to the other, for example 7K2M-XQ4D-90TB. It holds the address of the host,
   which of the eight ports it listens on, a secret, and a check so that a typing mistake is noticed at once. */
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const checkOf = (n) => {
  let sum = 7n;
  for (; n; n >>= 5n) sum = (sum * 11n + (n & 31n)) % 31n;
  return sum;
};
export const newSecret = (random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n) => random(1 << 20);

export function makeCode({ address, port, secret }) {
  let n = address.split('.').reduce((a, b) => (a << 8n) | BigInt(b), 0n);
  n = (n << 3n) | BigInt(port);
  n = (n << 20n) | BigInt(secret);
  n = (n << 5n) | checkOf(n);
  let s = '';
  for (let i = 0; i < 12; i++, n >>= 5n) s = LETTERS[Number(n & 31n)] + s;
  return s.match(/.{4}/g).join('-');
}
/* null when it is not a code */
export function readCode(text) {
  const s = String(text).toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (s.length !== 12 || [...s].some((c) => !LETTERS.includes(c))) return null;
  let n = [...s].reduce((a, c) => (a << 5n) | BigInt(LETTERS.indexOf(c)), 0n);
  const check = n & 31n;
  n >>= 5n;
  if (checkOf(n) !== check) return null;
  const secret = Number(n & 0xfffffn),
    port = Number((n >> 20n) & 7n),
    a = Number(n >> 23n);
  return { address: [24, 16, 8, 0].map((k) => (a >>> k) & 255).join('.'), port, secret };
}
