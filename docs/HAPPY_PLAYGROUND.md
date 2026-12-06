# Happy Playground

Happy Playground is a free-play world available on the first launch. Tap the slide, seesaw, double swing or Bubble Play station to invite Noah. Nyet and Noah each find a route to an approach anchor before playing. Tap Stop Playing to dismount safely. A completed activity offers Play Again. The normal tap-to-move, camera, touch controls and enlarged map are available.

## Equipment and coordination

- The slide has eight walk-up treads, a top platform, a curved chute and separate waiting and exit anchors. Nyet and Noah climb, sit and slide in turn. A stop request allows the current rider to finish and exit.
- The seesaw measures both seats and handles from the pivot transform. Its shared activity clock moves the beam and both participants through a gentle cycle before leveling off.
- The double swing uses two suspension pivots and adjacent seats. Each set of ropes, grips and foot targets follows its own pendulum transform. Stopping eases the swings to neutral before either character dismounts.
- At Bubble Play, both characters use hand-tracked wands at a solution table. Tap the floating bubbles while they blow more. Stop Playing puts both wands away and returns both characters to the paths.
- The locomotion system owns ground routes during approach. Controlled equipment poses own the display transforms during use. Nyet's validated ground position remains available for save or recovery. Another attraction can be queued during play and starts after the current one releases both participants.
- Free exploration resumes after dismounting. Noah uses standing poses and shared ground navigation nearby. The other four worlds continue to load the cycling rig and use the existing tricycle controller.
- The camera frames the selected attraction and eases back into the existing follow system. The mini-map shows the four attraction markers, both characters and the current activity. Its independent pause state freezes movement and phase time.

## Character assets

The original `Noah.glb` is 4,657,096 bytes with a 24-bone skin and `Running` and `Walking` clips. The supplied standalone production rig is a single 14,234-triangle character with 30 bones and no tricycle. Its 1,186,760-byte binary is copied unchanged from `Noah_Rigged.glb` to `public/assets/characters/noah/Noah_Playground.glb`.

| Exported standalone Noah clip | Duration |
| --- | ---: |
| `Standing_Idle` | 3.0 s |
| `Walk_Loop` | 1.2 s |
| `Run_Loop` | 0.8 s |
| `Celebrate_Standing` | 2.0 s |

Nyet keeps the exported `Running`, `Walking`, `Jump_Over_Obstacle` and `eating` clips for the existing adventures. Playground uses Nyet's normal grounded locomotion before engaging the equipment. The equipment uses runtime two-bone arm and leg posing on the imported neutral skeletons for both characters. Calibrated anchors drive stair treads, seated sliding, swing grips, seesaw handles and the transitions between standing and sitting. A new Blender export was unnecessary because both available rigs could reach the equipment targets at runtime.

## Progress, offline and updates

Playground joins the existing campaign as free play. Its saved data covers the last valid ground position and last played world. Activity time and seat attachment are transient. Reload restores standing exploration, with neutral equipment and a safe companion position. The game's existing origin, manifest identity and LocalStorage keys stay the same.

The shell includes the new menu artwork. The Playground download stages the terrain and activity chunk, Nyet's local model and decoder, and the standalone Noah rig through the existing revisioned asset inventory. Its download does not need Noah's cycling rig. Manual pause, map, portrait and background pauses freeze the same game-time clock. An active ride holds a waiting service worker until there is a safe update point. Returning to exploration and pausing allows the update to apply with the player safely on the ground.

## Source map

- `src/playground-layout.ts` defines terrain collision, equipment coordinates and the kinematic seat and grip anchors.
- `src/playground-play.ts` owns approach routes, turns, activity phases, stop and repeat.
- `src/playground-world.ts` builds the park and renders the shared movement state.
- `src/playground-rig.ts` aligns the actual arms and legs, and `src/playground-noah.ts` loads the on-foot character.
