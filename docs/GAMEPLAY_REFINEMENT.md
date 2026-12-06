# Gameplay refinement

## Controls

Joystick is the default for a fresh or missing setting. The previous format stored valid joystick and directional button values without a separate opt-in flag, so either valid saved value is kept. Settings includes a movement-only reset, and How to Play explains joystick, tap navigation and keyboard inputs in English and Bahasa Melayu. Manual control continues to cancel tap navigation using the existing screen-relative camera reference.

## Dinosaur families

`DinosaurHerds` leads the two existing reunited actors per family and never awards rescue progress. A mother starts roaming when its own second valid baby ID reunites. Completed saves activate the same four groups immediately. Incomplete mothers remain at their lookup landmarks. The map releases the cleared stationary obstacle and retains live footprints for the existing tricycle avoidance controller.

The mother selects a reachable stop with a wider navigation radius, a small recent destination history and a reserved destination check. Both babies follow the mother's bounded breadcrumb trail at different distances and use valid lateral catch-up positions. The mother slows, stops for a larger separation, and resumes when the babies close the gap. Side-stepping and progress-based rerouting accommodate crossing families. Bounded off-screen recovery is available after prolonged obstruction. The mini-map moves the four completed family markers with their mothers. The existing twelve actors are temporarily staged for the Friendship Hill story; ordinary navigation resumes during exploration.

A 12-minute simulation visited all five regions with all four families. Triceratops completed 24 stops, Brachiosaurus 19, Stegosaurus 23 and T. rex 24. It recorded seven mother waits, 24 baby catch-up events, a maximum separation of 9.41 world units and zero relocations in that run. A separate 12-minute simulation exercised the actual tricycle planner and three samples along the tricycle footprint against the four moving families. Noah visited all five regions and its state machine recorded 939 yielding ticks (about 15.7 s in total). The minimum sampled clearance was −0.035 world units between the circular footprint approximation and an animal.

## Bubble Play

Tap the lavender station. The existing controller routes both participants to separate standing anchors, resolves approach, and reserves the activity. The Nyet and standalone Noah rigs use individually timed pickup, dip, lift, blow and put-down poses. The right-hand skeletal grip positions each wand. Its ring sets the bubble origin. The offset starting times and 3.90- and 4.62-second pose cycles keep their movement independent.

The two instanced pools cap the visible bubbles at 20 in Low and 36 otherwise, with up to 14 pop effects. Bubbles drift and expire using game time. A touch or mouse click resolves the nearest visible target before ordinary playground interaction and only removes that target once. The HUD shows a localized hint and Stop Playing. Leaving or stopping returns both actors to validated ground and clears the pools. All six directed transitions with the three earlier rides are tested.

Bubble assets are procedural and live in the Playground's existing world chunk and shared art. Existing Nyet and Noah models are reused. The local cache includes the new activity automatically. An active activity, including its safe finish, holds automatic updates. Camera, enlarged map, background, portrait and ordinary pause use existing game state.

An instanced butterfly group adds small decorative movement around flowers in each of the two worlds. Its single draw call is shared across visible butterflies, and distance bounds reduce work in Low graphics.

## Validation

- **PASS — Input and regression.** TypeScript, ESLint and all 57 Vitest cases passed. Thirty-one broad Playwright cases passed. Two Dinosaur Land cases that timed out under parallel load passed on the final package, bringing the covered set to 33. The final focused run exercised 10 browser cases including Bubble Play, the waiting worker, saved preferences and the corrected dinosaur offline assets. Browser-specific tests skipped the alternate engine.
- **PASS — Posture and roaming.** The five-angle neutral and gait review verified the two adjusted heads and the three retained assets. Four browser sessions exercised all twelve models using completed saves offline. The full keyboard playthrough discovered and reunited all eight babies and played the Friendship Hill story. The two extended simulations measured routes, spacing and Noah yielding.
- **PASS — Bubble Play.** Mouse and touch popped rendered bubbles. Map and portrait paused active bubbles and mounts recovered safely. The renderer ran 588.5 seconds of active play at 844 × 390 in WebKit Low. The run hit its harness iteration limit shortly before the scripted 595-second minimum. Bubbles remained within the 20-item Low cap and the last retained sample recorded 161 touch pops, 1,121 expiries, 69 draw calls and about 128,461 triangles. The separate deterministic pool test covered 600 simulation seconds and disposal.
- **PASS — Build and installed PWA.** Final 0.5.0 build `f9ddeca28adebc1c`. A separate build matched all 47 package files byte for byte. The authorized Worker account and the final asset directory passed Wrangler's dry run. A real installed Chromium app using mobile viewport emulation upgraded once and reopened offline without losing its save.
- **NOT VERIFIED — Physical devices.** Frame rates were measured in desktop browser runners and varied with graphics load and concurrent tests. Physical iPhone, iPad and Android performance, long-run native browser heap usage and actual hardware cutouts were not measured.

## Evidence

The five-angle comparisons are in `test-results/refinement-rigs`. The family screenshots and recordings are under `test-results/refinement-families`, and the full Friendship Hill replay is under `test-results/refinement-campaign`. Final Bubble Play gameplay and recording are in `test-results/refinement-bubbles-final`. Screen size, offline touch and update captures are in `test-results/refinement-candidate`. The soak samples and installed-app evidence are in `test-results/refinement-soak` and `test-results/refinement-standalone`.

## Production — PASS

Cloudflare Worker `nyet` deployed version `ed5e0325-5413-443e-babc-dc69be01df35` from release commit `b03b8e46c924ad40f429a30886ab2a860356e05e`. Both live hosts served build `f9ddeca28adebc1c`. Forty assets on each host matched the tested package by SHA-256, including all five runtime dinosaur models. The two superseded asset URLs were absent.

A WebKit session on the old public build upgraded exactly once. It retained the 8/8 Dinosaur Land completion, the Jungle pickup and its explicitly selected Directional Buttons preference. The same session loaded both corrected GLBs, watched a reunited family depart, entered Happy Playground offline and ran Bubble Play to a safe stop. Screenshots and traces are in `test-results/refinement-production`.

[Per-model dinosaur inspection](DINOSAUR_POSTURE.md) · [Play in production](https://nyet.nagakeciks.my/) · [Cloudflare Worker](https://nyet.nagakeciks.workers.dev/)
