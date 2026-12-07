# Swing animation state regression

## Root cause

The 0.5.0 Playground applied swing hand grips, knee bend and pelvis placement directly to the same Nyet skeleton used in other worlds. It prepared that skeleton by activating the standing mixer action. On a direct world switch, the Playground released its world objects while the mixer and bones retained that pose. The ordinary `Idle` clip only keys the head and upper spine, so it leaves arms, knees and pelvis at their current values. When a gait action bound those joints with the swing pose still present, Three.js saved the altered values as the action binding baseline. Walking and running covered the problem until the gait faded out.

The ordinary Stop Playing path eased the swing to neutral and reduced the seated pose blend during dismount. That happened to restore the original stance closely enough for the next gait to capture a clean baseline. A cold launch, including a representative existing Dinosaur Land save and no previous Playground visit, began in the correct stance. The issue was reproduced by pausing an active swing, switching directly to Dinosaur Land, and moving then releasing the joystick. The seated pose leaked across worlds in that session. The save only records ground progress, so it did not contain the affected bone rotations.

## Fix

- `src/animation.ts` holds one owner for Nyet's locomotion, cinematic or Playground animation. It stops and clears the previous actions and fade bookkeeping before copying the imported bone rotations, translations and scales at ownership boundaries. The original head-and-spine Idle continues to animate the standing reference. Cadenced slide movement can use a mixer action under Playground ownership, while seated inverse kinematics owns its bones exclusively.
- `src/character.ts` applies the ride pose through that owner and restores the root, visual offset and shadow in the ordinary character path. `src/playground-world.ts` releases the override at activity completion, reset, menu and world disposal.
- `src/playground-rig.ts` and `src/playground-noah.ts` restore the separately captured pose for Noah before his standing or walking mixer resumes. Nyet, Noah and the story characters retain independent skeletons and mixers.
- `src/game.ts` exposes read-only pose inspection through the existing `?qa` route. The recorded state includes owner, locomotion mode, active and outgoing action weights, enabled and paused flags, loop and clamp settings, local pelvis and limb transforms, and character root placement.

Blender was unnecessary. The monkey GLB matched the previous release byte for byte. No changes to the authored skin, neutral posture or available clips were needed.

## Evidence and validation

The before sequence is in `test-results/swing-before` and the matching final-build sequence is in `test-results/swing-after`. Both contain actual WebKit gameplay recordings and screenshots of the cold launch, swing, direct world switch, joystick stop and safe Stop Playing path.

The recorded stress run in `test-results/swing-final` verified 50 movement-to-idle stops and ten swing entries and exits. The ten included three direct switches mid-ride and seven normal stops. A separate active swing was exited through the main menu. The new idle checks compared both arms, hands, legs, feet and pelvis with the imported transforms and verified a grounded root with a single fully weighted Idle action. A fresh separate save stood correctly in each of the five worlds, landed from jumps, and returned from portrait. Neither test needed to play the swing to initialize ordinary standing.

TypeScript, ESLint, 57 Vitest tests and 29 Playwright browser cases passed. Coverage included the full Dinosaur Land campaign, the picnic-to-exploration handoff, both control schemes, each Playground activity, paused and offline saves, and updates deferred across equipment use. A separate rendered tap-to-move check confirmed neutral Idle after arriving. An installed Chromium PWA with mobile viewport emulation upgraded once and reopened offline with its save. The final production build is 0.5.1, fingerprint `0ce578cf51f9a7b2`. An independent build matched all 47 files byte for byte. Wrangler validated the authorized account and passed its dry run.

Physical-device testing remains unverified. Mobile coverage used desktop browser emulation with real pointer and touch input.

## Production — PASS

The Cloudflare Worker deployed build `0ce578cf51f9a7b2` as version `dee2c29c-195e-475c-b471-c546e71f1bbc` from code commit `d691ffd7dd75e2a0209552533deeecb44889b38b`. The custom domain and Worker endpoint served the expected build and 40 verified runtime assets each.

The live WebKit canary upgraded from 0.5.0 with one automatic reload, retained existing Jungle and Dinosaur Land records, and stood correctly when it entered Dinosaur Land. It then entered a swing and switched directly back to Dinosaur Land while the swing was active. Joystick movement and release left a single fully weighted Idle action and the imported standing transforms. The production proof and screenshots are in `test-results/swing-production`.

[Production game](https://nyet.nagakeciks.my/) · [Worker](https://nyet.nagakeciks.workers.dev/) · [Code commit](https://github.com/nagakeciks/nyet/commit/d691ffd7dd75e2a0209552533deeecb44889b38b)
