/* One drawing per boss that reacts to the fight.
   state: { fury 0..1, hurt 0..1 (the player was hit), struck 0..1 (the boss was hit), hp 0..1, dead } */
import { calm as still, onFrames } from './motion.js';
const TAU = Math.PI * 2;
const seeded = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/* c: 2d context, W/H size, t seconds, s state, ink(a) and hot(a) colors */
const FORMS = {
  /* dust that circles a light which is not there */
  moth(c, W, H, t, s, ink, hot) {
    const n = 150,
      cx = W / 2,
      cy = H / 2,
      R = Math.min(W * 0.4, H * 1.15);
    for (let i = 0; i < n; i++) {
      const a = seeded(i) * TAU + t * (0.18 + seeded(i + 9) * 0.5) * (1 + s.fury),
        r = R * (0.18 + 0.82 * seeded(i + 3)) * (1 + 0.16 * Math.sin(t * 1.7 + i) + s.struck * 0.9),
        flap = Math.abs(Math.sin(t * (5 + 4 * seeded(i + 5)) + i));
      const x = cx + Math.cos(a) * r,
        y = cy + Math.sin(a * 2 + seeded(i)) * r * 0.34,
        z = 0.7 + 2.1 * seeded(i + 7);
      if (seeded(i + 11) > s.hp + 0.12) continue;
      c.fillStyle = seeded(i + 13) < s.fury * 0.4 ? hot(0.85) : ink(0.16 + 0.5 * seeded(i + 2));
      c.beginPath();
      c.ellipse(x, y, z * 1.9 * (0.25 + flap), z, a, 0, TAU);
      c.fill();
    }
  },
  /* a pulse on a wire, and the gap where it stops */
  blackout(c, W, H, t, s, ink, hot) {
    const y0 = H / 2,
      gap = W * (0.06 + 0.2 * s.fury + 0.12 * s.struck),
      at = W * (0.5 + 0.22 * Math.sin(t * 0.4)),
      beat = (x) => {
        const p = ((x / W) * 5 - t * 0.9) % 1,
          q = p < 0 ? p + 1 : p;
        return q > 0.42 && q < 0.58 ? Math.sin(((q - 0.42) / 0.16) * TAU) * (q > 0.47 && q < 0.53 ? 1 : 0.35) : 0;
      };
    for (let k = 3; k >= 0; k--) {
      c.beginPath();
      let pen = false;
      for (let x = 0; x <= W; x += 2) {
        const d = Math.abs(x - at);
        if (d < gap) {
          pen = false;
          continue;
        }
        const y =
          y0 -
          beat(x - k * 7) * H * 0.34 * s.hp +
          (d < gap * 1.7 ? (seeded(Math.floor(x / 5 + t * 24)) - 0.5) * H * 0.22 * (0.3 + s.fury) : 0);
        pen ? c.lineTo(x, y) : c.moveTo(x, y);
        pen = true;
      }
      c.strokeStyle = k ? ink(0.09) : ink(0.75);
      c.lineWidth = k ? 5 - k : 1.4;
      c.stroke();
    }
    c.fillStyle = hot(0.35 + 0.5 * s.fury);
    for (const g of [at - gap, at + gap]) {
      c.beginPath();
      c.arc(g, y0, 2.4 + 1.6 * Math.abs(Math.sin(t * 9)), 0, TAU);
      c.fill();
    }
  },
  /* somebody talking, very low */
  whisper(c, W, H, t, s, ink, hot) {
    const n = Math.floor(W / 5),
      y0 = H / 2;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * 5,
        u = i / n,
        talk = Math.max(0, Math.sin(u * 9 - t * 1.3) * Math.sin(u * 23 + t * 0.7) + 0.35),
        h =
          (1.5 +
            H *
              0.42 *
              talk *
              Math.sin(Math.PI * u) *
              (0.35 + 0.65 * Math.abs(Math.sin(t * 6 + i * 1.7))) *
              (0.55 + 0.6 * s.fury) *
              s.hp) *
          (1 - s.struck);
      c.fillStyle = s.fury > 0.15 && Math.abs(u - ((t * 0.11) % 1)) < 0.03 ? hot(0.95) : ink(0.14 + 0.6 * talk);
      c.fillRect(x - 1, y0 - h, 2, Math.max(1, h * 2));
    }
  },
  /* a watchman's lamp going round */
  warden(c, W, H, t, s, ink, hot) {
    const cx = W / 2,
      cy = H * 1.08,
      a = -Math.PI / 2 + Math.sin(t * (0.55 + 0.9 * s.fury)) * 1.12,
      wide = 0.1 + 0.05 * s.fury,
      R = Math.hypot(W, H);
    for (let r = 1; r < 9; r++) {
      c.beginPath();
      c.arc(cx, cy, (r * H) / 5.4, Math.PI, TAU);
      c.strokeStyle = ink(0.07 + 0.02 * (r % 2));
      c.lineWidth = 1;
      c.stroke();
    }
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.62),
      col = s.fury > 0.55 ? hot : ink;
    g.addColorStop(0, col(0.5));
    g.addColorStop(1, col(0));
    c.fillStyle = g;
    for (let k = 3; k > 0; k -= 0.25) {
      c.globalAlpha = 0.11 * s.hp;
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, R, a - wide * k, a + wide * k);
      c.closePath();
      c.fill();
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 46; i++) {
      const b = Math.PI + seeded(i) * Math.PI,
        r = H * (0.25 + 1.5 * seeded(i + 4)),
        d = Math.abs((b - (a + TAU)) % TAU),
        lit = Math.max(0, 1 - Math.min(d, TAU - d) * 4);
      c.fillStyle = ink(0.12 + 0.85 * lit);
      c.fillRect(cx + Math.cos(b) * r, cy + Math.sin(b) * r, 2, 2);
    }
  },
  /* a house at night; somebody walks from room to room */
  tenant(c, W, H, t, s, ink, hot) {
    const bw = 13,
      bh = 17,
      gx = 9,
      gy = 9,
      cols = Math.floor((W * 0.86) / (bw + gx)),
      rows = Math.max(2, Math.floor((H * 0.86) / (bh + gy))),
      x0 = (W - cols * (bw + gx) + gx) / 2,
      y0 = (H - rows * (bh + gy) + gy) / 2,
      step = t * (0.8 + 1.4 * s.fury);
    const lit = new Map();
    for (let k = 0; k < 4; k++) {
      if (k / 4 >= s.hp + 0.01) continue;
      const n = Math.floor(step + k * 0.27),
        f = (step + k * 0.27) % 1,
        id = Math.floor(seeded(n * 3 + k * 17) * cols * rows);
      lit.set(id, Math.sin(f * Math.PI));
    }
    for (let i = 0; i < cols * rows; i++) {
      const x = x0 + (i % cols) * (bw + gx),
        y = y0 + Math.floor(i / cols) * (bh + gy),
        v = lit.get(i);
      c.fillStyle = ink(0.05 + 0.05 * seeded(i));
      c.fillRect(x, y, bw, bh);
      if (v) {
        c.fillStyle = (s.fury > 0.4 ? hot : ink)(0.9 * v * (1 - s.struck));
        c.fillRect(x, y, bw, bh);
        if (v > 0.35) {
          c.fillStyle = 'rgba(0,0,0,.72)';
          c.beginPath();
          c.arc(x + bw / 2, y + 7, 2.6, 0, TAU);
          c.fill();
          c.fillRect(x + bw / 2 - 4, y + 10, 8, bh - 10);
        }
      }
    }
  },
  /* something growing along every path it finds */
  rot(c, W, H, t, s, ink, hot) {
    const grow = (x, y, a, len, d, id) => {
      if (d > 6 || len < 3) return;
      const sway = Math.sin(t * 0.7 + id) * 0.09,
        b = a + sway + (seeded(id) - 0.5) * 0.7,
        r = len * (0.75 + 0.25 * Math.sin(t * 0.9 + id * 2)) * (0.45 + 0.55 * s.hp),
        nx = x + Math.cos(b) * r,
        ny = y + Math.sin(b) * r * 0.72;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo((x + nx) / 2 + Math.sin(id) * 5, (y + ny) / 2 + Math.cos(id) * 5, nx, ny);
      c.strokeStyle = seeded(id + 1) < s.fury * 0.5 ? hot(0.75 - d * 0.07) : ink(0.62 - d * 0.085);
      c.lineWidth = Math.max(0.6, 3 - d * 0.45);
      c.stroke();
      if (d > 3) {
        c.fillStyle = ink(0.4);
        c.beginPath();
        c.arc(nx, ny, 1.4, 0, TAU);
        c.fill();
      }
      const L = len * (0.82 - s.struck * 0.25);
      grow(nx, ny, b - 0.5, L, d + 1, id * 2 + 1);
      grow(nx, ny, b + 0.46, L, d + 1, id * 2 + 2);
    };
    const L = Math.min(W * 0.13, H * 0.52);
    for (let k = 0; k < 4; k++)
      grow(W * (0.5 + (k - 1.5) * 0.09), H / 2, k < 2 ? Math.PI + (k - 0.5) * 0.8 : (k - 2.5) * 0.8, L, 1, k * 101 + 5);
  },
  /* one signal, and a second one beside it that is almost the same */
  mirage(c, W, H, t, s, ink, hot) {
    const y = H * 0.78,
      gap = W * (0.1 + 0.05 * Math.sin(t * 0.35) + 0.1 * s.struck),
      R = Math.min(W * 0.34, H * 1.05);
    for (const [k, x] of [
      [0, W / 2 - gap],
      [1, W / 2 + gap],
    ]) {
      const color = k ? hot : ink,
        here = k ? s.hp : 1;
      for (let i = 0; i < 7; i++) {
        const u = (((i / 7 + t * (0.09 + 0.07 * s.fury * k)) % 1) + 1) % 1,
          a = (k ? 0.35 + 0.6 * s.fury : 0.6) * (1 - u) * here;
        if (a < 0.02) continue;
        c.beginPath();
        for (let j = 0; j <= 60; j++) {
          const w = Math.PI * (1 + j / 60),
            heat = k ? Math.sin(j * 0.7 + t * 5) * H * (0.012 + 0.03 * s.fury + 0.05 * s.struck) * u : 0,
            px = x + Math.cos(w) * (R * u + heat),
            py = y + Math.sin(w) * (R * u + heat) * 0.72;
          j ? c.lineTo(px, py) : c.moveTo(px, py);
        }
        c.lineWidth = k ? 1.2 : 1.6;
        c.strokeStyle = color(a);
        c.stroke();
      }
      c.fillStyle = color(0.9 * here);
      c.beginPath();
      c.arc(x, y, 3, 0, TAU);
      c.fill();
    }
    /* the ground shimmers */
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      for (let x = 0; x <= W; x += 4) {
        const dy = Math.sin(x * 0.03 + t * (1.2 + i * 0.3) + i * 2) * (1 + i * 0.7) * (1 + s.fury);
        x ? c.lineTo(x, y + 8 + i * 6 + dy) : c.moveTo(x, y + 8 + i * 6 + dy);
      }
      c.lineWidth = 1;
      c.strokeStyle = ink(0.28 - i * 0.045);
      c.stroke();
    }
  },
  /* rows of the same mark, all moving in one step; a few fall out of line when it is hit */
  legion(c, W, H, t, s, ink, hot) {
    const gx = 15,
      gy = 13,
      cols = Math.floor((W * 0.9) / gx),
      rows = Math.max(3, Math.floor((H * 0.84) / gy)),
      x0 = (W - (cols - 1) * gx) / 2,
      y0 = (H - (rows - 1) * gy) / 2,
      pace = t * (0.9 + 1.3 * s.fury),
      beat = Math.max(0, Math.sin((pace % 1) * TAU)) ** 3;
    for (let i = 0; i < cols * rows; i++) {
      if (seeded(i + 3) > s.hp + 0.08) continue;
      const col = i % cols,
        row = Math.floor(i / cols),
        wave = Math.sin(col * 0.34 + row * 0.5 - pace * 2.1),
        lost = seeded(i + 21) < 0.5 * s.struck,
        x = x0 + col * gx + (lost ? (seeded(i) - 0.5) * 26 * s.struck : 0),
        y = y0 + row * gy - beat * 3.4 + (lost ? (seeded(i + 1) - 0.5) * 30 * s.struck : 0),
        tall = 3.2 + 2.4 * beat;
      c.strokeStyle = (seeded(i + 8) < s.fury * 0.35 ? hot : ink)(0.24 + 0.3 * Math.max(0, wave) + 0.3 * beat);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x - 3, y + tall / 2);
      c.lineTo(x, y - tall / 2);
      c.lineTo(x + 3, y + tall / 2);
      c.stroke();
    }
  },
  /* a voice: waves that run together into one line, and small lights that drift towards it */
  siren(c, W, H, t, s, ink, hot) {
    const mid = H / 2,
      tall = H * (0.16 + 0.2 * s.fury + 0.12 * s.struck);
    for (let k = 0; k < 9; k++) {
      const off = (k - 4) / 4,
        loud = k === 4 ? 1 : 0.5 - Math.abs(off) * 0.3;
      if (k !== 4 && seeded(k + 3) > s.hp + 0.1) continue;
      c.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const u = x / W,
          near = Math.sin(u * Math.PI) ** 2,
          y =
            mid +
            near *
              tall *
              (Math.sin(u * 13 - t * (1.5 + s.fury) + off * 1.7) * 0.7 + Math.sin(u * 29 + t * 1.1 + off * 3) * 0.3) *
              (1 - Math.abs(off) * 0.35) +
            off * H * 0.3 * (1 - near);
        x ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.lineWidth = k === 4 ? 1.8 : 1;
      c.strokeStyle = k === 4 && s.fury > 0.3 ? hot(0.95) : ink(loud);
      c.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const u = (((t * (0.03 + 0.04 * seeded(i)) * (1 + s.fury) + seeded(i + 5)) % 1) + 1) % 1,
        side = i % 2 ? 1 : -1,
        x = W / 2 + side * W * 0.5 * (1 - u),
        y = mid + (seeded(i + 9) - 0.5) * H * 0.9 * (1 - u);
      c.fillStyle = (u > 0.8 ? hot : ink)(0.75 * Math.sin(u * Math.PI));
      c.beginPath();
      c.arc(x, y, 1.5, 0, TAU);
      c.fill();
    }
  },
  /* rings from two places: what you send out, and the same thing coming back a moment later */
  echo(c, W, H, t, s, ink, hot) {
    const d = W * (0.1 + 0.03 * Math.sin(t * 0.3)),
      R = Math.min(W * 0.34, H * 0.95),
      n = 7;
    for (const side of [-1, 1])
      for (let k = 0; k < n; k++) {
        const late = side > 0 ? 0.13 * (1 - s.fury * 0.7) : 0,
          u = (((t * (0.09 + 0.05 * s.fury) - late + k / n) % 1) + 1) % 1,
          r = R * u * (1 + 0.25 * s.struck),
          a = (1 - u) * (0.15 + 0.6 * Math.min(1, u * 5)),
          gaps = side > 0 ? 1 - s.hp : 0;
        for (let q = 0; q < 24; q++) {
          if (seeded(q + k * 31) < gaps * 0.85) continue;
          const from = (q / 24) * TAU;
          c.beginPath();
          c.arc(W / 2 + side * d, H / 2, Math.max(0.5, r), from, from + TAU / 24 + 0.01);
          c.lineWidth = 1 + 1.6 * (1 - u);
          c.strokeStyle = side > 0 && s.fury > 0.15 ? hot(a) : ink(a * (side > 0 ? 0.6 : 1));
          c.stroke();
        }
      }
    for (const side of [-1, 1]) {
      c.fillStyle = side > 0 ? hot(0.35 + 0.6 * s.fury) : ink(0.9);
      c.beginPath();
      c.arc(W / 2 + side * d, H / 2, 2.6 + 1.2 * Math.abs(Math.sin(t * 2 - (side > 0 ? 0.8 : 0))), 0, TAU);
      c.fill();
    }
  },
  /* a row of masks that all look the same. Behind one of them something moves, and then it is behind another */
  mimic(c, W, H, t, s, ink, hot) {
    const n = 11,
      step = Math.min(W / (n + 1), H * 0.5),
      r = step * 0.36,
      slot = Math.floor(t * (0.35 + 0.9 * s.fury)),
      at = Math.floor(seeded(slot + 3) * n);
    for (let i = 0; i < n; i++) {
      const on = i === at,
        x = W / 2 + (i - (n - 1) / 2) * step,
        shake = on ? (seeded(Math.floor(t * 18) + i) - 0.5) * r * (0.16 + 0.5 * s.fury + 0.8 * s.struck) : 0,
        y = H / 2 + Math.sin(t * 0.7 + i * 0.6) * H * 0.03;
      if (!on && seeded(i + 21) > s.hp + 0.25) continue;
      const line = on ? hot(0.9) : ink(0.45);
      c.lineWidth = on ? 1.8 : 1.1;
      c.strokeStyle = line;
      c.beginPath();
      c.moveTo(x - r + shake, y - r);
      c.quadraticCurveTo(x, y - r * 1.5, x + r + shake, y - r);
      c.quadraticCurveTo(x + r * 1.05, y + r * 0.7, x + shake * 0.6, y + r * 1.5);
      c.quadraticCurveTo(x - r * 1.05, y + r * 0.7, x - r + shake, y - r);
      c.stroke();
      c.fillStyle = line;
      for (const side of [-1, 1]) {
        const blink = on ? 1 : Math.abs(Math.sin(t * 0.5 + i * 2.1)) > 0.05 ? 0.55 : 0.1;
        c.beginPath();
        c.ellipse(x + side * r * 0.42 + shake, y - r * 0.25, r * 0.2, r * 0.13 * blink + 0.3, side * 0.25, 0, TAU);
        c.fill();
      }
      c.beginPath();
      c.moveTo(x - r * 0.4 + shake, y + r * 0.55);
      c.quadraticCurveTo(x + shake, y + r * (on ? 1 + 0.3 * s.fury : 0.55), x + r * 0.4 + shake, y + r * 0.55);
      c.stroke();
    }
  },
  /* a sheet of paper that burns from the edge, and what rises from it */
  ash(c, W, H, t, s, ink, hot) {
    const w = Math.min(W * 0.5, H * 2.6),
      x0 = (W - w) / 2,
      n = 90,
      edge = 0.18 + 0.6 * (1 - s.hp) + 0.05 * Math.sin(t * 0.5) + 0.12 * s.hurt,
      y = (u) =>
        H *
        (0.98 -
          (1 - edge) * 0.72 +
          0.07 * Math.sin(u * 11 + t * 0.35) +
          0.045 * Math.sin(u * 29 - t * 0.6) +
          0.02 * Math.sin(u * 71 + t));
    c.beginPath();
    c.moveTo(x0, H);
    for (let i = 0; i <= n; i++) c.lineTo(x0 + (w * i) / n, y(i / n));
    c.lineTo(x0 + w, H);
    c.closePath();
    c.fillStyle = ink(0.07);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = ink(0.2);
    for (let k = 0; k < 9; k++) {
      const ly = H * (0.3 + k * 0.085);
      c.fillRect(x0 + w * 0.08, ly, w * (0.5 + 0.34 * seeded(k + 2)), 1.6);
    }
    c.restore();
    for (const [lw, a] of [
      [7, 0.07],
      [3, 0.16],
      [1.2, 0.8],
    ]) {
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        i ? c.lineTo(x0 + w * u, y(u)) : c.moveTo(x0, y(0));
      }
      c.lineWidth = lw;
      c.strokeStyle = (s.fury > 0.1 ? hot : ink)(a * (0.45 + 0.55 * s.fury) * (0.4 + 0.6 * s.hp));
      c.stroke();
    }
    const m = 110;
    for (let i = 0; i < m; i++) {
      const life = (t * (0.07 + 0.1 * seeded(i)) * (1 + 0.8 * s.fury) + seeded(i + 40)) % 1,
        u = seeded(i + 80),
        px = x0 + w * u + Math.sin(t * 0.8 + i) * 16 * life + (seeded(i + 6) - 0.5) * W * 0.35 * life,
        py = y(u) - life * H * 0.95 - s.struck * 30 * seeded(i),
        live = Math.sin(Math.PI * Math.min(1, life * 1.15));
      if (live <= 0 || seeded(i + 11) > 0.35 + s.fury * 0.65) continue;
      c.save();
      c.translate(px, py);
      c.rotate(t * (seeded(i) - 0.5) * 3 + i);
      c.fillStyle =
        life < 0.22 && seeded(i + 3) < 0.35 + s.fury * 0.4 ? hot(0.9 * live) : ink(0.42 * live * (1 - life * 0.5));
      const z = 1 + 2.4 * seeded(i + 21);
      c.fillRect(-z, -z * 0.4, z * 2, z * 0.8);
      c.restore();
    }
  },
};

const rgb = (v) => {
  const m = v.trim().match(/^#(..)(..)(..)$/);
  return m ? m.slice(1).map((x) => parseInt(x, 16)) : [233, 233, 236];
};
export class Presence {
  /* dark: for scenes that stay black and white in every theme */
  constructor(id, { dark = false, still: frozen = false } = {}) {
    this.id = id;
    this.dark = dark;
    this.frozen = frozen;
    this.node = document.createElement('canvas');
    this.node.className = 'presence';
    this.node.setAttribute('aria-hidden', 'true');
    this.s = { fury: 0.15, hurt: 0, struck: 0, hp: 1, dead: false };
    this.to = { fury: 0.15, hp: 1 };
    this.t = 3 + seeded(id.length) * 5;
    this.fit = new ResizeObserver(() => this.size());
    this.fit.observe(this.node);
    this.theme = new MutationObserver(() => {
      this.pal = null;
      this.draw();
    });
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    if (!frozen && !still()) this.halt = onFrames(this.node, (dt) => this.step(dt));
  }
  size() {
    const r = this.node.getBoundingClientRect(),
      d = Math.min(2, devicePixelRatio || 1);
    if (!r.width) return;
    this.W = this.node.clientWidth;
    this.H = this.node.clientHeight;
    this.node.width = this.W * d;
    this.node.height = this.H * d;
    this.node.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
    this.draw();
  }
  step(dt) {
    const s = this.s,
      k = Math.min(1, dt * 2.5);
    s.fury += (this.to.fury - s.fury) * k;
    s.hp += (this.to.hp - s.hp) * k;
    s.hurt = Math.max(0, s.hurt - dt * 1.4);
    s.struck = Math.max(0, s.struck - dt * 0.9);
    this.t += dt * (1 + s.hurt * 2);
    this.draw();
  }
  draw() {
    if (!this.W) return;
    const c = this.node.getContext('2d');
    if (!this.pal) {
      const v = getComputedStyle(document.documentElement);
      this.pal = this.dark
        ? [
            [236, 236, 240],
            [220, 30, 50],
          ]
        : [rgb(v.getPropertyValue('--ink')), rgb(v.getPropertyValue('--red'))];
    }
    const [a, b] = this.pal,
      s = still() ? { ...this.s, ...this.to } : this.s;
    c.clearRect(0, 0, this.W, this.H);
    c.save();
    FORMS[this.id]?.(
      c,
      this.W,
      this.H,
      this.t,
      { ...s, fury: Math.min(1, s.fury + s.hurt * 0.6) },
      (x) => `rgba(${a},${x})`,
      (x) => `rgba(${b},${x})`,
    );
    c.restore();
  }
  mood(fury, hp) {
    this.to = { fury, hp };
    if (still()) this.draw();
    return this;
  }
  hurt() {
    this.s.hurt = 1;
  }
  struck() {
    this.s.struck = 1;
  }
  dispose() {
    this.halt?.();
    this.fit.disconnect();
    this.theme.disconnect();
  }
}
