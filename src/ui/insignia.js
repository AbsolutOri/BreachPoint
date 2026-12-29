import { h } from './dom.js';
/* Rank plates: dark steel with cut chevrons. More metal as you climb; the last one is the Arch Knight. */
let uid = 0;
/* the plate as an SVG text; a picture outside the page needs the accent as a real color */
export function insigniaSvg(tier, accent = 'var(--arch)') {
  const id = 'ins' + ++uid,
    group = Math.floor(tier / 3),
    n = (tier % 3) + 1,
    steel = `url(#${id}s)`;
  const chev = Array.from({ length: n }, (_, i) => {
    const y = 50 - i * 8;
    return `<path d="M18 ${y - 9}L32 ${y}L46 ${y - 9}V${y - 4.5}L32 ${y + 4.5}L18 ${y - 4.5}Z" fill="${steel}" stroke="#000" stroke-opacity=".55" stroke-width=".6"/>`;
  }).join('');
  const top = 38 - n * 8 + 8;
  const blade = `<path d="M32 8L34.4 13V${top}H29.6V13Z" fill="${steel}" stroke="#000" stroke-opacity=".55" stroke-width=".5"/><path d="M32 9V${top}" stroke="#000" stroke-opacity=".4" stroke-width=".6"/>`;
  const wings =
    '<path d="M13 19L24 14V18L13 23.5ZM13 26L24 21V24.6L13 30.2ZM51 19L40 14V18L51 23.5ZM51 26L40 21V24.6L51 30.2Z" fill="' +
    steel +
    '" stroke="#000" stroke-opacity=".5" stroke-width=".5"/>';
  const body = tier >= 9 ? '' : chev + (group >= 1 ? blade : '') + (group >= 2 ? wings : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="330" viewBox="0 0 64 66" aria-hidden="true"><defs>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6e8ea"/><stop offset=".5" stop-color="#9da1a6"/><stop offset="1" stop-color="#5a5e64"/></linearGradient>
    <linearGradient id="${id}p" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#34373c"/><stop offset=".55" stop-color="#17181b"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient></defs>
    <path d="M32 2L59 11V34C59 48 47 58 32 64C17 58 5 48 5 34V11Z" fill="url(#${id}p)" stroke="${steel}" stroke-width="${1.4 + group * 0.5}"/>
    <path d="M32 6L55 13.8V34C55 45.6 45 54.4 32 59.8C19 54.4 9 45.6 9 34V13.8Z" fill="none" stroke="${accent}" stroke-opacity="${0.35 + group * 0.2}" stroke-width=".9"/>${body}</svg>`;
}
export function insignia(tier, size = 40) {
  const el = h('span', {
    class: 'insignia',
    style: { width: size + 'px', height: Math.round(size * 1.03) + 'px' },
    html: insigniaSvg(tier),
  });
  if (tier >= 9) el.append(h('img', { src: 'brand.webp', alt: '' }));
  return el;
}
