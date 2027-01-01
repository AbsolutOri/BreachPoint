import { h } from './dom.js';
import { ICON } from './icons.js';
import { readMail, rawOf, decide } from '../engine/mail.js';

/* The Mail window. It shows a message the way a mail program does: the name of the sender, not the address.
   "Show source" and a look at the links show the rest. */
export function MailApp(session, wm) {
  const w = session.w,
    box = w.inbox;
  let open = 1,
    source = false;
  const list = h('div', { class: 'ml-list', role: 'listbox', 'aria-label': 'Messages' }),
    pane = h('div', { class: 'ml-pane' }),
    target = h('div', { class: 'ml-target' });
  const WORD = { keep: 'kept', report: 'reported' };
  const lead = (href) => {
    target.textContent = href ? `Leads to ${href}` : 'Rest the mouse on a link to see where it leads.';
    target.classList.toggle('on', !!href);
  };
  const link = (s) => {
    const show = () => lead(s.href);
    return h(
      'button',
      {
        class: 'ml-link',
        title: s.href,
        onmouseenter: show,
        onfocus: show,
        onmouseleave: () => lead(''),
        onblur: () => lead(''),
        onclick: () => wm.toast('Links do not open from here. In the terminal, curl fetches a page as text.', ''),
      },
      s.text,
    );
  };
  const drawList = () => {
    const had = list.contains(document.activeElement);
    list.replaceChildren(
      ...box.list.map((m) => {
        const v = readMail(rawOf(w, m));
        return h(
          'button',
          {
            class: 'ml-row' + (m.n === open ? ' on' : ''),
            role: 'option',
            'aria-selected': String(m.n === open),
            'data-verdict': m.verdict,
            onclick: () => show(m.n),
          },
          h('i', {}, String(m.n)),
          h('span', {}, h('b', {}, v.name), h('small', {}, v.subject)),
          box.sort && m.verdict && h('em', {}, WORD[m.verdict]),
        );
      }),
    );
    if (had) list.children[open - 1]?.focus();
  };
  const drawPane = () => {
    const m = box.list[open - 1];
    if (!m) return;
    const raw = rawOf(w, m),
      v = readMail(raw);
    const choice = (verdict, text) =>
      h(
        'button',
        {
          class: `kbtn ${verdict}`,
          'aria-pressed': String(m.verdict === verdict),
          onclick: () => decide(w, m.n, verdict),
        },
        text,
      );
    lead('');
    pane.replaceChildren(
      h(
        'div',
        { class: 'ml-head' },
        h('h3', {}, v.subject),
        h('div', {}, h('b', {}, v.name), h('span', {}, v.date.replace(/ \+0000$/, ''))),
      ),
      source
        ? h('pre', { class: 'ml-src' }, raw)
        : h(
            'div',
            { class: 'ml-body' },
            ...v.body.map((p) => h('p', {}, ...p.map((s) => (s.href ? link(s) : s.text)))),
          ),
      h(
        'div',
        { class: 'ml-foot' },
        h(
          'button',
          {
            class: 'kbtn',
            'aria-pressed': String(source),
            onclick: () => {
              source = !source;
              drawPane();
            },
          },
          source ? 'Show message' : 'Show source',
        ),
        h('span', {}),
        ...(box.sort ? [choice('keep', 'Keep'), choice('report', 'Report phishing')] : []),
      ),
    );
    target.hidden = source || !v.body.some((p) => p.some((s) => s.href));
    pane.scrollTop = 0;
  };
  const show = (n) => {
    open = Math.max(1, Math.min(box.list.length, n));
    drawList();
    drawPane();
    list.children[open - 1]?.scrollIntoView({ block: 'nearest' });
  };
  list.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.altKey || e.ctrlKey) return;
    e.preventDefault();
    show(open + step);
    list.children[open - 1]?.focus();
  });
  const off = w.on((e) => {
    if (e.type !== 'mail') return;
    drawList();
    if (e.verdict && e.n === open) drawPane();
  });
  drawList();
  drawPane();
  return {
    icon: ICON.mail,
    title: 'Mail',
    sub: 'inbox',
    node: h('div', { class: 'mailv' }, list, h('div', { class: 'ml-main' }, pane, target)),
    focus: () => list.children[open - 1]?.focus(),
    dispose: () => off(),
  };
}
