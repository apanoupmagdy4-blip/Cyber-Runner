# Cyber Runner

A Three.js endless-runner PWA. Serve this folder over HTTPS or localhost.

## Run locally
- Open a terminal in this folder.
- Run `python -m http.server 8000`
- Visit `http://localhost:8000`

Do not open `index.html` directly with `file://`: service workers and install prompts require localhost or HTTPS.

## Install / PWA
Chrome should offer its install affordance when the app meets installability requirements. The in-game **INSTALL APP** button uses `beforeinstallprompt` where supported. On iOS Safari use Share → Add to Home Screen.

## Offline behavior
The service worker precaches the app shell and attempts to cache the pinned Three.js CDN build during installation. Open the game once while online and wait for the service worker to finish installing before testing offline. Google Fonts are decorative only; the app falls back to system fonts. If the CDN is unavailable during the first installation, Three.js cannot be loaded offline until it has been fetched once.

## Controls
Keyboard: ←/→ or A/D to change lanes, ↑/W/Space to jump, ↓/S to slide, P/Esc to pause.
Touch: swipe left/right/up/down, or use the on-screen controls.

## Notes
- High score, banked coins, owned skins, and selected skin are stored in localStorage.
- Web Audio starts after the first user gesture, as required by browser autoplay policies.
- Shadow quality and pixel ratio are capped for mobile performance. Real-world 60 FPS depends on device/GPU.
