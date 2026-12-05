# Rebranding and Happy Playground validation

## Branding — PASS

- The official name, short name, page title, accessible menu name and app metadata match the supplied brief. Source `PWA.png` and `Menu.png` were preserved. The WebP menu derivative is 390,764 bytes, and its source is 2,711,104 bytes.
- The complete standard icons, opaque maskable crops, Apple touch icon and two favicon sizes were rendered and inspected. The character's face fits the 40% radius safe area in the mask preview.
- The right-side menu fits all nine requested landscape viewports, from 667 × 375 through 1920 × 1080. The full-screen artwork preserves aspect ratio and the title and face remain visible. The shell and menu artwork opened with networking disabled.
- A desktop Chromium app installed on the previous release updated and reopened under the same manifest identity. Its existing Jungle pickup persisted. The new document title and manifest loaded and Chromium reported zero installability errors.

[Artwork outputs and reproduction](NYET_BRAND_ARTWORK.md)

## Playground — PASS

- Happy Playground opens from a fresh campaign and omits the collectible tally and completion screen. The game routes both characters to each attraction using the existing ground movement and path checking. Noah loads the standalone rig. The runtime controls both actors' seated poses through the actual support and attachment transforms.
- The browser completed both slide turns, seated both players on the seesaw, and moved both swings. The recorded climbing, sitting, sliding, grips, rocking, swinging and dismounts were inspected in the browser. The real pointer and touch actions, map pause, portrait pause, Play Again, manual cancellation and safe restoration after a mid-swing reload were exercised. A separate browser session replaced and repeated taps during approach, queued an attraction during play, froze activity using a simulated visibility event, and switched to Jungle during a ride. It verified Jungle's cycling Noah and neutral equipment on returning to Playground.
- The Playground cache loaded Nyet and the on-foot Noah GLB with networking disabled. All three attractions worked offline. A two-version test held an installed worker through a paused swing and applied it after both players dismounted. The prior Jungle save persisted.
- The automated unit cases cover walkability, world bounds, independent save validation, the single slide rider, attachment transforms and queuing a second activity through safe dismount. The longer Dinosaur Land roaming check runs with one test worker and a 15-second allowance during browser QA.

[Playground architecture and clip inventory](HAPPY_PLAYGROUND.md)

## Performance and platform checks

WebKit Low samples lasted 3.2 seconds after warm-up on the Windows test host.

| Viewport | Free exploration FPS | Swing FPS | Swing draw calls | Swing triangles |
| --- | ---: | ---: | ---: | ---: |
| 844 × 390 | 82.5 | 66.7 | 71 | 126,473 |
| 1366 × 768 | 34.5 | 32.7 | 70 | 126,173 |

**NOT VERIFIED.** These are browser measurements. Physical phone and tablet performance and the timing of installed launcher icon or name refresh on individual operating systems remain unverified.

## Dinosaur Land regression

The existing eight-baby keyboard journey exposed an approach that could stall with Nyet in front of the T. rex family. A new unit case reproduces a blocked destination. Babies now select a clear spot next to the mother and wait for room to begin the reunion. On the final build the full keyboard route brought all eight babies home, retained the followers through a reload and played the Friendship Hill celebration.

## Automated checks — PASS

TypeScript, ESLint and 54 Vitest cases passed. The previous-world browser run passed 38 cases across collection, cinematics, mobile controls, the mini-map, camera, installation, offline play and updates. The one failed Dinosaur Land case passed when replayed on the final build after the fix described above, alongside all four new branding, Playground and update cases. Tests bound to one browser engine were skipped in the other engine.

The final production build fingerprint is `e1f017d702a0cd37`. Two production builds with the same release timestamp produced all 46 files byte for byte. Wrangler's dry run passed.

## Evidence

The final activity recordings, screenshots, Dinosaur Land campaign and landscape tests are stored under `test-results/playground-final`. The installed app and icon mask gallery are under `test-results/playground-brand-install`. Performance evidence is under `test-results/playground-performance`.
