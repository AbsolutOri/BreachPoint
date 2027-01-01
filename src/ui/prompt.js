/* The five styles of the shell prompt. Each one is a list of [color, text]; the colors are codes that ansi() knows. */
const STYLES = {
  classic: (p, sign) => [
    [95, '[ '],
    [95, p.user],
    [0, '@'],
    [32, p.host],
    [33, ` ${p.dir}`],
    [95, ` ]${sign} `],
  ],
  short: (p, sign) => [
    [32, p.host],
    [33, ` ${p.dir} `],
    [95, `${sign} `],
  ],
  arrow: (p) => [
    [p.root ? 31 : 90, p.user],
    [90, '@'],
    [32, p.host],
    [33, ` ${p.dir} `],
    [95, p.root ? '# ' : '❯ '],
  ],
  lines: (p, sign) => [
    [90, '┌─('],
    [95, p.user],
    [90, '@'],
    [32, p.host],
    [90, ')─['],
    [33, p.dir],
    [90, ']\n└─'],
    [95, `${sign} `],
  ],
  blocks: (p) => [
    [p.root ? 41 : 45, ` ${p.user}@${p.host} `],
    [100, ` ${p.dir} `],
    [95, p.root ? ' # ' : ' ❯ '],
  ],
};
export const promptText = (p, style = 'classic') =>
  STYLES[style](p, p.root ? '#' : '$')
    .map(([c, t]) => (c ? `\x1b[${c}m${t}\x1b[0m` : t))
    .join('');
