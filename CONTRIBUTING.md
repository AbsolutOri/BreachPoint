# Contributing

Found a bug? Open an issue and say what you typed or clicked and what you expected.

## Setup

```bash
npm install
npm start
```

After changing anything in `src/` except the `.cjs` files, run `npm run bundle` so the app picks it up. Run
`npm run format` before you commit.

## Tests

```bash
npm test          # the engine, missions, campaign and bosses, about 10 seconds
npm run test:ui   # the real screens in a headless browser, a few minutes
```

Both fail if any test fails. GitHub runs `npm test` on Linux and Windows after every push. The UI tests use Edge on Windows and Chrome elsewhere. To use another Chromium, set
`CHROME_PATH` to its executable. You can also run one file, for example `node test/bosses.mjs moth`.

`node test/exe.mjs <Breachpoint.exe> [older.exe]` plays the finished app: a save from the older version, a backup and its restore, photo mode and a restart. GitHub builds the Windows app and runs
this when `src/main.cjs` or `package.json` changes, and keeps the EXE for a week.

`npm test` runs these:

| File            | What it checks                                        |
| --------------- | ----------------------------------------------------- |
| `smoke.mjs`     | the simulated shell and network                       |
| `build.mjs`     | every mission builds                                  |
| `play.mjs`      | the first nine missions, start to finish              |
| `missions.mjs`  | the other missions, step by step                      |
| `variants.mjs`  | other correct ways to solve a step                    |
| `purple.mjs`    | purple team missions played in unusual ways           |
| `wifi.mjs`      | Wi-Fi repairs done wrong, and commands typed wrong    |
| `phishing.mjs`  | sorting, tracing and mail rules, done wrong           |
| `malware.mjs`   | samples, the cage and YARA rules, done wrong          |
| `script.mjs`    | the shell language, compared with real bash           |
| `scripting.mjs` | the learner's own scripts, good and bad ones          |
| `random.mjs`    | random networks, from the first scan to the last flag |
| `misuse.mjs`    | commands typed wrong                                  |
| `campaign.mjs`  | the campaign, down every decision                     |
| `bosses.mjs`    | winning and losing every boss fight, on every level   |
| `live.mjs`      | how live defense can end                              |
| `duel.mjs`      | multiplayer over a real connection, without screens   |
| `progress.mjs`  | XP, old saves and a year of daily challenges          |
| `next.mjs`      | where the next mission button leads                   |
| `backup.mjs`    | save backups, damaged files and a full disk           |
| `glossary.mjs`  | every command has an entry, and no links are dead     |
| `coach.mjs`     | the hints you get after a wrong command               |

`npm run test:ui` runs these:

| File               | What it checks                                |
| ------------------ | --------------------------------------------- |
| `ui.mjs`           | a walk through the whole app                  |
| `tour.mjs`         | the guided tour                               |
| `ui-missions.mjs`  | mission screens                               |
| `story-ui.mjs`     | campaign and difficulty screens               |
| `boss-ui.mjs`      | boss fight screens                            |
| `forensics-ui.mjs` | forensics screens                             |
| `wifi-ui.mjs`      | the Airwaves window                           |
| `phishing-ui.mjs`  | the Mail window                               |
| `malware-ui.mjs`   | malware missions and their boss               |
| `scripting-ui.mjs` | the editor, loops at the prompt, the boss     |
| `purple-ui.mjs`    | a purple team mission, both halves            |
| `random-ui.mjs`    | random networks: the flags window and the map |
| `duel-ui.mjs`      | two copies playing a multiplayer match        |
| `glossary-ui.mjs`  | the glossary                                  |
| `progress-ui.mjs`  | ranks and the daily challenge                 |
| `card-ui.mjs`      | the rank card and certificates                |
| `comfort-ui.mjs`   | continue, search, text size, save backup      |
| `sound.mjs`        | sound levels, mute and the mistake coach      |
| `motion.mjs`       | typing and clicking during animations         |
| `perf.mjs`         | time limits, so a slow PC can fail this one   |
| `looks-ui.mjs`     | wallpapers, terminal styles, lock, photo      |

## Layout

```
src/engine/     the simulated machines: shell, commands, network, web apps
src/missions/   missions, free play and live defense
src/bosses/     boss fights, one file each, plus the referee (fight.js)
src/campaign/   the story campaign
src/duel/       multiplayer: the match, the room, and what travels between two PCs
src/glossary/   glossary entries and links
src/progress/   XP, ranks and the daily challenge
src/ui/         everything on screen, bundled into static/bundle.js
src/main.cjs    the Electron main process; net.cjs and preload.cjs are its network half
static/         the page, styles, fonts and the built bundle
test/           the tests
docs/           screenshots for the README
build/          icons, and the README.txt that goes with the EXE
```
