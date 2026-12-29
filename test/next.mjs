/* Follows "Next mission" from every start until nothing is left. */
import assert from 'node:assert/strict';
import { MISSIONS, TRACKS } from '../src/missions/missions.js';
import { BOSSES } from '../src/bosses/index.js';
import { nextUp } from '../src/missions/next.js';

const ids = (track) => MISSIONS.filter((m) => m.track === track).map((m) => m.id);
const [first, second] = TRACKS;
const last = TRACKS.at(-1);
const all = new Set(MISSIONS.map((m) => m.id));
const beaten = Object.fromEntries(BOSSES.map((b) => [b.id, {}]));

const own = ids(first);
assert.equal(
  nextUp({ track: first, id: own[0] }, new Set([own[0]]), {}).mission.id,
  own[1],
  'the next one in the list',
);
assert.equal(
  nextUp({ track: first, id: own.at(-1) }, new Set([own.at(-1)]), {}).mission.id,
  own[0],
  'the ones skipped earlier come before the boss',
);
assert.equal(nextUp({ track: first, id: own.at(-1) }, new Set(own), {}).boss.track, first, 'then the boss');
assert.equal(
  nextUp({ track: first }, new Set(own), { [BOSSES[0].id]: {} }).mission.id,
  ids(second)[0],
  'then the next category',
);
assert.equal(
  nextUp({ track: last }, new Set(ids(last)), beaten).mission.id,
  own[0],
  'after the last category, the top',
);
assert.equal(
  nextUp({ track: last }, all, { ...beaten, [BOSSES[2].id]: undefined }).boss,
  BOSSES[2],
  'a boss left over',
);
assert.equal(nextUp({ track: first }, all, beaten), null, 'nothing left');

for (const m of MISSIONS) {
  const done = new Set([m.id]),
    won = {};
  let at = m,
    n = 1;
  for (let up; (up = nextUp(at, done, won)); n++) {
    if (up.mission) done.add((at = up.mission).id);
    else {
      assert.ok(!won[up.boss.id]);
      won[up.boss.id] = {};
      at = { track: up.boss.track };
    }
  }
  assert.equal(n, MISSIONS.length + BOSSES.length, `from ${m.id} everything is offered once`);
}
console.log(`From each of ${MISSIONS.length} missions the button leads through everything once.`);
