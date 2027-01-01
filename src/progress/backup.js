import { sha256 } from '../engine/util.js';

/* The save as one file. It takes every key the app keeps, so a new setting is covered as long as its key starts
   with "bp-". A file is checked completely before anything is written. */
const FORMAT = 1;
const UNDO = 'bp-undo'; // the save as it was before the last restore
const OURS = /^(bp|ch)-[a-z0-9-]+$/;
const LIMIT = 4e6;
/* what the bigger keys must hold; a file with anything else in them is refused */
const SHAPE = {
  'ch-done': 'list',
  'bp-boss-met': 'list',
  'bp-progress': 'object',
  'bp-bosses': 'object',
  'bp-campaign': 'object',
  'bp-levels': 'object',
  'bp-sound': 'object',
  'bp-looks': 'object',
};

const keysOf = (storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => OURS.test(k) && k !== UNDO);
export const snapshot = (storage) =>
  Object.fromEntries(
    keysOf(storage)
      .sort()
      .map((k) => [k, storage.getItem(k)]),
  );
const sum = (data) =>
  sha256(
    JSON.stringify(
      Object.keys(data)
        .sort()
        .map((k) => [k, data[k]]),
    ),
  );
const parse = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
};
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const pack = (data, now) =>
  JSON.stringify({ app: 'Breachpoint', format: FORMAT, made: now.toISOString(), sum: sum(data), data });
export const makeBackup = (storage, now = new Date()) => pack(snapshot(storage), now);

/* { data, made } or { error } with a sentence for the player */
export function readBackup(text) {
  const damaged = { error: 'This backup is damaged, so nothing was changed. Try another copy of it.' };
  if (text.length > LIMIT) return { error: 'This file is too big to be a Breachpoint backup.' };
  const f = parse(text);
  if (!isObject(f) || f.app !== 'Breachpoint')
    return text.includes('"app":"Breachpoint"') ? damaged : { error: 'This is not a Breachpoint backup.' };
  if (f.format > FORMAT)
    return { error: 'This backup comes from a newer Breachpoint. Update the app, then try again.' };
  if (!isObject(f.data) || Object.values(f.data).some((v) => typeof v !== 'string') || f.sum !== sum(f.data))
    return damaged;
  const data = Object.fromEntries(Object.entries(f.data).filter(([k]) => OURS.test(k) && k !== UNDO));
  for (const [k, shape] of Object.entries(SHAPE)) {
    if (!(k in data)) continue;
    const v = parse(data[k]);
    if (!(shape === 'list' ? Array.isArray(v) : isObject(v))) return damaged;
  }
  return Object.keys(data).length ? { data, made: new Date(f.made) } : { error: 'This backup is empty.' };
}

/* what a save is worth, to compare two of them */
export function summary(data) {
  const sizeOf = (v) => (isObject(v) ? Object.keys(v).length : Array.isArray(v) ? new Set(v).size : 0),
    awards = parse(data['bp-progress'] || '')?.awards;
  return {
    missions: sizeOf(parse(data['ch-done'] || '')),
    bosses: sizeOf(parse(data['bp-bosses'] || '')),
    xp: Object.values(isObject(awards) ? awards : {}).reduce((a, b) => a + (+b || 0), 0),
  };
}

/* all or nothing: if one key can't be written, the old save comes back */
function write(storage, data, exact) {
  const old = snapshot(storage);
  const put = (from) => Object.entries(from).forEach(([k, v]) => storage.setItem(k, v));
  try {
    if (exact) keysOf(storage).forEach((k) => k in data || storage.removeItem(k));
    put(data);
    return true;
  } catch {
    keysOf(storage).forEach((k) => storage.removeItem(k));
    put(old);
    return false;
  }
}
/* Anything the file does not know, such as a setting newer than it, stays as it is. */
export function restore(storage, data, now = new Date()) {
  const before = storage.getItem(UNDO);
  try {
    storage.setItem(UNDO, pack(snapshot(storage), now));
  } catch {
    return false;
  }
  if (write(storage, data)) return true;
  if (before === null) storage.removeItem(UNDO);
  else storage.setItem(UNDO, before);
  return false;
}
export function undoable(storage) {
  const u = readBackup(storage.getItem(UNDO) || '');
  return u.data ? u : null;
}
/* swaps the two saves, so going back can be undone as well */
export function undo(storage, now = new Date()) {
  const u = undoable(storage);
  if (!u) return false;
  const current = pack(snapshot(storage), now);
  if (!write(storage, u.data, true)) return false;
  storage.setItem(UNDO, current);
  return true;
}
