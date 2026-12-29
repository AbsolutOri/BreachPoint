import { h } from './dom.js';
import { play } from './sound.js';
import { calm } from './motion.js';

/* Animates the original artwork (static/knight.webp) by bending a mesh, so every pixel stays as drawn.
   const k = new Knight({ width: 420 }); parent.append(k.node); k.enter(); k.pose({ look: 1 }); k.dispose(); */

const W = 760,
  H = 737,
  COLS = 24,
  ROWS = 23,
  CX = 383;
const SHOULDER = [
  [262, 238],
  [504, 238],
];
const EYES = [
    [371, 221],
    [398, 221],
  ],
  CORE = [388, 310];
const PAD = 0.2; // room around the art for spread wings
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let art = null;
function loadArt() {
  art ||= new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = 'knight.webp';
  });
  return art;
}

/* rest mesh: vertices with their bend weights, and the cells that hold any art */
let mesh = null;
function buildMesh(img) {
  if (mesh) return mesh;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, W, H).data;
  const verts = [],
    cells = [],
    cw = W / COLS,
    ch = H / ROWS;
  for (let r = 0; r <= ROWS; r++)
    for (let q = 0; q <= COLS; q++) {
      const x = q * cw,
        y = r * ch,
        side = x < CX ? 0 : 1,
        s = side ? 1 : -1,
        [px0, py0] = SHOULDER[side];
      const out = Math.abs(x - CX);
      const dx = (x - px0) * s,
        dy = y - py0; // dx grows away from the body on both sides
      const ang = Math.atan2(dy, Math.max(dx, -20)); // -PI/2 up, 0 outward, PI/2 down
      verts.push({
        x,
        y,
        side,
        s,
        arm: smooth(88, 140, out),
        low: smooth(-0.35, 1.15, ang),
        up: 1 - smooth(-0.9, 0.1, ang),
        head: Math.exp(-(((x - 385) / 62) ** 2) - ((y - 205) / 58) ** 2),
        chest: smooth(700, 260, y),
      });
    }
  for (let r = 0; r < ROWS; r++)
    for (let q = 0; q < COLS; q++) {
      let any = false;
      for (let y = Math.floor(r * ch); y < Math.min(H, (r + 1) * ch + 1) && !any; y += 2)
        for (let x = Math.floor(q * cw); x < Math.min(W, (q + 1) * cw + 1); x += 2)
          if (px[(y * W + x) * 4 + 3] > 4) {
            any = true;
            break;
          }
      if (any) {
        const a = r * (COLS + 1) + q;
        cells.push([a, a + 1, a + COLS + 1, a + COLS + 2]);
      }
    }
  return (mesh = { verts, cells });
}

/* Draws the mesh with WebGL to keep up with fast screens. Without WebGL, make() returns null and the knight runs at 30 fps. */
class MeshGL {
  static make(img, { verts, cells }) {
    try {
      const canvas = document.createElement('canvas'),
        gl = canvas.getContext('webgl', {
          alpha: true,
          premultipliedAlpha: true,
          antialias: true,
          depth: false,
          failIfMajorPerformanceCaveat: true,
        });
      if (!gl) return null;
      const part = (type, src) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, src);
          gl.compileShader(s);
          return s;
        },
        p = gl.createProgram();
      gl.attachShader(
        p,
        part(
          gl.VERTEX_SHADER,
          'attribute vec2 a,t;uniform vec2 s;varying vec2 v;void main(){v=t;gl_Position=vec4(a.x/s.x*2.-1.,1.-a.y/s.y*2.,0,1);}',
        ),
      );
      gl.attachShader(
        p,
        part(
          gl.FRAGMENT_SHADER,
          'precision mediump float;varying vec2 v;uniform sampler2D m;void main(){gl_FragColor=texture2D(m,v);}',
        ),
      );
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      gl.useProgram(p);
      const fill = (name, data, how) => {
        const at = gl.getAttribLocation(p, name),
          b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, data, how);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        return b;
      };
      fill('t', new Float32Array(verts.flatMap((v) => [v.x / W, v.y / H])), gl.STATIC_DRAW);
      const pts = new Float32Array(verts.length * 2),
        spots = fill('a', pts, gl.DYNAMIC_DRAW),
        idx = new Uint16Array(cells.flatMap(([a, b, d, e]) => [a, b, d, e, d, b]));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      return Object.assign(new MeshGL(), {
        canvas,
        gl,
        pts,
        spots,
        n: idx.length,
        size: gl.getUniformLocation(p, 's'),
      });
    } catch {
      return null;
    }
  }
  draw(P, w, h) {
    const { gl, canvas, pts } = this;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    P.forEach(([x, y], i) => {
      pts[i * 2] = x;
      pts[i * 2 + 1] = y;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spots);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, pts);
    gl.uniform2f(this.size, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, this.n, gl.UNSIGNED_SHORT, 0);
    return true;
  }
  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const REST = { spread: 0, left: 0, right: 0, look: 0, lit: 1, eyes: 1, core: 0.45, rise: 0, alpha: 1 };

export class Knight {
  constructor({ width = 420, fps = 30 } = {}) {
    this.cur = { ...REST, lit: 0, eyes: 0, core: 0, alpha: 0 };
    this.goal = { ...this.cur };
    this.speaking = false;
    this.kick = 0;
    this.sheen = -1;
    this.t0 = performance.now();
    this.last = 0;
    this.gap = 1000 / fps - 2;
    this.subs = new Set();
    this.canvas = h('canvas', { class: 'knight-art' });
    this.node = h('div', { class: 'knight', 'aria-hidden': 'true' }, h('div', { class: 'knight-aura' }), this.canvas);
    this.resize(width);
    loadArt().then((img) => {
      if (this.dead) return;
      this.img = img;
      this.mesh = buildMesh(img);
      this.gl = MeshGL.make(img, this.mesh);
      if (this.gl) this.gap = 0;
    });
    const loop = (t) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(loop);
      if (t - this.last < this.gap) return;
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      this.step(dt, (t - this.t0) / 1000);
      this.subs.forEach((f) => f(dt));
    };
    this.raf = requestAnimationFrame(loop);
  }
  resize(width) {
    this.width = width;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const full = 1 + PAD * 2;
    const w = width * full,
      hh = width * (H / W) * full;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(hh * dpr);
    Object.assign(this.canvas.style, {
      width: w + 'px',
      height: hh + 'px',
      left: -width * PAD + 'px',
      top: -width * (H / W) * PAD + 'px',
    });
    Object.assign(this.node.style, { width: width + 'px', height: width * (H / W) + 'px' });
  }
  onFrame(f) {
    this.subs.add(f);
    return () => this.subs.delete(f);
  }
  /* ease towards a pose: spread (wings), left / right (raise that blade), look (-1..1), lit, eyes, core */
  pose(p) {
    Object.assign(this.goal, p);
    return this;
  }
  /* eyes open in the dark first, then the light finds the armour */
  enter() {
    this.pose({ alpha: 1, eyes: 1 });
    setTimeout(
      () => {
        if (this.dead) return;
        this.pose({ lit: 1, core: 0.45 });
        this.flare();
        play('blade');
      },
      calm() ? 0 : 1100,
    );
    return this;
  }
  leave() {
    return this.pose({ alpha: 0, eyes: 0, lit: 0 });
  }
  flare(n = 1) {
    if (!calm()) {
      this.kick = n;
      this.sheen = 0;
    }
    return this;
  }
  speak(on) {
    this.speaking = on;
    return this;
  }
  step(dt, t) {
    const c = this.cur,
      k = 1 - Math.exp(-dt * 4.2);
    for (const n in this.goal) c[n] += (this.goal[n] - c[n]) * k;
    this.kick *= Math.exp(-dt * 1.9);
    if (this.sheen >= 0) {
      this.sheen += dt / 1.3;
      if (this.sheen > 1.2) this.sheen = -1;
    }
    if (this.img && this.mesh) this.draw(calm() ? 0 : t);
  }
  draw(t) {
    const g = this.canvas.getContext('2d'),
      c = this.cur,
      { verts, cells } = this.mesh;
    const S = this.canvas.width / (W * (1 + PAD * 2)),
      ox = W * PAD * S,
      oy = H * PAD * S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (c.alpha < 0.01) return;
    const breath = Math.sin(t * 1.25),
      slow = Math.sin(t * 0.7 + 1);
    const spread = c.spread * 0.16 + this.kick * 0.17 + breath * 0.014,
      raise = [c.left, c.right];
    const bend = (v) => {
      let { x, y } = v;
      const [px, py] = SHOULDER[v.side];
      // both sides turn outward and up; blades travel further than wings, so the fan opens
      const a =
        v.arm *
        (spread * (0.45 + 0.55 * v.low) + raise[v.side] * 0.34 * v.low + slow * 0.012 * v.low + breath * 0.01 * v.up) *
        -v.s;
      if (a) {
        const dx = x - px,
          dy = y - py,
          co = Math.cos(a),
          si = Math.sin(a);
        x = px + dx * co - dy * si;
        y = py + dx * si + dy * co;
      }
      x += v.head * c.look * 6;
      y += v.head * (Math.abs(c.look) * 1.5);
      y -= v.chest * (breath * 2.6 + this.kick * 7);
      return [x * S + ox, y * S + oy];
    };
    const P = verts.map(bend);
    g.globalAlpha = Math.min(1, c.alpha);
    if (this.gl?.gl.isContextLost()) {
      this.gl = null;
      this.gap = 31;
    }
    if (this.gl?.draw(P, this.canvas.width, this.canvas.height)) g.drawImage(this.gl.canvas, 0, 0);
    else
      for (const [a, b, d, e] of cells) {
        this.tri(g, verts, P, a, b, d);
        this.tri(g, verts, P, e, d, b);
      }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    // light only where there is armour
    g.globalCompositeOperation = 'source-atop';
    if (c.lit < 0.99) {
      g.fillStyle = `rgba(0,0,0,${1 - c.lit})`;
      g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (this.sheen >= 0) {
      const y = (this.sheen * 1.5 - 0.25) * this.canvas.height,
        r = this.canvas.height * 0.16;
      const gr = g.createLinearGradient(0, y - r, r * 0.8, y + r);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, `rgba(255,255,255,${0.3 * c.lit})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    // fade the legs out after the mesh is drawn, so overlapping edges never show through
    const y1 = oy + H * S,
      fade = g.createLinearGradient(0, y1 - H * 0.24 * S, 0, y1 - H * 0.02 * S);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = fade;
    g.fillRect(0, y1 - H * 0.24 * S, this.canvas.width, this.canvas.height);
    const at = ([x, y]) => {
      const q = Math.round(x / (W / COLS)),
        r = Math.round(y / (H / ROWS)),
        v = verts[r * (COLS + 1) + q],
        p = P[r * (COLS + 1) + q];
      return [p[0] + (x - v.x) * S, p[1] + (y - v.y) * S];
    };
    const glow = (p, r, o) => {
      const [x, y] = at(p),
        R = r * S,
        gr = g.createRadialGradient(x, y, 0, x, y, R);
      gr.addColorStop(0, `rgba(255,255,255,${o})`);
      gr.addColorStop(0.35, `rgba(255,255,255,${o * 0.32})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x - R, y - R, R * 2, R * 2);
    };
    const talk = this.speaking ? 0.5 + 0.5 * Math.sin(t * 9) * Math.sin(t * 5.3) : 0;
    g.globalCompositeOperation = 'source-atop';
    glow(CORE, 95, Math.min(1, c.core * (0.5 + 0.12 * breath) + talk * 0.28 + this.kick * 0.3));
    g.globalCompositeOperation = 'lighter';
    const blink = t % 6.1 < 0.12 ? 0.1 : 1;
    for (const e of EYES) {
      glow(e, 5, Math.min(1, c.eyes * blink));
      glow(e, 20 + this.kick * 16, Math.min(1, c.eyes * blink * (0.34 + talk * 0.2 + this.kick * 0.5)));
    }
  }
  tri(g, V, P, i, j, k) {
    const [x0, y0] = P[i],
      [x1, y1] = P[j],
      [x2, y2] = P[k],
      a = V[i],
      b = V[j],
      c = V[k];
    const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    const m11 = ((x1 - x0) * (c.y - a.y) - (x2 - x0) * (b.y - a.y)) / det,
      m21 = ((x2 - x0) * (b.x - a.x) - (x1 - x0) * (c.x - a.x)) / det;
    const m12 = ((y1 - y0) * (c.y - a.y) - (y2 - y0) * (b.y - a.y)) / det,
      m22 = ((y2 - y0) * (b.x - a.x) - (y1 - y0) * (c.x - a.x)) / det;
    // grow the clip a little so neighbouring triangles leave no hairline
    const mx = (x0 + x1 + x2) / 3,
      my = (y0 + y1 + y2) / 3,
      grow = (x, y) => {
        const dx = x - mx,
          dy = y - my,
          l = Math.hypot(dx, dy) || 1;
        return [x + (dx / l) * 1.1, y + (dy / l) * 1.1];
      };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.moveTo(...grow(x0, y0));
    g.lineTo(...grow(x1, y1));
    g.lineTo(...grow(x2, y2));
    g.closePath();
    g.clip();
    g.setTransform(m11, m12, m21, m22, x0 - m11 * a.x - m21 * a.y, y0 - m12 * a.x - m22 * a.y);
    const sx = Math.max(0, Math.min(a.x, b.x, c.x) - 3),
      sy = Math.max(0, Math.min(a.y, b.y, c.y) - 3),
      sw = Math.min(W - sx, W / COLS + 6),
      sh = Math.min(H - sy, H / ROWS + 6);
    g.drawImage(this.img, sx, sy, sw, sh, sx, sy, sw, sh);
    g.restore();
  }
  dispose() {
    this.dead = true;
    this.gl?.dispose();
    this.gl = null;
    cancelAnimationFrame(this.raf);
    this.subs.clear();
    this.node.remove();
  }
}

/* Types a line into `node` letter by letter. The full line keeps its final size from
   the start, so the plate never jumps. Returns { done, finish }. */
export function typeLine(node, html, { cps = 58, onEnd } = {}) {
  node.innerHTML = html;
  const marks = [];
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walk.nextNode()) texts.push(walk.currentNode);
  for (const t of texts) {
    const f = document.createDocumentFragment();
    for (const word of t.textContent.split(/(\s+)/)) {
      if (/^\s*$/.test(word)) {
        f.append(word);
        continue;
      }
      const w = h('span', { class: 'tw' });
      for (const ch of word) {
        const s = h('span', { class: 'tc' }, ch);
        marks.push(s);
        w.append(s);
      }
      f.append(w);
    }
    t.replaceWith(f);
  }
  let i = 0,
    over = false,
    id;
  const finish = () => {
    if (over) return;
    over = true;
    clearInterval(id);
    marks.forEach((m) => m.classList.add('on'));
    onEnd?.();
  };
  if (calm()) {
    finish();
    return {
      finish,
      stop() {},
      get done() {
        return over;
      },
    };
  }
  const start = performance.now();
  id = setInterval(() => {
    const n = Math.min(marks.length, Math.floor(((performance.now() - start) / 1000) * cps));
    while (i < n) marks[i++].classList.add('on');
    if (i >= marks.length) finish();
  }, 33);
  return {
    finish,
    stop() {
      over = true;
      clearInterval(id);
    },
    get done() {
      return over;
    },
  };
}

/* Full-screen scene: the knight speaks `lines` one at a time.
   Resolves 'done' after the last line, or 'skip'. opts: { lines, go, skip, kicker } */
export function briefing({ lines, go = 'Continue', skip = 'Skip', kicker = '' }) {
  return new Promise((resolve) => {
    const width = () => Math.min(620, innerWidth * 0.5, (innerHeight - 190) * 0.98);
    const k = new Knight({ width: width() }),
      text = h('p', { class: 'kb-text', 'aria-live': 'polite' });
    const next = h('button', { class: 'kbtn main', onclick: () => step() }),
      quit = h('button', { class: 'kbtn', onclick: () => end('skip') }, skip);
    const root = h(
      'div',
      { class: 'kbrief', role: 'dialog', 'aria-label': 'Arch Knight' },
      h('div', { class: 'kb-stage' }, k.node),
      h(
        'div',
        { class: 'kb-foot' },
        h('div', { class: 'kname' }, 'Arch Knight', kicker && h('span', {}, kicker)),
        text,
        h('div', { class: 'kb-btns' }, quit, next),
      ),
    );
    let i = -1,
      line = null,
      over = false;
    const step = () => {
      if (line && !line.done) return line.finish();
      if (++i >= lines.length) return end('done');
      next.textContent = i === lines.length - 1 ? go : 'Continue';
      k.speak(true);
      if (i) {
        k.flare(0.5);
        play('say');
      }
      line = typeLine(text, lines[i], { onEnd: () => k.speak(false) });
    };
    const fit = () => k.resize(width());
    // keys stay in the scene: Enter or Space moves on through the focused button, Tab swaps between the two
    const keys = (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') {
        e.preventDefault();
        (document.activeElement === next ? quit : next).focus();
      } else if (e.key === 'Escape') end('skip');
      else if (!root.contains(document.activeElement)) next.focus();
    };
    const end = (how) => {
      if (over) return;
      over = true;
      line?.stop();
      k.speak(false).leave();
      root.classList.add('out');
      removeEventListener('keydown', keys, true);
      removeEventListener('resize', fit);
      setTimeout(() => {
        k.dispose();
        root.remove();
      }, 600);
      resolve(how);
    };
    addEventListener('keydown', keys, true);
    addEventListener('resize', fit);
    document.body.append(root);
    k.pose({ spread: 0.25 }).enter();
    setTimeout(
      () => {
        if (over) return;
        root.classList.add('on');
        step();
        next.focus();
      },
      calm() ? 0 : 1500,
    );
  });
}
