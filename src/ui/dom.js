export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat())
    if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e;
}
export const el = (sel, r = document) => r.querySelector(sel);
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);
/* ANSI SGR -> span.an-* (only the colours our commands use) */
const AN = {
  1: 'bold',
  31: 'red',
  32: 'green',
  33: 'yellow',
  34: 'blue',
  35: 'magenta',
  36: 'cyan',
  41: 'seg-root',
  45: 'seg-user',
  90: 'dim',
  95: 'accent',
  100: 'seg-dir',
};
export function ansi(s) {
  let out = '',
    open = 0;
  const parts = String(s).split(/\x1b\[(\d+)m/);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) out += esc(parts[i]);
    else {
      const code = +parts[i];
      if (code === 0) {
        while (open--) out += '</span>';
        open = 0;
      } else if (AN[code]) {
        out += `<span class="an-${AN[code]}">`;
        open++;
      }
    }
  }
  while (open-- > 0) out += '</span>';
  return out;
}
/* very small markdown for lesson briefs: **bold**, `code`, paragraphs */
export function md(s) {
  return String(s)
    .split('\n\n')
    .map(
      (p) =>
        '<p>' +
        esc(p)
          .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
          .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
          .replace(/^-\s/, '• ')
          .replace(/\n-\s/g, '<br>• ')
          .replace(/\n/g, '<br>') +
        '</p>',
    )
    .join('');
}
export const fmtClock = (d = new Date()) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
