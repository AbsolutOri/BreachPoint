/* Seeded random numbers: the same seed always gives the same puzzle. */
export function seedOf(s) {
  let h = 2166136261;
  for (const ch of String(s)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export class Rng {
  constructor(seed) {
    this.a = seedOf(seed);
  }
  next() {
    let t = (this.a = (this.a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a, b) {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  pick(a) {
    return a[this.int(0, a.length - 1)];
  }
  shuffle(a) {
    const o = [...a];
    for (let i = o.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [o[i], o[j]] = [o[j], o[i]];
    }
    return o;
  }
  some(a, n) {
    return this.shuffle(a).slice(0, n);
  }
}
