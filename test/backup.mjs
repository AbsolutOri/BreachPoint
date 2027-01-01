/* Save backups: what goes in, what is refused, and that a bad file or a full disk never costs the save. */
import assert from 'node:assert/strict';
import { makeBackup, readBackup, restore, snapshot, summary, undo, undoable } from '../src/progress/backup.js';

class Store {
  constructor(data = {}, room = Infinity) {
    this.map = new Map(Object.entries(data));
    this.room = room;
  }
  get length() {
    return this.map.size;
  }
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k) {
    return this.map.get(k) ?? null;
  }
  setItem(k, v) {
    const used = [...this.map].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), 0);
    if (used + String(v).length > this.room) throw new Error('full');
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}
const mine = {
  'ch-done': '["a","b"]',
  'bp-progress': '{"v":1,"awards":{"mission:a":100,"mission:b":50}}',
  'bp-bosses': '{"moth":{}}',
  'bp-theme': 'graphite',
  'bp-not-invented-yet': 'x',
};
const other = { 'ch-done': '["a"]', 'bp-progress': '{"v":1,"awards":{"mission:a":100}}', 'bp-text': '130' };

const file = makeBackup(new Store({ ...mine, 'someone-else': '1', 'bp-undo': 'old' }));
assert.deepEqual(readBackup(file).data, mine, 'every key of the app, nothing else');
assert.deepEqual(summary(mine), { missions: 2, bosses: 1, xp: 150 });
assert.deepEqual(summary({}), { missions: 0, bosses: 0, xp: 0 });

const seal = (data) => makeBackup(new Store(data));
for (const [bad, why] of [
  ['', /not a/],
  ['null', /not a/],
  ['{"app":"Other"}', /not a/],
  [file.slice(0, -40), /damaged/],
  [file.replace('graphite', 'daylight'), /damaged/],
  [file.replace('"format":1', '"format":2'), /newer/],
  [seal({ 'bp-progress': 'oops' }), /damaged/],
  [seal({ 'ch-done': '{}' }), /damaged/],
  [seal({}), /empty/],
  ['x'.repeat(5e6), /too big/],
])
  assert.match(readBackup(bad).error ?? 'accepted', why);
for (let i = 1; i < file.length; i += 7) assert.ok(readBackup(file.slice(0, i)).error, `cut after ${i} characters`);

const s = new Store(other);
assert.ok(restore(s, readBackup(file).data));
assert.deepEqual(snapshot(s), { ...mine, 'bp-text': '130' }, 'a setting the file does not know stays');
assert.equal(summary(undoable(s).data).xp, 100);
assert.ok(undo(s));
assert.deepEqual(snapshot(s), other, 'exactly the old save');
assert.ok(undo(s));
assert.deepEqual(snapshot(s), { ...mine, 'bp-text': '130' }, 'and forward again');

/* whatever room is left, the save is the old one or the new one, never half of each */
const size = Object.values(other).join('').length;
for (let room = size; room < size + 1500; room += 3) {
  const t = new Store(other, room),
    ok = restore(t, mine);
  assert.deepEqual(snapshot(t), ok ? { ...mine, 'bp-text': '130' } : other, `with room for ${room}`);
  if (!ok) assert.equal(t.getItem('bp-undo'), null);
}
console.log('Backups hold everything, and a bad file changes nothing.');
