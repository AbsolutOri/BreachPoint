Breachpoint — TAyriBox  (Alpha 0.4.1)
=====================================
A Windows desktop app that teaches cybersecurity by doing it, attack and defense,
in a safe simulated network called TAyriBox. Everything runs offline inside the app;
nothing it does can reach a real computer or the internet.

HOW TO RUN
  Double-click  Breachpoint-Alpha-0.4.1.exe
  It needs no installation. On first launch Windows SmartScreen may warn because the
  file is not code-signed — click "More info" then "Run anyway".
  (64-bit Windows 10/11.)
  If the window stays black, close it and open it again: Breachpoint then draws with the
  processor instead of the graphics card. Your save is not touched.

WHAT'S INSIDE
  - An Arch-Linux-style tiling desktop: top bar, workspaces (Alt+1..5), app launcher
    (Ctrl+Space or Alt+D), a real terminal with 90+ working commands and tab-completion.
  - 37 guided, step-by-step missions that check your work live:
      Foundations        the shell, logs, permissions, services, encryption
      Networking Basics  addresses, ports, subnets, DNS, routing, repairs
      Traffic Analysis   the TCP handshake, reading captures, scans, beacons
      Attack             recon, web attacks, passwords, privilege escalation
      Defense            hardening, log hunting, evicting intruders, ransomware
      Network Defense    firewall rules, segmentation, ARP spoofing
      Forensics          disk images, deleted files, photos, memory, timelines
  - TAyriBox free-play: a 4-machine network with 8 hidden flags to capture.
  - A boss fight at the end of every category, and a story campaign in eight chapters.
  - A rank card and category certificates to save as pictures. They are a record of
    progress in this game, not a professional qualification.
  - Live red-vs-blue: a simulated attacker runs a real-time kill chain while you defend
    from a SOC console (alerts, log search, firewall, host isolation). Stop them before
    they reach the customer data.

  Type  help  in any terminal to list commands, and  man nmap  (etc.) for how to use one.

NOTE
  This is the Alpha build. It was built and fully tested on Linux (all missions solve
  end-to-end; the UI runs clean in the bundled Chromium) but could not be launched on a
  real Windows machine from the build environment. Please tell me if anything misbehaves
  on first run.
