import { h } from './dom.js';
import { ICON } from './icons.js';
import { play } from './sound.js';
import { makeBackup, readBackup, restore, snapshot, summary, undo, undoable } from '../progress/backup.js';

const many = (n, one, more = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const worth = (data) => {
  const s = summary(data);
  return `${many(s.missions, 'mission')}, ${many(s.bosses, 'boss', 'bosses')}, ${s.xp.toLocaleString('en-US')} XP`;
};
const day = (d) =>
  isNaN(d) ? 'unknown date' : d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });

/* The save backup window: save to a file, load one, and take the last restore back. */
export function BackupApp() {
  const ask = h('div', { class: 'bk-ask', role: 'status' });
  const failed = () => say('There is no room to write the save, so nothing was changed.');
  const say = (text) => ask.replaceChildren(h('p', { class: 'bk-bad' }, text));
  const save = () => {
    const now = new Date(),
      stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const url = URL.createObjectURL(new Blob([makeBackup(localStorage, now)], { type: 'application/json' })),
      a = h('a', { href: url, download: `breachpoint-save-${stamp}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    play('step');
  };
  /* a fresh start reads the new save everywhere */
  const swap = (ok) => (ok ? location.reload() : failed());
  const check = async (file) => {
    const b = readBackup(await file.text().catch(() => ''));
    if (b.error) {
      play('bad');
      return say(b.error);
    }
    const yes = h('button', { class: 'kbtn main', onclick: () => swap(restore(localStorage, b.data)) }, 'Restore it');
    ask.replaceChildren(
      h(
        'dl',
        {},
        h('dt', {}, `The backup, ${day(b.made)}`),
        h('dd', {}, worth(b.data)),
        h('dt', {}, 'Your save now'),
        h('dd', {}, worth(snapshot(localStorage))),
      ),
      h('p', {}, 'Your save now is replaced and the app starts again. You can take it back here afterwards.'),
      h(
        'div',
        { class: 'bk-btns' },
        yes,
        h('button', { class: 'kbtn', onclick: () => ask.replaceChildren() }, 'Keep what I have'),
      ),
    );
    yes.focus();
  };
  const input = h('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange: () => {
      if (input.files[0]) check(input.files[0]);
      input.value = '';
    },
  });
  const old = undoable(localStorage);
  const node = h(
    'div',
    { class: 'backup' },
    h('h3', {}, 'Save backup'),
    h(
      'p',
      {},
      'Your progress and settings are kept on this computer only. Save them to a file to move to another one, or just to be safe.',
    ),
    h('p', { class: 'bk-now' }, worth(snapshot(localStorage))),
    h(
      'div',
      { class: 'bk-btns' },
      h('button', { class: 'kbtn main', onclick: save }, 'Save to a file'),
      h('button', { class: 'kbtn', onclick: () => input.click() }, 'Restore from a file'),
      input,
    ),
    ask,
    old &&
      h(
        'div',
        { class: 'bk-old' },
        h('p', {}, `The save from before your last restore is still here: ${worth(old.data)}.`),
        h('button', { class: 'kbtn', onclick: () => swap(undo(localStorage)) }, 'Go back to it'),
      ),
  );
  return { icon: ICON.shield, title: 'Save backup', sub: '', node };
}
