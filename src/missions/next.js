import { MISSIONS, TRACKS } from './missions.js';
import { bossOf } from '../bosses/index.js';

/* What to offer after a finished mission or fight. The rest of the category comes first, in list order from where
   you are, then its boss, then the categories below it and round to the top. Gives { mission }, { boss } or null.
   done: Set of mission ids, beaten: boss records by id */
export function nextUp({ track, id }, done, beaten) {
  const at = TRACKS.indexOf(track);
  for (const name of [...TRACKS.slice(at), ...TRACKS.slice(0, at)]) {
    const all = MISSIONS.filter((m) => m.track === name),
      from = all.findIndex((m) => m.id === id) + 1,
      mission = [...all.slice(from), ...all.slice(0, from)].find((m) => !done.has(m.id));
    if (mission) return { mission };
    const boss = bossOf(name);
    if (boss && !beaten[boss.id]) return { boss };
  }
  return null;
}
