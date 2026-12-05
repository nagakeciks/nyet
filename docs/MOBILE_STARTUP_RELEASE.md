# Mobile startup and responsive menu

## Root cause

In the previous build, the portrait guard applied to gameplay and selected in-game panels. The main menu therefore used its portrait CSS, which scaled the artwork to the viewport width and placed its controls independently near the bottom. In a 390 × 844 WebKit viewport, the artwork ended near y=220 and the button panel began at y=605. The application container already filled the viewport.

A delayed-model rotation also showed that WebKit can update its window dimensions before recomputing the orientation media query or dynamic viewport units. The portrait guard reads the current window dimensions and the overlay uses visual viewport dimensions when available. This lets the overlay track a rotation while a world is loading.

## Changes

- `src/orientation.ts` and `src/game.ts` apply the gate before the menu, defer world loading or resume until landscape, and recheck after viewport and lifecycle events. The existing update, map, background and gameplay pause conditions remain independent. Native screen locking is attempted from existing world-entry actions and the viewport gate handles unsupported browsers.
- `src/ui.ts` and `src/expansion.css` show the supplied Nyet icon crop, rotating device and localized text. The existing screen stays in memory with its controls hidden and inert. Reduced-motion users see a static landscape icon.
- `index.html`, `src/base.css` and `src/brand.css` supply landscape-only art preload, dynamic height fallbacks and safe-area spacing. The full-screen artwork retains its aspect ratio. Wide screens anchor the artwork to the top to keep the title and face visible. The control panel sits on the right.
- The manifest identity, landscape orientation, progress keys, original artwork and service-worker lifecycle carry forward. The normal production build versions the changed offline shell.

## Validation

TypeScript, ESLint, 54 unit tests, the final startup and cinematic browser cases, and the final offline Playground and PWA update cases passed. A separate run entered all five worlds, verified that the map pause survived rotation, and checked the restored camera aspect. The native touchscreen Jungle campaign and both touch control schemes passed the wider regression run.

The production build is 0.4.1, fingerprint `50f0895f8d9af024`. Rebuilding with the same release timestamp matched all 46 files byte for byte. Wrangler's dry run passed.

## Browser evidence

The requested four portrait and eight landscape dimensions were tested in mobile Chromium and WebKit. The test captured cold launches, menu and subpanel rotation, English and Malay, a cached offline startup, delayed adventure loading and a frozen Jungle cinematic that resumed to completion. A separately installed Chromium PWA with mobile metrics upgraded once from 0.4.0, kept a Jungle pickup, relaunched offline and showed the correct screen after returning from a frozen browser lifecycle state.

Before captures are under `test-results/mobile-before`. Final viewport captures are under `test-results/mobile-final-layout` and installed-app captures are under `test-results/mobile-standalone`.

Physical iPhone and iPad testing, including actual iOS Safari chrome, hardware cutouts and home-screen launch, remains unverified.

## Live verification

The production site and Worker URL serve build `50f0895f8d9af024`. The page and 31 runtime assets matched the tested package on both hosts. Worker deployment ID `9811ceb3-79f3-4194-ab09-a199af99819e` serves code from release commit `45f8aafecddbf1720c8121c34d188d6062928315`.

A WebKit session started in portrait on the previous public release. It upgraded automatically once, kept the Jungle save, relaunched offline in portrait, restored the full landscape menu offline, then entered Happy Playground online. The rendered before-and-after images and verification traces are in `test-results/mobile-production`.

[Production game](https://nyet.nagakeciks.my/) · [Worker](https://nyet.nagakeciks.workers.dev/) · [Release commit](https://github.com/nagakeciks/nyet/commit/45f8aafecddbf1720c8121c34d188d6062928315)
