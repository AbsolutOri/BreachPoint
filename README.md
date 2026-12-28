# Breachpoint — TAyriBox

[![Breachpoint trailer](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.jpg)](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.mp4)

**[Download the trailer](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.mp4)** (64 seconds, 1080p, 120 fps, 49 MB)

Learn cybersecurity by **doing** it — attack and defense, in real time — inside a
self-contained simulated network called **TAyriBox**. Everything runs offline inside the
app; nothing it does can reach a real computer or the internet, so you can practice freely
and legally.

> **Alpha 0.4.0.** Built and fully tested on Linux (all 37 missions solve end-to-end; the UI
> runs clean in the bundled Chromium). Not yet launched on real Windows from the build box.

## What's inside?
(Come see for yourself ;>)

 — top bar, workspaces (`Alt`+`1..5`), an app launcher
  (`Ctrl`+`Space` or `Alt`+`D`), and a working terminal with **90+ real commands** and
  tab-completion. Type `help`, or `man nmap` for any command.
- **A guided tour with the Arch Knight** on first launch. He walks you through the terminal, the map,
  the launcher and your first mission, and you do each step for real. Skip or replay it any time.
- **37 guided missions** in 7 categories, with live per-step checking and questions to answer:
  - *Foundations*: the shell, reading logs, permissions, processes and services, encryption
  - *Networking Basics*: addresses, ports, subnets, DNS, routing, repairing a dead connection
  - *Traffic Analysis*: the TCP handshake, reading captures with `tcpdump` and `tshark`, scans, beacons
  - *Attack*: recon, DNS, SQL injection, path traversal, command injection, passwords, privilege escalation
  - *Defense*: hardening SSH, log hunting, fail2ban, removing an intruder, ransomware recovery
  - *Network Defense*: firewall rules, segmentation, ARP spoofing
  - *Forensics*: copy evidence without changing it, bring back deleted files, read photos and memory, build a timeline
- **Boss fights**: every category ends in one opponent that reacts to what you do. Moth eats your files,
  Blackout cuts your lines, Whisper hides in the traffic, The Warden guards its server, The Tenant will not move
  out, Rot spreads, and Ash burns the evidence. Each has a clock, something to lose, and its own record.
- **Story campaign, *The Ninth Night***: eight chapters about one long breach, with the Arch Knight as your
  guide. Access, files and evidence carry over, your decisions change later chapters, and you name the culprit.
- **Three difficulty levels** for every mission and chapter: *Beginner* shows one step at a time and explains
  the commands, *Standard* keeps hints a click away, *Expert* gives you only the goal.
- **TAyriBox free-play** — a 4-machine network with 8 hidden flags to capture.
- **Live red-vs-blue** — a scripted attacker runs a real-time kill chain while you defend from
  a SOC console (alerts, log search, firewall, host isolation). Stop them before they reach
  the customer data.
- **Built-in glossary**: click any underlined word for a plain explanation, or press `F1` to search every
  term and command. Every hint links to the entries behind it, which explain how the idea works and take the
  command from the hint apart piece by piece.
- **XP, ranks and achievements** — ten ranks from Initiate to Arch Knight. Finished missions count.
- **Rank card and certificates**: type a name and save a picture with your rank and the Arch Knight, or a certificate
  for every category you finished. They are made on your computer and nothing is uploaded. A certificate is a record
  of progress in this game, not a professional qualification.
- **Daily challenge** — a short new puzzle every day, made offline from the date, with a streak.

The lab web apps run on a real in-memory SQL database with genuinely exploitable flaws
(SQLi, XSS, IDOR, LFI, command injection), so the techniques actually work — safely, against
simulated targets only.

## Run from source

```bash
npm install
npm start            # launch the app with Electron
```

## Build the Windows EXE

```bash
npm run dist         # electron-builder --win  ->  dist/Breachpoint-<version>-portable.exe
```

The renderer is bundled with esbuild:

```bash
npm run bundle
```

If the window stays black or flickers, the graphics driver is the likely cause. Close the app and open it
again: after a start that went wrong it draws with the processor instead, and your save is not touched. *Drawing*
in the launcher switches between the two, and `--disable-gpu` forces the processor for one start.

## Tests

```bash
node test/smoke.mjs  # the simulated shell/engine
node test/tour.mjs   # plays the guided tour in a headless browser
node test/play.mjs   # plays the first nine missions end-to-end
node test/missions.mjs     # plays all other missions, step by step
node test/ui-missions.mjs  # mission screens in a headless browser, with real key presses
node test/campaign.mjs     # plays the campaign down every decision route
node test/story-ui.mjs     # campaign and difficulty screens in a headless browser
node test/bosses.mjs       # wins and loses every boss fight with real commands, on every level
node test/boss-ui.mjs      # boss fight screens in a headless browser
node test/live.mjs   # live red-vs-blue outcomes
node test/progress.mjs     # XP, old saves, and a year of daily challenges
node test/progress-ui.mjs  # ranks and the daily challenge in the UI
node test/card-ui.mjs      # the rank card and certificates, saved as files
node test/motion.mjs       # input during animations, hurried changes, reduce motion
node test/perf.mjs         # time limits for the busy moments
node test/ui.mjs     # drives the full UI headless and screenshots it
```

## Layout

```
src/engine/    world, shell, 90+ commands, lab web apps, detection engine
src/missions/  missions + per-step checks, free-play sandbox, live mode
src/bosses/    boss fights: the referee (fight.js) and one file per opponent
src/campaign/  story campaign: chapters, case file, network, the live night
src/ui/        renderer (window manager, terminal, panels) — bundled to static/bundle.js
src/ui/motion.js   the one motion style: durations, curves and helpers
src/main.cjs   Electron main process
static/        index.html, app.css, fonts, sql-wasm (WASM), built bundle
```

## Safety & scope

TAyriBox is a closed simulation. The "network", hosts, services and vulnerabilities are all
fake and live entirely in memory. No command can open a real socket or touch a real system.
This is a learning tool for authorized, educational practice.
