# Breachpoint — TAyriBox

Learn cybersecurity by **doing** it — attack and defense, in real time — inside a
self-contained simulated network called **TAyriBox**. Everything runs offline inside the
app; nothing it does can reach a real computer or the internet, so you can practice freely
and legally.

> **Alpha 0.1.0.** Built and fully tested on Linux (all 9 missions solve end-to-end; the UI
> runs clean in the bundled Chromium). Not yet launched on real Windows from the build box.

## What's inside?
(Come see for yourself ;>)

 — top bar, workspaces (`Super`+`1..5`), an app launcher
  (`Super`+`D` / `Ctrl`+`Space`), and a working terminal with **90+ real commands** and
  tab-completion. Type `help`, or `man nmap` for any command.
- **A guided tour with the Arch Knight** on first launch. He walks you through the terminal, the map,
  the launcher and your first mission, and you do each step for real. Skip or replay it any time.
- **9 guided missions** with live per-step checking:
  - *Foundations* — the shell, reading logs
  - *Attack* — recon with `nmap`, SQL injection, password cracking, privilege escalation
  - *Defense* — hardening SSH + firewall, hunting an attacker in the logs, patching a web app
- **TAyriBox free-play** — a 4-machine network with 8 hidden flags to capture.
- **Live red-vs-blue** — a scripted attacker runs a real-time kill chain while you defend from
  a SOC console (alerts, log search, firewall, host isolation). Stop them before they reach
  the customer data.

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
npx esbuild src/ui/app.js --bundle --format=iife --outfile=static/bundle.js
```

## Tests

```bash
node test/smoke.mjs  # the simulated shell/engine
node test/tour.mjs   # plays the guided tour in a headless browser
node test/play.mjs   # plays every mission end-to-end (checks all steps go green)
node test/live.mjs   # live red-vs-blue outcomes
node test/ui.mjs     # drives the full UI headless and screenshots it
```

## Layout

```
src/engine/    world, shell, 90+ commands, lab web apps, detection engine
src/missions/  missions + per-step checks, free-play sandbox, live mode
src/ui/        renderer (window manager, terminal, panels) — bundled to static/bundle.js
src/main.cjs   Electron main process
static/        index.html, app.css, fonts, sql-wasm (WASM), built bundle
```

## Safety & scope

TAyriBox is a closed simulation. The "network", hosts, services and vulnerabilities are all
fake and live entirely in memory. No command can open a real socket or touch a real system.
This is a learning tool for authorized, educational practice.
