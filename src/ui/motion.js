/* One motion style for the whole app.

   - Things move the way they went: a window grows out of its place, a workspace slides from its side.
   - The page is in its final state at once. Motion is only drawn on top of it, so typing and
     clicking never wait, and a second action during the first one takes over from where things are.
   - What people do all day is short (120 to 220 ms). Only rare moments, such as a new rank, take longer.
   - Only transform, opacity and clip-path move, so the graphics card can do it at any refresh rate.
   - With "reduce motion" on in the system, nothing travels.

   The same durations and curves are CSS variables at the top of static/app.css. */
export const T = { quick: 120, leave: 150, enter: 200, move: 230, scene: 480 };
export const EASE = { out: 'cubic-bezier(.2,.8,.2,1)', move: 'cubic-bezier(.25,.9,.25,1)', leave: 'cubic-bezier(.4,0,1,1)' };

const query = matchMedia('(prefers-reduced-motion: reduce)');
export const calm = () => query.matches;
/* on screen right now? False inside a workspace that is not showing. */
export const seen = (n) => n.isConnected && n.checkVisibility();

const running = new WeakMap();
/* Plays `frames` on `node`. The same `key` replaces what was playing before. Returns the animation, or null. */
export function move(node, frames, { key = 'main', ms = T.enter, ease = EASE.out, delay = 0, add = false, hold = false } = {}) {
  if (calm() || document.hidden || !node.isConnected) return null;
  const all = running.get(node) || running.set(node, new Map()).get(node); if (!add) all.get(key)?.cancel();
  const a = node.animate(frames, { duration: ms, easing: ease, delay, fill: hold ? 'both' : 'backwards', composite: add ? 'add' : 'replace' });
  if (!add) { all.set(key, a); const clear = () => { if (all.get(key) === a) all.delete(key); }; a.finished.then(clear, clear); }
  return a;
}
/* plays the way out, then calls `then`, always exactly once */
export function leave(node, frames, then, o = {}) {
  const a = move(node, frames, { ms: T.leave, ease: EASE.leave, hold: true, key: 'leave', ...o });
  if (a) a.finished.then(then, then); else then();
}
/* Changes a list with `change()` and lets everything that was already in it glide to its new place. */
export function flow(list, change) {
  if (calm() || !seen(list)) return change();
  const was = new Map([...list.children].map((n) => [n, n.offsetTop + list.offsetTop]));
  change(); const now = [...list.children].map((n) => [n, was.get(n) - n.offsetTop - list.offsetTop]);
  for (const [n, dy] of now) if (dy) move(n, [{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { ms: T.move, ease: EASE.move, add: true });
}
/* counts a number up on screen */
export function count(node, from, to, show, ms = 550) {
  if (calm() || from === to) { node.textContent = show(to); return; }
  const t0 = performance.now(), go = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / ms)); node.textContent = show(Math.round(from + (to - from) * (1 - (1 - p) ** 3))); if (p < 1 && node.isConnected) requestAnimationFrame(go); };
  node.textContent = show(from); requestAnimationFrame(go);
}
/* Runs `draw(dt, now)` on every screen refresh while `node` can be seen. When drawing is too slow
   for that, it uses every second or third refresh, which looks calmer than an uneven rate. */
export function onFrames(node, draw, { budget = 3 } = {}) {
  let raf = 0, last = performance.now(), cost = 1, turn = 0, near = true, over = false;
  const look = new IntersectionObserver(([e]) => { near = e.isIntersecting; }); look.observe(node);
  const loop = (now) => {
    if (over) return; raf = requestAnimationFrame(loop);
    if (document.hidden || !near || !node.isConnected) { last = now; return; }
    if (++turn < Math.min(4, Math.ceil(cost / budget))) return; turn = 0;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)), t = performance.now(); last = now; draw(dt, now); cost += (performance.now() - t - cost) * 0.1;
  };
  raf = requestAnimationFrame(loop);
  return () => { over = true; cancelAnimationFrame(raf); look.disconnect(); };
}
