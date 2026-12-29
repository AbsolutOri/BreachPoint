import { h } from './dom.js';
import { ICON } from './icons.js';
import { CATEGORIES, ENTRIES, breakdown, byId, define, findTerms, search } from '../glossary/match.js';
import { forHint } from '../glossary/hints.js';

/* Makes known words inside `root` clickable, once per term. Call it on text that has
   already been rendered, one block at a time. Safe to call twice. Returns root. */
export function linkTerms(root) {
  const seen = new Set([...root.querySelectorAll('[data-gl]')].map((x) => x.dataset.gl));
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement.closest('button,a,input,textarea,[data-gl]')
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const text = n.data,
      hits = findTerms(text, { code: !!n.parentElement.closest('code,strong'), seen });
    if (!hits.length) continue;
    const parts = [];
    let at = 0;
    for (const { start, end, entry } of hits) {
      parts.push(
        text.slice(at, start),
        h(
          'span',
          { class: 'gl', 'data-gl': entry.id, role: 'button', tabindex: '0', 'aria-haspopup': 'dialog' },
          text.slice(start, end),
        ),
      );
      at = end;
    }
    n.replaceWith(...parts, text.slice(at));
  }
  return root;
}

/* ---------- hints ---------- */
/* Every hint ends with links into the glossary. The entry then also takes the command
   from that hint apart, so the learner sees what each piece of it does. */
const hintOf = new WeakMap();
export function addHintLinks(hint, text, where) {
  const ctx = forHint(text, where);
  if (!ctx.entries.length) return hint;
  hintOf.set(hint, ctx);
  hint.append(
    h(
      'div',
      { class: 'hint-gl' },
      h('span', {}, 'Learn how it works:'),
      ...ctx.entries.map((e) =>
        h('button', { class: e.command ? 'mono' : '', 'data-go': e.id, onclick: () => openEntry(e.id, ctx) }, e.title),
      ),
    ),
  );
  return hint;
}
/* the full entry in the glossary window, or the card where windows are locked (guided tour) */
function openEntry(id, ctx, rect, back) {
  if (onOpen(id, ctx) === false)
    showCard(
      id,
      rect || document.querySelector(`[data-go="${id}"]`)?.getBoundingClientRect() || new DOMRect(40, 60),
      back,
    );
}

/* ---------- the explanation, shared by the pop-up card and the glossary window ---------- */
const sec = (title, ...kids) => h('section', { class: 'gl-sec' }, h('h5', {}, title), ...kids);
const pieces = (line) =>
  h(
    'div',
    { class: 'gl-line' },
    h('code', {}, line),
    h('dl', { class: 'gl-pieces' }, ...breakdown(line).flatMap((r) => [h('dt', {}, r.part), h('dd', {}, r.means)])),
  );
const related = (e, go) => {
  const see = e.see.map((id) => byId.get(id)).filter(Boolean);
  return see.length
    ? h(
        'div',
        { class: 'gl-see' },
        h('h5', {}, 'Related'),
        ...see.map((x) => h('button', { onclick: () => go(x.id) }, x.title)),
      )
    : null;
};
function brief(e, go) {
  const ex = e.use[0]?.[0] || e.examples?.[0];
  return [
    h('p', { class: 'gl-text' }, e.text),
    e.why && h('p', { class: 'gl-why' }, h('b', {}, 'Why it matters '), e.why),
    ex && sec('Example', h('code', {}, ex)),
    related(e, go),
  ].filter(Boolean);
}
function lesson(e, go, ctx) {
  /* lines from the hint: on a command's page only those that use it, on an idea's page all, but only where the hint led */
  const uses = (line) => new RegExp(`(^|[\\s|;(/"])${e.title.replace(/\W/g, '\\$&')}(\\s|"|$)`).test(line);
  const lines = !ctx ? [] : e.command ? ctx.commands.filter(uses) : ctx.first === e.id ? ctx.commands : [];
  const examples = e.examples || [],
    rich =
      e.command && !lines.length ? [...examples].sort((a, b) => breakdown(b).length - breakdown(a).length)[0] : null;
  return [
    h('p', { class: 'gl-text' }, e.text),
    lines.length &&
      sec(
        lines.length > 1 ? 'The commands in your hint, piece by piece' : 'The command in your hint, piece by piece',
        ...lines.map(pieces),
      ),
    e.how && sec('How it works', h('p', {}, e.how)),
    e.why && sec('Why it matters', h('p', {}, e.why)),
    e.usage && sec('How to type it', h('code', {}, e.usage)),
    e.use.length
      ? sec(
          'Try it',
          h('dl', { class: 'gl-try' }, ...e.use.flatMap(([c, d]) => [h('dt', {}, h('code', {}, c)), h('dd', {}, d)])),
        )
      : examples.length > 1
        ? sec('Examples', ...examples.map((x) => h('code', {}, x)))
        : null,
    rich && breakdown(rich).length > 1 && sec('Piece by piece', pieces(rich)),
    e.watch && sec('Watch out', h('p', {}, e.watch)),
    e.options?.length ? sec('Options', h('pre', {}, e.options.join('\n'))) : null,
    related(e, go),
  ].filter(Boolean);
}
const heading = (e) =>
  h(
    'div',
    { class: 'gl-h' },
    h('h4', { class: e.command ? 'mono' : '' }, e.title),
    h('span', { class: 'gl-cat' }, e.command ? 'Command' : e.cat),
  );

/* ---------- pop-up card ---------- */
let card = null,
  onOpen = () => {};
function closeCard() {
  if (!card) return;
  const { node, back } = card;
  card = null;
  node.remove();
  if (back?.isConnected) back.focus({ preventScroll: true });
}
function showCard(id, rect, back) {
  if (card) card.node.remove();
  const node = h('div', { class: 'gl-card', role: 'dialog', 'aria-label': 'Explanation' });
  const fill = (e) => {
    node.replaceChildren(
      h(
        'div',
        { class: 'gl-top' },
        heading(e),
        h('button', { class: 'gl-x', 'aria-label': 'Close', html: ICON.x, onclick: closeCard }),
      ),
      h('div', { class: 'gl-body' }, ...brief(e, (to) => fill(byId.get(to)))),
      h(
        'div',
        { class: 'gl-foot' },
        h(
          'button',
          {
            onclick: () => {
              if (onOpen(e.id) === false) return;
              card = null;
              node.remove();
            },
          },
          'Full explanation',
        ),
        h('kbd', {}, 'Esc'),
      ),
    );
    place();
  };
  const place = () => {
    const w = node.offsetWidth,
      ht = node.offsetHeight,
      gap = 8,
      W = innerWidth,
      H = innerHeight;
    const below = rect.bottom + gap + ht <= H - gap,
      above = rect.top - gap - ht >= gap;
    node.style.left = Math.max(gap, Math.min(rect.left, W - w - gap)) + 'px';
    node.style.top = (below ? rect.bottom + gap : above ? rect.top - gap - ht : Math.max(gap, H - ht - gap)) + 'px';
  };
  document.body.append(node);
  card = { node, back };
  fill(byId.get(id));
}

/* The word under the mouse in terminal output, without needing a text selection. */
function wordAt(line, x, y) {
  const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT),
    r = document.createRange();
  while (walk.nextNode()) {
    const n = walk.currentNode;
    r.selectNodeContents(n);
    if (![...r.getClientRects()].some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) continue;
    for (const m of n.data.matchAll(/[\w/][\w./-]*/g)) {
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      const b = [...r.getClientRects()].find((q) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom);
      if (b) return { word: m[0].replace(/[.:-]+$/, ''), rect: b };
    }
  }
  return null;
}

export function initGlossary({ open }) {
  onOpen = open;
  let back = null;
  /* A click on a term must not take the cursor out of the terminal, so remember where
     it was. Inside code the default stays, because people select commands to copy them. */
  document.addEventListener(
    'mousedown',
    (e) => {
      if (card && !card.node.contains(e.target)) {
        card.back = null;
        closeCard();
      }
      const g = e.target.closest?.('.gl');
      if (!g) return;
      back = document.activeElement;
      if (!g.closest('code')) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
  document.addEventListener('click', (e) => {
    const g = e.target.closest?.('.gl');
    if (g) {
      if (getSelection().toString()) return;
      const ctx = hintOf.get(g.closest('.hint'));
      if (ctx) {
        openEntry(g.dataset.gl, ctx, g.getClientRects()[0], back);
        return;
      }
      showCard(g.dataset.gl, g.getClientRects()[0], back);
      if (back !== document.body) back?.focus?.({ preventScroll: true });
      return;
    }
    const line = e.ctrlKey && e.target.closest?.('.term-line');
    if (!line) return;
    const hit = wordAt(line, e.clientX, e.clientY),
      entry = hit && define(hit.word);
    if (entry) showCard(entry.id, hit.rect, document.activeElement);
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        closeCard();
        open();
        return;
      }
      if (card && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeCard();
        return;
      }
      const g = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('.gl');
      if (g && hintOf.has(g.closest('.hint'))) {
        e.preventDefault();
        openEntry(g.dataset.gl, hintOf.get(g.closest('.hint')), g.getClientRects()[0], g);
        return;
      }
      if (g) {
        e.preventDefault();
        showCard(g.dataset.gl, g.getClientRects()[0], g);
        card.node.querySelector('.gl-x').focus();
      }
    },
    true,
  );
  document.addEventListener(
    'scroll',
    (e) => {
      if (card && !card.node.contains(e.target) && !e.target.closest?.('.term')) closeCard();
    },
    true,
  );
  addEventListener('resize', closeCard);
}

/* ---------- glossary window ---------- */
export function GlossaryApp(startId, startCtx) {
  let cat = '',
    cur = null,
    hint = null;
  const trail = [];
  const input = h('input', {
    placeholder: `Search ${ENTRIES.length} terms and commands`,
    spellcheck: 'false',
    'aria-label': 'Search the glossary',
  });
  const chips = h('div', { class: 'gl-chips' }),
    list = h('div', { class: 'gl-list' }),
    detail = h('div', { class: 'gl-detail' });
  const node = h(
    'div',
    { class: 'glossary' },
    h('div', { class: 'gl-side' }, h('div', { class: 'gl-q' }, input), chips, list),
    detail,
  );
  const mark = () => list.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.id === cur));
  const show = (id, { keep = true, ctx } = {}) => {
    const e = byId.get(id);
    if (!e) return;
    if (ctx) hint = { ...ctx, first: id };
    if (keep && cur && cur !== id) trail.push(cur);
    cur = id;
    node.classList.add('reading');
    mark();
    const backBtn = h(
      'button',
      {
        class: 'gl-back',
        onclick: () => {
          const p = trail.pop();
          if (p) show(p, { keep: false });
          else {
            node.classList.remove('reading');
            input.focus();
          }
        },
      },
      h('span', { class: 'ic', html: ICON.back }),
      trail.length ? byId.get(trail.at(-1)).title : 'All terms',
    );
    if (!trail.length) backBtn.classList.add('root');
    detail.replaceChildren(backBtn, heading(e), ...lesson(e, show, hint));
    detail.scrollTop = 0;
    requestAnimationFrame(reveal);
  };
  /* bring the open entry into view in the list; it only has a size once the window is on screen */
  const reveal = () => {
    const sel = list.querySelector('.sel');
    if (sel) {
      const top = sel.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top + sel.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = top - list.clientHeight / 3;
    }
  };
  const render = () => {
    const hits = search(input.value, cat);
    list.replaceChildren(
      ...hits.map((e) =>
        h(
          'button',
          {
            'data-id': e.id,
            onclick: () => {
              trail.length = 0;
              hint = null;
              show(e.id, { keep: false });
            },
          },
          h('span', { class: e.command ? 'nm mono' : 'nm' }, e.title),
          h('span', { class: 'gl-cat' }, e.command ? 'Command' : e.cat),
        ),
      ),
    );
    if (!hits.length)
      list.append(
        h(
          'div',
          { class: 'gl-none' },
          `Nothing matches "${input.value.trim()}"${cat ? ` in ${cat}` : ''}.`,
          cat && search(input.value).length
            ? h(
                'button',
                {
                  class: 'gl-all',
                  onclick: () => {
                    cat = '';
                    drawChips();
                    render();
                    input.focus();
                  },
                },
                'Search all categories',
              )
            : null,
        ),
      );
    list.scrollTop = 0;
    mark();
  };
  const chip = (label, v) =>
    h(
      'button',
      {
        class: v === cat ? 'on' : '',
        'aria-pressed': String(v === cat),
        onclick: () => {
          cat = v;
          drawChips();
          render();
        },
      },
      label,
    );
  const drawChips = () => chips.replaceChildren(chip('All', ''), ...CATEGORIES.map((c) => chip(c, c)));
  input.addEventListener('input', () => {
    node.classList.remove('reading');
    render();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') list.querySelector('button')?.click();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      list.querySelector('button')?.focus();
    }
  });
  list.addEventListener('keydown', (e) => {
    const d = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key];
    if (!d) return;
    e.preventDefault();
    (document.activeElement[d] || (d[0] === 'p' ? input : null))?.focus();
  });
  drawChips();
  render();
  detail.append(h('div', { class: 'gl-none' }, 'Pick a word to see what it means.'));
  if (startId) show(startId, { keep: false, ctx: startCtx });
  return {
    icon: ICON.glossary,
    title: 'Glossary',
    sub: `${ENTRIES.length} entries`,
    node,
    glossary: true,
    show,
    focus: () => {
      if (!node.contains(document.activeElement)) input.focus();
    },
  };
}
