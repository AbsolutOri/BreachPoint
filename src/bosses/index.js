import { MOTH } from './moth.js';
import { BLACKOUT } from './blackout.js';
import { WHISPER } from './whisper.js';
import { WARDEN } from './warden.js';
import { TENANT } from './tenant.js';
import { ROT } from './rot.js';
import { MIRAGE } from './mirage.js';
import { LEGION } from './legion.js';
import { SIREN } from './siren.js';
import { ECHO } from './echo.js';
import { ASH } from './ash.js';
import { MIMIC } from './mimic.js';

/* one for every mission category, in the order of TRACKS */
export const BOSSES = [MOTH, BLACKOUT, WHISPER, WARDEN, TENANT, ROT, MIRAGE, LEGION, SIREN, ECHO, ASH, MIMIC];
export const bossOf = (track) => BOSSES.find((b) => b.track === track);
export const bossById = (id) => BOSSES.find((b) => b.id === id);
