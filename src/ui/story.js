import { h, el } from './dom.js';

/* Full-screen story scenes with the Arch Knight, and radio lines during play. */
const figure = () => h('div', { class: 'st-knight' }, h('img', { src: 'brand.png', alt: 'The Arch Knight' }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* One scene at a time. body(ctx) fills it and calls ctx.end(value). */
function stage(cls, head, body) {
  return new Promise((resolve) => {
    document.querySelector('.story')?.remove();
    const main = h('div', { class: 'st-main' }, head.kicker && h('div', { class: 'st-kick' }, head.kicker), head.title && h('h1', {}, head.title));
    const root = h('div', { class: 'story ' + cls, tabindex: '-1', role: 'dialog', 'aria-label': head.title || 'Arch Knight' }, figure(), main);
    let ended = false; const keys = (e) => { if (!ended) { e.stopPropagation(); onKey?.(e); } }; let onKey = null;
    const end = (v) => { if (ended) return; ended = true; window.removeEventListener('keydown', keys, true); root.classList.add('bye'); setTimeout(() => root.remove(), 380); resolve(v); };
    window.addEventListener('keydown', keys, true);
    el('#root').append(root); root.focus();
    body({ root, main, end, key: (f) => (onKey = f) });
  });
}
/* the knight speaks: each line waits for the player */
export function scene({ kicker, title, lines, next = 'Continue', skip = true }) {
  return stage('talk', { kicker, title }, ({ root, main, end, key }) => {
    const box = h('div', { class: 'st-lines', 'aria-live': 'polite' }); let i = 0;
    const go = h('button', { class: 'st-go' }, 'Next'), sk = skip && lines.length > 1 && h('button', { class: 'st-skip' }, 'Skip');
    main.append(box, h('div', { class: 'st-act' }, go, sk));
    const step = () => { if (i >= lines.length) return end(); [...box.children].forEach((x) => x.classList.add('said')); box.append(h('p', {}, lines[i++])); root.classList.remove('speak'); void root.offsetWidth; root.classList.add('speak'); if (i >= lines.length) { go.textContent = next; if (sk) sk.hidden = true; } };
    const all = () => { while (i < lines.length) step(); };
    go.onclick = step; if (sk) sk.onclick = all;
    key((e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) step(); } else if (e.key === 'Escape') all(); });
    step();
  });
}
/* a decision with two or more answers. Resolves to the option id. */
export function ask({ kicker, title, options }) {
  return stage('ask', { kicker, title }, ({ main, end }) => {
    main.append(h('div', { class: 'st-opts' }, ...options.map((o) => h('button', { class: 'st-opt', 'data-id': o.id, onclick: () => end(o.id) }, h('b', {}, o.label), h('span', {}, o.text)))));
  });
}
/* one name and three pieces of evidence */
export function accuse({ suspects, evidence }) {
  return stage('accuse', { title: 'Who was it?' }, ({ main, end }) => {
    let who = null; const picks = new Set();
    const go = h('button', { class: 'st-go', disabled: true, onclick: () => end({ who, picks: [...picks] }) }, 'Give this name');
    const note = h('span', { class: 'st-note' });
    const paint = () => {
      S.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === who))); E.forEach((b) => { const on = picks.has(b.dataset.id); b.setAttribute('aria-pressed', String(on)); b.disabled = !on && picks.size >= 3; });
      go.disabled = !who || picks.size !== 3; note.textContent = !who ? 'Pick a name.' : picks.size < 3 ? `Pick ${3 - picks.size} more piece${picks.size === 2 ? '' : 's'} of evidence.` : '';
    };
    const S = suspects.map((s) => h('button', { class: 'st-opt', 'data-id': s.id, onclick: () => { who = s.id; paint(); } }, h('b', {}, s.name), h('i', {}, s.role), h('span', {}, s.why)));
    const E = evidence.map((e) => h('button', { class: 'st-ev', 'data-id': e.id, onclick: () => { picks.has(e.id) ? picks.delete(e.id) : picks.add(e.id); paint(); } }, h('b', {}, e.name), h('span', {}, e.text)));
    main.append(h('div', { class: 'st-sus' }, ...S), h('h2', {}, 'What proves it?'), h('div', { class: 'st-evs' }, ...E), h('div', { class: 'st-act' }, go, note)); paint();
  });
}

/* radio: short lines during a chapter, one after the other */
export class Radio {
  constructor(host, onSay) { this.q = []; this.host = host; this.onSay = onSay; this.live = true; }
  say(text, kind = '') { this.q.push([text, kind]); if (!this.busy) this.run(); }
  async run() {
    this.busy = true;
    while (this.q.length && this.live) {
      const [text, kind] = this.q.shift(); this.onSay?.(text);
      const n = h('div', { class: 'radio ' + kind, role: 'status' }, h('img', { src: 'brand.png', alt: '' }), h('p', {}, text)); this.host.append(n);
      const t = 2200 + text.length * 48; await Promise.race([wait(this.q.length ? Math.min(t, 3800) : t), new Promise((r) => n.addEventListener('click', r))]);
      n.classList.add('bye'); await wait(260); n.remove();
    }
    this.busy = false;
  }
  drain() { return new Promise((r) => { const f = () => (this.busy && this.live ? setTimeout(f, 200) : r()); f(); }); }
  stop() { this.live = false; this.q = []; this.host.querySelectorAll('.radio').forEach((n) => n.remove()); }
}
