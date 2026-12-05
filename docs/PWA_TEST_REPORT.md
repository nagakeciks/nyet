# Open adventure and PWA validation

## Baseline

The previous release required the prior world achievement, loaded the monkey at startup and cached every large asset during service worker installation. The new release separates availability from completion, renders the menu first and splits verified world downloads from the application shell. A waiting worker prepares the next release while the current game remains active.

## Scope

Open-adventure and save changes are in `adventures.ts`, `persistence.ts`, `game.ts` and `ui.ts`. Installation and update orchestration are in `pwa.ts`. The generated assets and versioning come from `scripts/offline.mjs`, `scripts/sw-runtime.js`, the manifest and Cloudflare headers. The portrait studio scripts, generated icon sizes and tests are listed in the release commit.

## Installation and icon checks

- **PASS.** Chromium reported no manifest installability errors. In a disposable Windows browser profile, NYET installed with its root manifest identity, launched in standalone mode, hid Install Game, accepted keyboard movement and restored a pickup after closing and relaunching the installed application.
- **PASS.** WebKit with an iPhone browser profile displayed the Share and Add to Home Screen guide. The same profile with standalone mode set hid the installation control.
- **PASS.** The actual Nyet character was inspected in standard, circular, squircle, rounded-square, Apple touch and favicon presentations. Both eyes and ears fit the 40% safe circle. The executable Blender studio and high-resolution masters were kept locally.
- **NOT VERIFIED.** Native Android, iPhone and iPad installations and physical-device performance.

## Update and offline checks

- **PASS.** Real A and B service workers ran on a controlled origin. An online wake triggered the browser's update check. A missing B asset left A active. After B installed, two tabs showed the old build through movement, the map and a sandcastle cinematic. A failed LocalStorage write blocked activation. Once writes succeeded and both tabs were safe, each reloaded once into its previous state. Jungle, Beach and Island saves survived.
- **PASS.** A fresh menu made no monkey or Noah model request. A deliberately broken model download showed an error and retried. All three offline downloads reused one monkey response. Downloaded adventures loaded offline, collected items, updated the map and preserved independent progress when switching. An undownloaded world showed an internet-required message and left the picker usable.
- **PASS.** The picnic, sandcastle and rainbow restoration ran to completion as downloaded adventures with networking disabled, preserving all three stars.

Evidence is stored under `test-results/pwa-brand`, `test-results/pwa-candidate` and `test-results/pwa-offline-stories`.

A supplementary three-tab run held the exact release through a new worker arriving during rainbow restoration. It also kept the old version through banana eating, landscape tap travel, joystick movement, a jump and the portrait overlay. The story tabs and paused gameplay tab all resumed under the new controller. The recording and the update overlay are stored under `test-results/pwa-active-phases`.

The final phone picker keeps its full width and Back action inside the viewport at all eight requested landscape sizes. The smallest verified size was 667 × 375. The release contains 16 menu files totalling 1,974,931 bytes before network compression. The two model files measure 14,196,316 and 1,692,400 bytes and load on demand.

## Version and performance measurements

- **PASS.** While a real new worker waited, explicitly revalidated HTML and version requests remained on the controlling build. A direct server request could see the newer build, and the stable menu transition then applied it.
- **PASS.** The full Chromium touch joystick run collected all 60 bananas and averaged 32.3 FPS in the emulated phone viewport.

| Warm Low scene in WebKit at 844 × 390 | Previous live FPS | PWA candidate FPS |
| --- | ---: | ---: |
| Banana Jungle | 33.0 | 33.8 |
| Sunny Beach | 34.5 | 35.0 |
| Rainbow Island | 35.4 | 36.9 |

The two-second samples used the same Windows host, render scale and visible rider. Draw calls and triangles matched for each pair. A separate 1366 × 768 software WebKit sample ranged from 18.9 to 35.0 FPS during validation. These measurements describe the tested browser and scene.

## Final release candidate

- **PASS.** TypeScript, ESLint, the production build and all 44 Vitest tests. The 34 built files matched the checked release package byte for byte. Wrangler accepted its dry run.
- **PASS.** All 35 applicable Playwright cases passed across the regression suite and final reruns. Twenty-five alternate-browser cases were skipped by design. The broad suite passed 34 cases. The full Jungle keyboard route reached the end and found the updated restart dialog. Its older expectation used the previous dialog title. The corrected full route and scoped restart passed on the exact release package at 61.9 FPS on that run.
- **PASS.** The exact package passed seven focused PWA and recovery cases across Chromium and WebKit after the safe-area and request-pinning corrections. This package is NYET 0.2.0, build `a19f3b0f5ee6631c`.

## Production release

- **PASS.** Release commit [6572155](https://github.com/nagakeciks/nyet/commit/65721555cd9c963a85c6ab0169e99bc92c6a0c65) was pushed to `main` and deployed to the `nyet` Worker. Cloudflare deployment version `95a25dbd-8213-436b-afb7-27c6b7ff9927` serves NYET 0.2.0, build `a19f3b0f5ee6631c`.
- **PASS.** Both production domains served the same release, the manifest, the service worker, version metadata and all 13 checked runtime assets. The checks included both GLBs, the app icons and the hashed entry assets. HTML, the manifest and service worker revalidated, version metadata used `no-store` and hashed assets were immutable. [Custom domain](https://nyet.nagakeciks.my/) · [Worker domain](https://nyet.nagakeciks.workers.dev/)
- **PASS.** A clean browser profile opened the live picker with three Start Adventure actions. It entered Rainbow Island before playing Jungle or Beach, verified keyboard movement and Noah’s cycling animation, and reached Offline Ready for the Island while Jungle was still undownloaded.
- **PASS.** A browser profile kept open on the previous live build staged this release while its original worker remained in control. After closing the old tab and reopening, the updated build retained one collected item in each world, recognized all three existing offline downloads and reopened Rainbow Island with networking disabled. The legacy cache retired without a manual clear.
- **Legacy update behavior.** Players upgrading from the pre-0.2.0 worker may need to close all old NYET tabs or app windows once before reopening. The safe-point coordination verified above applies to updates from 0.2.0 onward.

Public HTTP evidence is in `test-results/pwa-production-endpoints.json`. The fresh-start recording and screenshots are in `test-results/pwa-live-fresh`. Offline migration screenshots and the retained save counts are in `test-results/pwa-production-upgrade`.

## Release files and visual evidence

- Adventure availability, world switching, translations and picker styles are in `src/adventures.ts`, `src/game.ts`, `src/ui.ts`, `src/locale.ts` and `src/pwa.css`. Save migration and restart behavior are in `src/persistence.ts`.
- The manifest uses root identity, start URL and scope, with standalone display and landscape orientation. `src/pwa.ts`, `scripts/offline.mjs`, `scripts/sw-runtime.js`, `public/_headers` and `vite.config.ts` handle installation state, update coordination and deployment caching.
- Blender source and finished icon paths are listed in the [icon production guide](PWA_ICON_PRODUCTION.md). The browser screenshots include the the open world picker, icon masks, standalone relaunch, update overlay, three completion stars and offline live migration in the local checkout’s ignored test output folder. The [release diff](https://github.com/nagakeciks/nyet/commit/65721555cd9c963a85c6ab0169e99bc92c6a0c65) lists every modified file.
