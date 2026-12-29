import { rand } from '../engine/util.js';
export const flagFor = (slug) =>
  `FLAG{${slug}-${Array.from({ length: 6 }, () => '0123456789abcdef'[rand(0, 15)]).join('')}}`;
/* a file the learner owns */
export const mine = (c, o = {}) => ({ c, owner: 'learner', ...o });
/* a file only root can read */
export const rootOnly = (c) => ({ c, owner: 'root', mode: 0o600 });
export const START = { entry: { host: 'tayri', user: 'learner' } };
/* the last step of every mission */
export const submitStep = (text, hint) => ({ do: text, hint, check: (p) => p.flags.size > 0 });
