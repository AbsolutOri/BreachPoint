Breachpoint — TAyriBox  (Alpha 0.1.0)
=====================================
A Windows desktop app that teaches cybersecurity by doing it, attack and defense,
in a safe simulated network called TAyriBox. Everything runs offline inside the app;
nothing it does can reach a real computer or the internet.

HOW TO RUN
  Double-click  Breachpoint-0.1.0-portable.exe
  It needs no installation. On first launch Windows SmartScreen may warn because the
  file is not code-signed — click "More info" then "Run anyway".
  (64-bit Windows 10/11.)

WHAT'S INSIDE
  - An Arch-Linux-style tiling desktop: top bar, workspaces (Super+1..5), app launcher
    (Super+D or Ctrl+Space), a real terminal with 90+ working commands and tab-completion.
  - 9 guided, step-by-step missions that check your work live:
      Foundations  — using the shell, searching logs
      Attack       — recon with nmap, SQL injection, password cracking, privilege escalation
      Defense      — hardening SSH + firewall, hunting an attacker in the logs, patching a web app
  - TAyriBox free-play: a 4-machine network with 8 hidden flags to capture.
  - Live red-vs-blue: a simulated attacker runs a real-time kill chain while you defend
    from a SOC console (alerts, log search, firewall, host isolation). Stop them before
    they reach the customer data.

  Type  help  in any terminal to list commands, and  man nmap  (etc.) for how to use one.

NOTE
  This is the Alpha build. It was built and fully tested on Linux (all missions solve
  end-to-end; the UI runs clean in the bundled Chromium) but could not be launched on a
  real Windows machine from the build environment. Please tell me if anything misbehaves
  on first run.
