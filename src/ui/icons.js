import { LOGO } from './logo.js';
const s = (p, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
export const ICON = {
  arch: LOGO,
  term: s('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M13 15h4"/>'),
  book: s('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 3v18"/>'),
  glossary: s('<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 15l3-7 3 7M9 13h4"/>'),
  back: s('<path d="M15 5l-7 7 7 7"/>'),
  target: s('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>'),
  shield: s('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  swords: s('<path d="M14.5 3H19v4.5L8 18.5 4.5 15z"/><path d="M9.5 3H5v4.5L16 18.5 19.5 15z"/>'),
  wifi: s(
    '<path d="M2.500 9.500a14 14 0 0 1 19 0M5.800 13a9 9 0 0 1 12.400 0M9 16.300a4.500 4.500 0 0 1 6 0"/><circle cx="12" cy="19.500" r=".8"/>',
  ),
  mail: s('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7l8.500 6.500L20.500 7"/>'),
  log: s('<path d="M4 5h16M4 9h16M4 13h10M4 17h13"/>'),
  bell: s('<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
  map: s('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  grid: s(
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  ),
  server: s(
    '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  ),
  user: s('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
  db: s(
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  ),
  flag: s('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  help: s(
    '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 3"/><path d="M12 17h.01"/>',
  ),
  edit: s('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
  palette: s(
    '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.5-1-2.6 0-.9.7-1.5 1.7-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><path d="M7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01"/>',
  ),
  sound: s(
    '<path d="M4 9.5v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  ),
  mute: s('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
  picture: s(
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.2"/>',
  ),
  camera: s(
    '<path d="M4 8h3.5L9 5.500h6L16.500 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.500"/>',
  ),
  x: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  min: s('<path d="M5 12h14"/>'),
  play: s('<path d="M7 5l12 7-12 7z"/>'),
  check: s('<path d="M4 12l5 5L20 6"/>'),
};
export const roleIcon = (h) => (h.kind === 'you' ? ICON.user : h.role?.match(/data|sql/i) ? ICON.db : ICON.server);
