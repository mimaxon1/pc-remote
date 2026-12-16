# Changelog

## 2.0.2 — 2026-12-16

- Windows: use the current default playback device for volume and mute, including the ±5-point buttons.
- Release Windows media keys after sending them.
- Show a single system audio output as read-only rather than reporting a device switch that did not occur.
- Add mocked volume and audio-output controller regression tests.


## 2.0.1 — 2026-10-22

- Refresh the tray, browser, Windows executable/installer and macOS bundle icons.
- Add a bilingual project website, setup and volume-control guides, and a Unified Remote comparison.
- Add actual controller screenshots and an interface animation with sample data to both READMEs.
- Update the FAQ for the Rust application and macOS support.

**English** · [Русский](CHANGELOG_RU.md)

## v2.0.0

- replaced the desktop Python runtime with a lightweight Rust tray and macOS menu-bar application
- added universal macOS releases for Apple Silicon and Intel, distributed as DMG and ZIP
- fixed macOS mute-state reporting, power-command error handling, Automation guidance, and Login Item registration on macOS 13+
- kept the phone web controller and legacy settings/PIN migration compatible with existing installations
- applied one serialized per-peer and process-wide PIN attempt limit across login and protected actions
- added Windows and both macOS architectures to Rust CI and tagged release builds

## v1.4.1

- hardened login rate limiting with `Retry-After` support and clearer controller feedback during PIN lockouts
- made web session restore more resilient across refreshes, temporary API outages, and reconnect races
- normalized quick app paths to better handle quoted executables and prevent duplicate pinned entries
- tightened auth/settings cleanup around expired QR tokens and failed settings writes
- improved tray log viewer UX and slimmed packaged builds by excluding unused optional server modules

## v1.4.0

- added quick app actions in the web controller for opening, minimizing, and closing user apps
- added persistent pinned apps alongside recent apps for faster launches from a clean desktop state
- improved app discovery and launch handling for desktop apps, shortcuts, and packaged Windows apps
- added web controller appearance settings with dark/light theme switching
- added Russian/English UI language switching in the web controller
- improved clean restart and GUI shutdown handling around setup reset flows
- expanded tests for apps, GUI shutdown safety, and updated controller API behavior

## v1.3.5

- added adaptive offline retry/backoff polling in the web controller instead of fixed-interval retries during API outages
- exposed the app version and offline retry settings through runtime config and `/health`
- tightened local release hygiene by ignoring future `build*` and `dist*` artifact folders
- refreshed project docs to match the post-`v1.3.4` codebase

## v1.3.4

- fixed the QR window label to show the full pairing URL with token instead of the bare web address
- reduced controller overhead by caching system info in the background and switching logs to incremental updates
- lazy-loaded tray, imaging, QR, and audio backend dependencies to improve packaged app startup time
- added a release build helper that clears persisted settings before packaging

## v1.3.3-preview

- added cached system info snapshots with TTL to reduce repeated expensive reads during polling
- kept system info responses isolated from callers by returning defensive copies
- added tests covering cache reuse, cache expiry, and copy safety

## v1.3.0

- fixed packaged (`.exe`) API startup in windowed mode by disabling uvicorn console logging config
- fixed packaged web server responses by suppressing `SimpleHTTPRequestHandler` stderr logging
- moved `settings.json` to per-user app data (`%APPDATA%\PC Remote\settings.json`) to keep release folder clean
- added migration from legacy `settings.json` location near script/exe
- updated network interfaces view in web UI to render one interface per line

## v1.1.0

- hardened first-run auth flow around QR setup
- blocked password change before initial QR setup is complete
- stopped silent fallback to default password on broken `settings.json`
- made QR tray window close only after pairing flow completes
- moved local tray-to-API calls to `127.0.0.1`
- removed `os.chdir()` from the web server thread
- improved rapid volume step handling on the web controller

## v1.0.0

- initial public build
