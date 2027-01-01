/* Everything the player can choose about the look besides the colors: wallpaper, terminal, frame of the rank card.
   `tier` is the rank that unlocks a thing (0 to 9, see RANKS in src/progress/xp.js), without it the thing is free.
   Saved together in localStorage "bp-looks". The styles are in static/looks.css. */
export const WALLS = [
  { id: 'theme', name: 'Match the theme', about: 'Changes with the colors' },
  { id: 'names', name: 'Tool names', about: 'The BlackArch wall' },
  { id: 'mountains', name: 'Mountains', about: 'A clear night' },
  { id: 'contours', name: 'Contours', about: 'A map without names' },
  { id: 'forest', name: 'Forest', about: 'Fog between the trees' },
  { id: 'dunes', name: 'Dunes', about: 'Low sun' },
  { id: 'skyline', name: 'Blackout', about: 'The lights go out under attack', tier: 2 },
  { id: 'eclipse', name: 'Eclipse', about: 'The corona grows under attack', tier: 5 },
  { id: 'racks', name: 'Server hall', about: 'The lamps turn red under attack', tier: 8 },
  { id: 'hall', name: 'The Arch Knight', about: 'You are one of them now', tier: 9 },
];
export const PROMPTS = [
  { id: 'classic', name: 'Arch' },
  { id: 'short', name: 'Short' },
  { id: 'arrow', name: 'Arrow', tier: 1 },
  { id: 'lines', name: 'Two lines', tier: 4 },
  { id: 'blocks', name: 'Blocks', tier: 7 },
];
export const FRAMES = [
  { id: 'none', name: 'No frame' },
  { id: 'steel', name: 'Steel', tier: 3 },
  { id: 'blades', name: 'Blades', tier: 6 },
  { id: 'wings', name: 'Wings', tier: 9 },
];
export const FONTS = [
  { id: 'jetbrains', name: 'JetBrains Mono', css: "'JetBrains Mono'" },
  { id: 'plex', name: 'Plex Mono', css: "'Plex Mono'" },
  { id: 'iosevka', name: 'Iosevka', css: "'Iosevka'" },
  { id: 'vt323', name: 'VT323', css: "'VT323'" },
];
export const CURSORS = [
  { id: 'bar', name: 'Line' },
  { id: 'block', name: 'Block' },
  { id: 'underscore', name: 'Underline' },
];
const SETS = { wall: WALLS, prompt: PROMPTS, frame: FRAMES, font: FONTS, cursor: CURSORS };
const KIND = { wall: 'wallpaper', prompt: 'prompt', frame: 'card frame' };
export const LOCK_AFTER = [0, 5, 10, 20]; // minutes, 0 is never

const KEY = 'bp-looks',
  DEF = {
    wall: 'theme',
    prompt: 'classic',
    frame: 'none',
    font: 'jetbrains',
    cursor: 'bar',
    blink: true,
    crt: false,
    glass: false,
    lock: 10,
  };
/* a damaged or foreign save falls back to the default, one setting at a time */
const clean = (v) => {
  const out = { ...DEF };
  for (const k of Object.keys(DEF)) {
    const ok = SETS[k]
      ? SETS[k].some((x) => x.id === v?.[k])
      : k === 'lock'
        ? LOCK_AFTER.includes(v?.lock)
        : typeof v?.[k] === 'boolean';
    if (ok) out[k] = v[k];
  }
  return out;
};
let saved = { ...DEF },
  tier = 0;
try {
  saved = clean(JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {
  /* storage unavailable or damaged: use the defaults */
}

export const isOpen = (item) => (item.tier || 0) <= tier;
/* what is in use now: a reward of a rank that is not reached yet counts as the default */
export function looks() {
  const now = { ...saved };
  for (const [k, list] of Object.entries(SETS)) if (!isOpen(list.find((x) => x.id === now[k]))) now[k] = DEF[k];
  return now;
}
const listeners = new Set();
const apply = () => {
  const now = looks(),
    root = document.documentElement;
  root.style.setProperty('--term-font', FONTS.find((f) => f.id === now.font).css);
  Object.assign(root.dataset, { font: now.font, cursor: now.cursor, blink: now.blink, crt: now.crt, glass: now.glass });
  listeners.forEach((f) => f(now));
};
apply();
/* calls f now and after every change */
export function onLooks(f) {
  listeners.add(f);
  f(looks());
  return () => listeners.delete(f);
}
export function setLook(change) {
  const next = clean({ ...saved, ...change });
  for (const k of Object.keys(change))
    if (SETS[k] && !isOpen(SETS[k].find((x) => x.id === next[k]))) next[k] = saved[k];
  saved = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* still applies for this run */
  }
  apply();
}

/* ---------- rank rewards ---------- */
const REWARDS = Object.entries(KIND).flatMap(([kind, what]) =>
  SETS[kind].filter((x) => x.tier).map((x) => ({ ...x, kind, what, full: `${x.name} ${what}` })),
);
export const rewardsOf = (t) => REWARDS.filter((x) => x.tier === t);
/* how many rewards somebody of this rank has */
export const rewardsUpTo = (t) => REWARDS.filter((x) => x.tier <= t).length;
export function setTier(t) {
  if (t === tier) return;
  tier = t;
  apply();
}
