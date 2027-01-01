/* The wallpapers: 1600x900 drawings in SVG, tinted by --sc1..--sc5 and --glow of the theme.
   Parts with the classes lit, led and corona react to an attack, see static/looks.css. */
let uid = 0;
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const n1 = (v) => v.toFixed(1);
const layer = (pts, k, extra = '') =>
  `<path d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}L1600 900L0 900Z" style="fill:var(--sc${k})${extra}"/>`;

/* jagged ridge by midpoint displacement */
function ridge(seed, y0, rough, peaks) {
  const r = rng(seed);
  let pts = peaks.map(([x, y]) => [x, y0 - y]);
  for (let d = 0, amp = rough; d < 5; d++, amp *= 0.52) {
    pts = pts.flatMap((p, i) => {
      const q = pts[i + 1];
      return q ? [p, [(p[0] + q[0]) / 2 + (r() - 0.5) * amp * 0.5, (p[1] + q[1]) / 2 + (r() - 0.5) * amp]] : [p];
    });
  }
  return pts;
}
function mountains() {
  const r = rng(77);
  let stars = '';
  for (let i = 0; i < 110; i++)
    stars += `<circle cx="${n1(r() * 1600)}" cy="${n1(r() * r() * 480)}" r="${n1(0.5 + r() * 0.8)}" opacity="${(0.15 + r() * 0.5).toFixed(2)}"/>`;
  return (
    `<g style="fill:var(--sc5)">${stars}</g>` +
    layer(
      ridge(5, 700, 60, [
        [0, 60],
        [180, 170],
        [360, 90],
        [560, 330],
        [760, 120],
        [960, 210],
        [1180, 100],
        [1390, 250],
        [1600, 110],
      ]),
      1,
    ) +
    layer(
      ridge(9, 780, 60, [
        [0, 170],
        [160, 60],
        [420, 130],
        [680, 50],
        [900, 190],
        [1120, 370],
        [1330, 130],
        [1600, 210],
      ]),
      2,
    ) +
    layer(
      ridge(21, 830, 50, [
        [0, 60],
        [250, 200],
        [470, 70],
        [760, 130],
        [1020, 40],
        [1300, 150],
        [1600, 60],
      ]),
      3,
    ) +
    layer(
      ridge(34, 880, 34, [
        [0, 90],
        [330, 40],
        [640, 90],
        [980, 30],
        [1280, 70],
        [1600, 110],
      ]),
      4,
    )
  );
}
/* one summit seen from above; every ring shares the same warp, so lines never cross */
function contours() {
  let out = '';
  for (let i = 1; i <= 34; i++) {
    const pts = [];
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * Math.PI * 2,
        base = 12 + i * 27 + i * i * 0.55;
      const warp =
        1 +
        0.17 * Math.sin(2 * a + 0.6 + i * 0.05) +
        0.09 * Math.sin(3 * a + 1.9 - i * 0.06) +
        0.035 * Math.sin(7 * a + i * 0.11);
      pts.push(`${n1(1130 + Math.cos(a) * base * warp * 1.25)} ${n1(330 + Math.sin(a) * base * warp * 0.85)}`);
    }
    out += `<path d="M${pts.join('L')}Z" style="fill:none;stroke:var(--sc1);stroke-width:${i % 5 ? 0.8 : 1.7}" opacity="${i % 5 ? 0.5 : 0.75}"/>`;
  }
  return out;
}
function forest() {
  const r = rng(43);
  const trees = (k, ground, size, step, roll) => {
    let d = `M0 900L0 ${ground}`;
    for (let x = -10; x < 1600; x += step * (0.55 + r() * 0.8)) {
      const y = ground + Math.sin(x / 210 + k * 2) * roll,
        H = size * (0.55 + r() * 0.75),
        W = H * 0.2,
        tiers = 6;
      d += `L${n1(x - W)} ${n1(y)}`;
      for (let t = 0; t < tiers; t++) {
        const f = 1 - t / tiers,
          g = 1 - (t + 1) / tiers;
        d += `L${n1(x - W * f)} ${n1(y - (H * t) / tiers)}L${n1(x - W * g * 0.62)} ${n1(y - (H * (t + 0.85)) / tiers)}`;
      }
      d += `L${n1(x)} ${n1(y - H * 1.06)}`;
      for (let t = tiers - 1; t >= 0; t--) {
        const f = 1 - t / tiers,
          g = 1 - (t + 1) / tiers;
        d += `L${n1(x + W * g * 0.62)} ${n1(y - (H * (t + 0.85)) / tiers)}L${n1(x + W * f)} ${n1(y - (H * t) / tiers)}`;
      }
      d += `L${n1(x + W)} ${n1(y)}`;
    }
    return `<path d="${d}L1600 900Z" style="fill:var(--sc${k})"/>`;
  };
  return (
    trees(1, 610, 95, 26, 26) + trees(2, 690, 150, 42, 24) + trees(3, 785, 215, 66, 20) + trees(4, 890, 300, 120, 14)
  );
}
function dunes() {
  const wave = (y, parts) =>
    Array.from({ length: 81 }, (_, i) => {
      const x = i * 20;
      return [x, y + parts.reduce((s, [amp, len, ph]) => s + amp * Math.sin(x / len + ph), 0)];
    });
  return (
    '<circle cx="1190" cy="330" r="118" style="fill:var(--sc5)"/>' +
    layer(
      wave(560, [
        [44, 230, 0.4],
        [14, 90, 1],
      ]),
      1,
    ) +
    layer(
      wave(650, [
        [50, 280, 2.6],
        [12, 110, 0],
      ]),
      2,
    ) +
    layer(
      wave(745, [
        [42, 250, 4.6],
        [14, 120, 2],
      ]),
      3,
    ) +
    layer(
      wave(830, [
        [34, 300, 1.2],
        [10, 130, 3],
      ]),
      4,
    )
  );
}

/* A city at night. The windows go out one group after the other while an attack is running. */
function skyline() {
  const r = rng(61),
    id = 'sk' + ++uid;
  const row = (k, ground, tall, wide, light) => {
    let d = `M-20 900L-20 ${ground}`,
      panes = ['', '', ''];
    for (let x = -20; x < 1610;) {
      const w = wide * (0.55 + r() * 0.9),
        mid = 1 - Math.abs((x + w / 2 - 560) / 1300),
        top = ground - tall * (0.25 + r() * r() * 0.95) * mid,
        cap = r(),
        in1 = w * 0.22;
      d += `L${n1(x)} ${n1(top)}`;
      if (cap < 0.22 && w > 40)
        d += `L${n1(x + in1)} ${n1(top)}L${n1(x + in1)} ${n1(top - 20)}L${n1(x + w / 2 - 1)} ${n1(top - 20)}L${n1(x + w / 2 - 1)} ${n1(top - 78)}L${n1(x + w / 2 + 1)} ${n1(top - 78)}L${n1(x + w / 2 + 1)} ${n1(top - 20)}L${n1(x + w - in1)} ${n1(top - 20)}L${n1(x + w - in1)} ${n1(top)}`;
      else if (cap < 0.36) d += `L${n1(x + w)} ${n1(top - w * 0.3)}`;
      else if (cap < 0.5)
        d += `L${n1(x + w * 0.62)} ${n1(top)}L${n1(x + w * 0.62)} ${n1(top - 12)}L${n1(x + w * 0.86)} ${n1(top - 12)}L${n1(x + w * 0.86)} ${n1(top)}`;
      d += `L${n1(x + w)} ${n1(top)}`;
      if (light)
        for (let y = top + 12; y < ground + 40; y += 11)
          for (let u = x + 7; u < x + w - 8; u += 9)
            if (r() < light) panes[Math.floor(r() * 3)] += `M${n1(u)} ${n1(y)}h3.4v5h-3.4z`;
      d += `L${n1(x + w)} ${ground}`;
      x += w + (r() < 0.25 ? 6 + r() * 16 : 0);
      d += `L${n1(x)} ${ground}`;
    }
    return (
      `<path d="${d}L1620 900Z" style="fill:var(--sc${k})"/>` +
      `<path d="${d}L1620 900Z" fill="url(#${id})" opacity="${light ? 0.8 : 0.6}"/>` +
      panes.map((p, i) => `<path class="lit l${i}" d="${p}" style="fill:var(--pane)"/>`).join('')
    );
  };
  const shade = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sc4);stop-opacity:.1"/><stop offset="1" style="stop-color:var(--sc4)"/></linearGradient></defs>`;
  return (
    shade +
    row(1, 640, 330, 62, 0) +
    row(2, 720, 400, 84, 0.035) +
    row(3, 800, 380, 112, 0.05) +
    row(4, 905, 210, 190, 0)
  );
}
/* A black sun over a ridge. The corona grows when something is wrong. */
function eclipse() {
  const r = rng(19),
    id = 'ec' + ++uid,
    X = 1060,
    Y = 330,
    R = 138;
  let rays = '';
  for (let i = 0; i < 64; i++) {
    const a = r() * Math.PI * 2,
      far = R * (1.35 + r() * 0.5 + 1.5 * r() * Math.cos(a - 0.35) ** 4),
      half = 0.05 + r() * 0.13,
      at = (q, k) => `${n1(X + Math.cos(q) * k)} ${n1(Y + Math.sin(q) * k)}`;
    rays += `M${at(a - half, R * 0.7)}Q${at(a - half * 0.2, R * 1.2)} ${at(a + 0.02, far)}Q${at(a + half * 0.3, R * 1.2)} ${at(a + half, R * 0.7)}Z`;
  }
  const stop = (at, v) => `<stop offset="${at}" style="stop-color:rgb(var(--glow));stop-opacity:${v}"/>`;
  return (
    `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${X}" cy="${Y}" r="560">${stop(0.2, 0.62)}${stop(0.32, 0.3)}${stop(0.55, 0.1)}${stop(1, 0)}</radialGradient></defs>` +
    `<circle cx="${X}" cy="${Y}" r="560" fill="url(#${id})"/>` +
    `<g class="corona" style="transform-origin:${X}px ${Y}px"><path d="${rays}" fill="url(#${id})" style="filter:blur(7px)"/></g>` +
    `<circle cx="${X}" cy="${Y}" r="${R}" style="fill:var(--sun,#050506);stroke:var(--sc5);stroke-width:1.2;stroke-opacity:.6"/>` +
    layer(
      ridge(13, 770, 70, [
        [0, 130],
        [260, 60],
        [520, 190],
        [820, 70],
        [1100, 40],
        [1360, 170],
        [1600, 90],
      ]),
      2,
    ) +
    layer(
      ridge(27, 850, 50, [
        [0, 50],
        [300, 150],
        [620, 50],
        [980, 120],
        [1280, 30],
        [1600, 130],
      ]),
      4,
    )
  );
}
/* A corridor of server racks that runs to a far light. The lamps turn red while an attack is running. */
function racks() {
  const r = rng(88),
    id = 'rk' + ++uid,
    X = 800,
    Y = 400,
    F = 520;
  const at = (x, y, z) => `${n1(X + (x * F) / z)} ${n1(Y + (y * F) / z)}`,
    quad = (a, b, c, d) => `M${at(...a)}L${at(...b)}L${at(...c)}L${at(...d)}Z`;
  const side = 1.25,
    roof = -1.5,
    floor = 1.25;
  let out =
      `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${X}" cy="${Y}" r="420"><stop offset="0" style="stop-color:var(--sc5);stop-opacity:.55"/><stop offset=".25" style="stop-color:rgb(var(--glow));stop-opacity:.24"/><stop offset="1" style="stop-color:rgb(var(--glow));stop-opacity:0"/></radialGradient></defs>` +
      `<rect width="1600" height="900" style="fill:var(--sc4)"/>`,
    lamps = ['', '', ''],
    seams = '';
  for (let i = 13; i >= 0; i--) {
    const z = 0.78 + i * 0.62,
      z2 = z + 0.56,
      near = Math.max(0, 1 - i / 11);
    for (const s of [-1, 1]) {
      const x = side * s;
      out += `<path d="${quad([x, roof, z], [x, roof, z2], [x, floor, z2], [x, floor, z])}" style="fill:color-mix(in srgb,var(--sc4) ${Math.round(near * 88)}%,var(--sc1))"/>`;
      for (let u = 0; u < 19; u++) {
        const y = roof + 0.14 + u * 0.138;
        seams += `M${at(x, y, z + 0.04)}L${at(x, y, z2 - 0.04)}`;
        for (let k = 0; k < 9; k++) {
          if (r() > 0.3) continue;
          const a = z + 0.09 + k * 0.022;
          lamps[Math.floor(r() * 3)] += quad(
            [x, y + 0.05, a],
            [x, y + 0.05, a + 0.01],
            [x, y + 0.061, a + 0.01],
            [x, y + 0.061, a],
          );
        }
      }
    }
  }
  let tiles = '';
  for (let i = 0; i < 26; i++) tiles += `M${at(-side, floor, 0.6 + i * 0.34)}L${at(side, floor, 0.6 + i * 0.34)}`;
  for (const x of [-0.625, 0, 0.625]) tiles += `M${at(x, floor, 0.6)}L${at(x, floor, 9)}`;
  let trays = '';
  for (const x of [-0.7, -0.5, 0.5, 0.7]) trays += `M${at(x, roof, 0.5)}L${at(x, roof, 9)}`;
  for (let i = 0; i < 20; i++)
    for (const s of [-1, 1]) trays += `M${at(0.5 * s, roof, 0.55 + i * 0.4)}L${at(0.7 * s, roof, 0.55 + i * 0.4)}`;
  return (
    out +
    `<path d="${seams}" style="fill:none;stroke:var(--sc5);stroke-width:.7" opacity=".1"/>` +
    `<path d="${tiles}${trays}" style="fill:none;stroke:var(--sc5);stroke-width:1" opacity=".13"/>` +
    lamps.map((d, i) => `<path class="led l${i}" d="${d}"/>`).join('') +
    `<circle cx="${X}" cy="${Y}" r="420" fill="url(#${id})"/>`
  );
}
/* The Arch Knight himself, in the light that falls in from above. The artwork is never recolored. */
function hall() {
  const id = 'kn' + ++uid,
    r = rng(52);
  let beams = '';
  for (const [x, w, o] of [
    [560, 90, 0.1],
    [700, 210, 0.14],
    [930, 120, 0.1],
    [1060, 60, 0.07],
  ])
    beams += `<path d="M${x} -10h${w}L${n1(x + w * 1.9 - 120 + r() * 60)} 900H${n1(x - w * 0.9 - 100)}Z" fill="url(#${id}b)" opacity="${o * 4}"/>`;
  return (
    `<defs><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sc5);stop-opacity:.34"/><stop offset="1" style="stop-color:var(--sc5);stop-opacity:0"/></linearGradient>` +
    `<radialGradient id="${id}h"><stop offset="0" style="stop-color:rgb(var(--glow));stop-opacity:.42"/><stop offset="1" style="stop-color:rgb(var(--glow));stop-opacity:0"/></radialGradient>` +
    `<linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--sc4);stop-opacity:0"/><stop offset=".55" style="stop-color:var(--sc4);stop-opacity:.93"/><stop offset="1" style="stop-color:var(--sc4)"/></linearGradient></defs>` +
    `<ellipse class="corona" style="transform-origin:800px 400px" cx="800" cy="400" rx="640" ry="470" fill="url(#${id}h)"/>${beams}` +
    `<image href="brand.webp" x="386" y="60" width="828" height="778"/>` +
    `<rect y="520" width="1600" height="380" fill="url(#${id}f)"/>`
  );
}

const SCENES = { mountains, contours, forest, dunes, skyline, eclipse, racks, hall };
export const drawScene = (name) =>
  SCENES[name]
    ? `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENES[name]()}</svg>`
    : '';
