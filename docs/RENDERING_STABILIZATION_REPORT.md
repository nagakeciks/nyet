# NYET rendering stabilization

## Multi-world update

Both adventure worlds use the existing collision-aware camera. Jungle retains whole-component foliage fading. Hybrid Smart Follow removed auto-yaw from manual movement. Beach scenery uses separate pool and shoreline obstruction geometry. Friendly rigs are hidden and stop ticking when a route is far from their meeting place. The picnic and sandcastle camera use authored shots and the normal scene materials. See the [expansion report](ADVENTURE_EXPANSION_REPORT.md) for the current test and release status.

## What caused the circular clipping

The unchanged Phase 1.2.1 build reproduced the effect in WebKit at Waterfall Garden, with the character at `(-63, -10.1)`. The previous `View.fadeScenery()` installed an `onBeforeCompile` hook on the shared clay and foliage materials. The fragment shader computed the distance to a tapered camera-to-character corridor and discarded scenery above a height threshold. Its per-pixel dither produced speckling and cut trunks, leaves and nearby scenery at the edges. It also affected the title scene. The hook was independent of the character rig, the destination marker and the contact shadow.

Some flattened scenery-shadow meshes sat across uneven terrain. Their depth intersections caused separate patches and jagged edges. Static shade now blends into the terrain’s vertex colors. Palm trunks use a continuous curved mesh and the fronds meet its upper joint. The sign art uses an opaque alpha cutout, keeping its clear corners from writing depth. Water effects keep their local translucent materials. The character still casts a shadow and has its small contact shadow.

The new camera queries tightly scoped solid proxies before committing its eye position. It retracts around a blocker, shifts sideways or tilts up when necessary, and eases back after clearing it. Actual foliage triangles on the center or shoulder rays can temporarily fade in whole logical components. The per-instance alpha-hash attribute leaves nearby scenery fully opaque and preserves normal depth writes. It restores opacity smoothly and never edits collision data. The title framing also checks its view of the monkey. [Camera architecture](CAMERA_SYSTEM.md)

The character materials use a small warm fill through their emissive term. This lifts dark fur and clothing in shade while keeping the real albedo, normals, roughness, textures, animated rig, scene tone mapping and exposure. The rig, authored animations and character GLB are the same asset.

## Voice and save compatibility

The active source, UI, settings, package lock and release assets omit the speech providers, microphone, worker, models and speech runtimes. The response policy disables microphone and on-device recognition. English and Bahasa Melayu still control the game’s localization. The prior voice implementation is available in Git at `bdb3aa4`.

The settings reader ignores old voice preferences and defaults an absent camera mode to Smart Follow. The saved adventure format and its LocalStorage keys did not change. The service worker keeps its versioned offline shell and deletes the retired NYET speech caches on activation. A previous-build profile was upgraded on one origin, then reopened offline from the new cache. The fixture retained two bananas, three checkpoints and its exact Waterfall Garden position.

## Visual comparison

The screenshots are actual WebKit frames from identical save positions and viewport dimensions. In the tree example, the updated camera shifts aside to leave the trunk intact and keep the monkey visible.

| Before | After |
| --- | --- |
| ![Waterfall Garden with the original circular fragment cut](images/stabilization/waterfall-tree-before.png) | ![Waterfall Garden with continuous foreground scenery and a visible monkey](images/stabilization/waterfall-tree-after.png) |
| ![Original Waterfall Garden phone portrait](images/stabilization/phone-before.png) | ![Updated Waterfall Garden phone portrait and icon controls](images/stabilization/phone-after.png) |
| ![Original title view and character lighting](images/stabilization/title-before.png) | ![Updated title view and soft character fill](images/stabilization/title-after.png) |

The visual pass covered the pond edge, foreground tree and palms, waterfall, forest and Treasure Village. It included running and jumping near palms, Smart Follow rotation, the building profile, desktop, phone and tablet portrait and landscape. A WebM recording of the forest movement is available locally under `test-results/rendering-stabilization/forest-smart-follow.webm`.

## Measurements

The static distribution went from 38,409,133 to 8,977,568 bytes. About 29.4 MB of packaged speech assets were removed. The main JavaScript entry went from 768,054 to 755,863 bytes. The current offline shell has seven assets and includes the byte-identical 8,195,204-byte GLB. There were no speech requests during browser startup, settings or gameplay.

Three alternating runs per build and fixture on the same Windows WebKit host used medium graphics. Each row takes the median run value for each metric. FPS is derived from animation-frame intervals. Triangle and call counts are from the Three.js renderer.

| Fixture | FPS before → after | p90 frame interval before → after | Draw calls before → after | Triangles before → after |
| --- | ---: | ---: | ---: | ---: |
| Waterfall Garden tree, desktop | 32.3 → 34.5 | 43 → 33 ms | 147 → 129 | 291,646 → 276,204 |
| Banana Forest, phone landscape | 58.8 → 58.8 | 19 → 19 ms | 282 → 306 | 610,731 → 592,967 |
| Waterfall Garden pond, phone portrait | 58.8 → 58.8 | 19 → 18 ms | 94 → 99 | 227,736 → 218,286 |

The final view sampled 13 to 41 camera obstruction candidates across those gameplay fixtures. The fixed tree case shifted the boom’s azimuth by 0.42 radians, kept the monkey fully visible at 26% of viewport height and left the tree opaque. The unobstructed phone and tablet portrait captures put the monkey at about 25% of viewport height. The final visual fixtures used 8–11 Three.js textures.

## Checks and limitations

- TypeScript, ESLint, 21 Vitest unit tests and the production build passed.
- Both full keyboard and native touchscreen playthroughs passed. Each collected all 60 bananas, reached all five checkpoints and replayed or returned to exploration. The final shorter-suite run passed 20 checks with 12 browser-specific skips and exercised animation, manual turn lock, phone and tablet layouts, phone tap and joystick walking, obstacle-aware navigation, camera recentering, fences, rails, pond and outer limits. The phone scenario uses recenter to reveal the first banana after a short sideways tap in the closer portrait framing.
- Chromium and WebKit loaded the previous PWA build and upgraded on the same origin. Both reopened the same save offline after the new worker took control and cleared fixture entries marked with the retired speech cache names. Settings kept their original language, graphics, distance and control preferences.
- Browser tests instrumented microphone requests, native speech, worker construction and the network. They found no speech use. Unit tests covered sightline-based fading, material isolation, restoration, solid camera clearance, damped distance recovery and the held-input reference. A Wrangler dry run accepted the final static package.

Real iOS, Android and touchscreen laptop hardware was unavailable. Phone and tablet measurements use responsive viewports on the Windows browser host. Short render samples vary with host load. Camera collision proxies are intentionally conservative, so a tight view can temporarily use a different pitch, lateral offset or character screen size. An aggregate browser texture count is available in the visual measurements, while exact GPU texture memory and battery use were unmeasured.

## Live verification

Cloudflare Worker version `f650e9f3-d7f1-4c95-9ffb-6267d5a562b3` serves release commit `4044370` with offline cache `nyet-21f94806f67128aa`. The live entry, manifest, service worker and character asset returned HTTP 200. The three checked retired speech asset URLs returned HTTP 404. The live response explicitly disables the microphone and on-device speech recognition. [Play NYET](https://nyet.nagakeciks.workers.dev/)

Fresh Chromium and WebKit phone-sized sessions opened the production game, switched between English and Bahasa Melayu, and resumed an existing save after an offline reload. Both retained the two collected bananas and checkpoint history. Directional movement played Running and the icon-only jump and recenter controls remained available. No speech requests, speech API calls or speech workers were observed.
