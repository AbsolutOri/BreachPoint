import { Progress } from '../missions/state.js';
import { COMMANDS } from '../engine/commands.js';
import { newWorld } from '../engine/kit.js';
import { getLevel, setLevel, rank } from '../missions/difficulty.js';

/* Wraps one running world for the UI: a mission, the free-play sandbox, or live mode.
   Owns flag validation (submit), step checks, and win/lose. */
export class Session {
  constructor({ w, mission, entry, targets = [], flags = [], kind }) {
    this.level = this.easiest = getLevel(); /* a run counts at the easiest level it used */
    this.w = w;
    this.mission = mission;
    this.entry = entry;
    this.kind = kind;
    this.targets = targets.length ? targets : mission?._flag ? [{ name: mission.title, flag: mission._flag }] : [];
    this.validFlags = new Set([
      ...flags,
      ...(mission?._flag ? [mission._flag] : []),
      ...this.targets.map((t) => t.flag),
    ]);
    this.flagsFound = new Set();
    this.terms = [];
    this.progress = mission ? new Progress(w) : null;
    this._won = false;
    this._handlers = [];
    /* intercept submit so the UI validates against this session's flags */
    this._offFlag = w.on((e) => {
      if (e.type === 'flag' && !e.handled) {
        e.handled = true;
      }
    });
    this.wireSubmit();
  }
  wireSubmit() {
    const self = this;
    COMMANDS.submit.run = (x) => {
      const v = (x.args[0] || '').trim();
      if (!v) {
        x.err('usage: submit FLAG{...}\n');
        return 1;
      }
      const ok = self.validFlags.has(v);
      const dup = self.flagsFound.has(v);
      if (ok) self.flagsFound.add(v);
      x.w.emit('flag', { v, ok, dup });
      x.out(
        (ok ? '\x1b[32m' : '\x1b[31m') +
          (ok
            ? dup
              ? 'Already captured — nice.'
              : 'Correct! Flag accepted.'
            : 'That is not a valid flag for this lab.') +
          '\x1b[0m\n',
      );
      self.onFlag?.(v, ok);
      return ok ? 0 : 1;
    };
  }
  stepDone(i) {
    if (!this.mission) return false;
    try {
      return !!this.mission.steps[i].check(this.progress);
    } catch {
      return false;
    }
  }
  setLevel(id) {
    this.level = id;
    setLevel(id);
    if (rank(id) < rank(this.easiest)) this.easiest = id;
  }
  win() {
    if (this._won) return;
    this._won = true;
    this.onWin?.();
  }
  dispose() {
    this._offFlag?.();
    this.progress?.dispose();
    this.w.dispose();
  }
}
export { newWorld };
