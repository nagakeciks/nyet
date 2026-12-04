# Noah and gameplay stabilization

| Area | Result and evidence |
| --- | --- |
| Responsive rendering | **PASS**. Measured the existing stale-buffer distortion with a container-only change. Added an actual-container resize observer and unified camera, viewport and pixel ratio. |
| Noah | **PASS**. Imported the authorized 22-mesh mobile model and all 16 clips. Direct fast sampling held hand and foot targets across the steering range. |
| Roaming | **PASS**. Static clearance, per-step footprint checks, bounded continuous turns, proximity yielding and phase-preserving pauses in both worlds. |
| Mini-map | **PASS**. Live world coordinates, remaining items, world-specific destinations, a separate pause reason and camera-independent orientation. |
| Device coverage | **PARTIAL**. Chromium and WebKit automation exercised desktop, phone and tablet viewports. Physical Android and iOS devices and native installed-PWA rotation are **NOT VERIFIED**. |

## Main changes

- `view.ts` synchronizes the camera, canvas and drawing buffer.
- `characters/noah/` contains the supplied runtime, type declarations, model adapter and roaming controller. `physics.ts` adds configurable footprint queries using the original collision data.
- `minimap.ts` and `minimap.css` draw the map, markers and dialog. `game.ts`, `input.ts`, `ui.ts` and `locale.ts` integrate pause, input isolation and both translations.
- Production assets and the offline package include the authorized Noah GLB. The new test files exercise rig contacts, wheel travel, viewport synchronization, roaming and interaction isolation.

## Captures and performance

Before and after screenshots and the rig measurements are kept locally under `test-results/noah-render`. The `desktop-behaviour`, `rig-closeup` and `orientation-controls` folders contain recordings of yielding and restarting, close-ups of the actual pedal and grip contacts, the left joystick and the portrait overlay. Desktop Chromium entered and exited fullscreen with matching canvas and camera proportions. The mobile emulation declined fullscreen. The portrait test froze a jump and canceled an active tap route, and restored the correct aspect in landscape. The browser suite saves landscape, portrait, Jungle map and Beach map screenshots and a short gameplay recording under its output folder.

The matched 844 × 390 WebKit run initially measured about 42 fps, 180 draw calls and 204,523 triangles. The integrated build with visible Noah measured about 35 fps, 203 calls and 227,885 triangles in the same scene. These are short runs on the Windows test host with Low graphics and a 0.68 pixel ratio. Physical device performance varies. See [Responsive rendering](RESPONSIVE_RENDERING.md), [Noah cycling](NOAH_CYCLING_INTEGRATION.md), [Roaming](NPC_ROAMING_SYSTEM.md) and [Mini-map](MINIMAP_SYSTEM.md).
Both GLBs fit the official 25 MiB Workers Static Assets limit. Wrangler confirmed the existing account and accepted the dry run. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/#static-assets)

## Automated validation

**PASS** for typecheck, ESLint, the production build, and 30 Vitest cases. The complete Playwright run passed all 28 applicable Chromium and WebKit tests with 18 browser-specific skips. Both 60-banana Jungle playthroughs reached the picnic. The 60-seashell Beach playthrough also exercised replay, skip and saved completion. Camera-relative input, tap routes, camera dragging, map input isolation and the offline package passed their regression checks.

## Production

**PASS**. Runtime commit `cded74b5eaef093f4f4498d930aebeab87c20da7` was pushed to GitHub main. The existing `nyet` Worker deployed version `de85c516-cf66-4608-bd40-03c559ad07d1` on December 4, 2026. [Live game](https://nyet.nagakeciks.workers.dev/)

An isolated WebKit profile installed the previous production shell `nyet-7e01f0c59abc9ef3`, received `nyet-81c090bac8dd467d`, and replaced the old cache. The public Noah GLB matched the local SHA-256 and binary MIME type. The browser verified all 21 cached assets, a restored 60-banana save, the five-monkey picnic, and the offline unlock and reload of Sunny Beach with Noah and the correct map. Rotation paused his mechanics and preserved the enlarged map. The live verification recorded zero uncaught page errors.

A second live WebKit session verified the Sunny Beach sandcastle ending with a completed fixture. It paused in portrait, resumed in landscape, replayed and skipped the scene, and preserved all 60 collected shells.
