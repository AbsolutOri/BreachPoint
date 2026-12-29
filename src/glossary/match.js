import { TERMS, CATEGORIES } from './terms.js';
import { COMMAND_ENTRIES, COMMON_WORDS } from './commands.js';
import LESSONS from './lessons.js';
import { explain } from './explain.js';

/* Lookup and text matching for the glossary. No DOM in here, so tests can use it. */
export { CATEGORIES };
export const ENTRIES = [...COMMAND_ENTRIES, ...TERMS].sort((a, b) =>
  a.title.replace(/^\W+/, '').localeCompare(b.title.replace(/^\W+/, ''), 'en', { sensitivity: 'base' }),
);
export const byId = new Map(ENTRIES.map((e) => [e.id, e]));
for (const e of ENTRIES) Object.assign(e, { how: '', use: [], watch: '' }, LESSONS[e.id]);

/* A command line, piece by piece. Command names get the first sentence of their entry. */
const inShort = (name) =>
  byId
    .get('cmd:' + name)
    ?.text.replace(/^[A-Z]\w+(?: \w+){0,2}\. /, '')
    .split(/(?<=[.?])\s/)[0]
    .replace(/\.$/, '') || '';
export const breakdown = (line) => explain(line, inShort);

const exact = new Map(),
  loose = new Map();
for (const e of ENTRIES) for (const n of e.names) (e.command || /[A-Z]/.test(n) ? exact : loose).set(n, e);
const lookup = (s) => exact.get(s) || loose.get(s.toLowerCase());

const quote = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const names = [...new Set(ENTRIES.flatMap((e) => e.names))].sort((a, b) => b.length - a.length);
/* whole words only: not inside a path, an address, an option or a key=value pair */
const FIND = new RegExp(`(?<![\\w./:@=$-])(?:${names.map(quote).join('|')})(?![\\w=@]|[:/.-]\\w|:\\/)`, 'gi');

/* A common English word counts as a command only where a command would stand. */
const AT_START = /(?:^|[|;&(]|\bsudo|\b[Tt]ry:|\bthen:|-exec)\s*$/;
const HAS_ARGS = /^\s+(?:-{1,2}\w|[/~'"|]|\.\.?(?:\s|$)|[\w./-]+\.(?:txt|log|md|conf|csv|sh|py|bak|bin|enc)\b)/;
const usedAsCommand = (text, i, end, code) => (code ? AT_START.test(text.slice(0, i)) : HAS_ARGS.test(text.slice(end)));

/* -> [{ start, end, entry }]. code: the text is a command or a highlighted name.
   seen: ids already linked in this block, so each term is linked once. */
export function findTerms(text, { code = false, seen = new Set() } = {}) {
  const out = [];
  FIND.lastIndex = 0;
  for (let m; (m = FIND.exec(text));) {
    const start = m.index,
      end = start + m[0].length;
    let e = lookup(m[0]);
    if (e?.command && COMMON_WORDS.has(m[0]) && !usedAsCommand(text, start, end, code))
      e = loose.get(m[0].toLowerCase());
    if (!e || seen.has(e.id)) continue;
    seen.add(e.id);
    out.push({ start, end, entry: e });
  }
  return out;
}

/* Entry for one word or phrase, such as a word picked in the terminal. */
export const define = (s) => {
  const q = s.trim();
  return lookup(q) || lookup(q.toLowerCase()) || lookup(q.toUpperCase()) || null;
};

/* Search for the glossary window: best matches first. */
export function search(q, cat = '') {
  const s = q.trim().toLowerCase();
  const pool = cat ? ENTRIES.filter((e) => e.cat === cat) : ENTRIES;
  if (!s) return pool;
  const score = (e) => {
    const n = [e.title, ...e.names].map((x) => x.toLowerCase());
    if (n.includes(s)) return 0;
    if (n.some((x) => x.startsWith(s))) return 1;
    if (n.some((x) => x.includes(s))) return 2;
    return s.length > 2 && `${e.text} ${e.why || ''} ${e.how}`.toLowerCase().includes(s) ? 3 : 9;
  };
  return pool
    .map((e) => [score(e), e])
    .filter(([n]) => n < 9)
    .sort((a, b) => a[0] - b[0])
    .map(([, e]) => e);
}
