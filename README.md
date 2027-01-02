# Breachpoint

[![Breachpoint trailer](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.jpg)](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.mp4)

[Download the trailer](https://github.com/AbsolutOri/BreachPoint/raw/download/Breachpoint-trailer.mp4) (64 seconds, 49 MB)

Breachpoint is my desktop app for learning cybersecurity by actually doing it. You get a terminal and a small
network called TAyriBox, and you attack it, defend it, and see what happens. It's a closed simulation that runs
offline: the machines are fake and live in memory, so nothing you type leaves the app. The one exception is a
multiplayer match, where your commands go to your friend's copy and act on the fake machines there.

It's still an alpha (0.4.1). I've run it on a real Windows PC. If something
breaks for you, open an issue.

[Download it for Windows](https://github.com/AbsolutOri/BreachPoint/releases/tag/v0.4.1) (64-bit, about 100 MB, no install)

## What's inside?

(Come see for yourself ;>)

- An Arch-Linux-style tiling desktop: top bar, workspaces (`Alt`+`1..5`), an app launcher (`Ctrl`+`Space` or
  `Alt`+`D`) and a terminal with over 100 commands. Type `help` for the list, or `man nmap` to see how one works.
- 65 missions, from basic shell work and scripting to web attacks, Wi-Fi, phishing, firewalls, forensics and taking malware apart. The app checks each step as you go.
- A boss fight at the end of each category. They fight back: Moth eats your files, Ash burns the evidence.
- A story campaign called _The Ninth Night_, eight chapters about one long breach. What you decide early on
  changes what happens later.
- Live defense, where an attacker works through the network in real time and you have to stop them before they get
  the customer data.
- Free play, with eight hidden flags to find and nobody telling you what to do. When you know that lab, ask for a
  random network: it has a different way in every time, and a short code to play it again or send to a friend.
- Multiplayer for two PCs on the same Wi-Fi: one attacks, the other defends, then you swap. One of you hosts and
  reads out a code. Windows will probably ask the host whether Breachpoint may use the network, and the answer is yes.
- Three difficulty levels. Beginner explains every command, Expert only gives you the goal.
- The Arch Knight, who shows you around the first time you open it. You can skip him.
- A glossary: click an underlined word or press `F1`.
- XP, ranks, a new puzzle every day, and a rank card you can save as a picture.
- Wallpapers that react when you're under attack, four terminal fonts, five prompts and an old monitor look. Some of
  them unlock with your rank. There's also a lock screen, and a photo mode for clean screenshots.

<table>
  <tr>
    <td><img src="docs/screenshots/desktop.webp" alt="The desktop with a terminal, a network map and the mission list" /></td>
    <td><img src="docs/screenshots/mission.webp" alt="A mission about breaking a login with SQL injection" /></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/live-defense.webp" alt="Live defense, with alerts and a log search" /></td>
    <td><img src="docs/screenshots/boss-fight.webp" alt="The boss fight against Ash" /></td>
  </tr>
</table>

The shop you attack runs on a real SQL database in memory, so SQL injection works the way it does on a real site.

## Run from source

You need [Node.js](https://nodejs.org).

```bash
npm install
npm start
```

## Build the Windows EXE

```bash
npm run dist
```

This makes `Breachpoint-<version>-portable.exe` and an installer in `dist/`. If you only changed the UI code, `npm run bundle` is enough
before `npm start`.

## Black window?

That's usually the graphics driver. Close the app and open it again. If it's still black, do that once more, and it
switches to drawing with the processor. You can switch back under _Drawing_ in the launcher, and your save isn't
touched. Starting it with `--disable-gpu` does the same thing for one run.

## More

Tests and the folder layout are in [CONTRIBUTING.md](CONTRIBUTING.md). All rights reserved: you can read the code, but
ask me before you reuse it ([LICENSE](LICENSE)).
