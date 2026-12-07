# Playable characters

Choose a world, then select Nyet or Noah. The portrait button moves control to the other character during safe exploration. Switches keep each character at their current valid position and transfer movement, collection, interaction, camera and map ownership. The camera eases between nearby positions and fades across longer transfers. In-progress jumps, landings, reunion transactions and Playground activities finish before a switch can occur.

## Models and movement

| Asset | Runtime use |
| --- | --- |
| `monkey-draco.glb` | Nyet, including the existing procedural Playground rig and monkey story poses |
| `Noah.glb` | Noah on foot during exploration, jumping and standing story appearances |
| `Noah_Playground.glb` | Noah's validated equipment variant with hand and fingertip grip bones |
| `Noah_Cycling_Mobile.glb` | Noah's autonomous tricycle companion in the four adventure worlds |

The standalone Noah GLB is 4,693,492 bytes and has one 24-joint skin, a 11,104-vertex primitive, an embedded textured material and no required compression extension. Its SHA-256 is `bc25804f57233ef0b9ce28c60aca6744d32dc2dbd8b9184883f05a91abb2d298`. The model is Y-up and faces +Z. The runtime fits the source standing bounds to 2.20 world units, aligns their bottom with the terrain and uses the character height for camera framing. Nyet stays at 2.27 world units. Portraits were rendered from the corresponding game rigs.

| Noah locomotion | Clip | Source duration |
| --- | --- | --- |
| Idle | Relaxed standing reference and subtle head and spine motion | 3.6 s runtime loop |
| Walking | `Walking` | 1.033 s |
| Running | `Running` | 0.633 s |
| Jumping | `Jump_Over_Obstacle_2` | 0.867 s |

Noah's imported stance grounds the feet and holds the arms away from the body. At initialization the runtime lowers the upper arms, then snapshots that pose as the stable reference for the idle action. This keeps the leg alignment and gives full locomotion actions their original animation tracks. Sampling the planted toes at playable scale gives stride references of 1.70 world units per second for Walking and 5.95 for Running. Both characters use the radius-aware fixed-step controller, with a 7.2-unit speed limit, a 6.9-unit launch speed and gravity of 20. The authored Noah jump translates the hip forward by 174.59 armature units and rises by 22.68 units. The runtime removes the horizontal travel and the broad airborne rise from the hip track, retains the local limb and landing poses, and plays the result once over 0.835 seconds. The player's world position remains authoritative through takeoff, flight and landing.

## Character ownership

`CharacterParty` holds independent grounded motion for each identity. A walking companion uses collision-validated ground routes, avoids nearby wildlife, and catches up at a faster pace when separated. Noah keeps his existing tricycle search and mechanical runtime when Nyet is active. Releasing the bike promotes Noah's current valid ground location to his playable position. Remounts require clearance for all three footprint circles and room from the player and wildlife. Noah stays on foot while he looks for suitable terrain.

Each foot rig has an independent mixer and neutral transforms. The Playground temporarily controls both actors for mounting, playing and dismounting. Its two rider slots follow the selected player and companion, with visual rigs selected by character identity. Noah's 31-joint activity variant supplies the grip joints for the rides. The standalone mesh resumes as soon as the activity no longer owns his pose. Story scenes keep the original five monkeys and their props. Noah joins as a walking or standing guest when selected. Dinosaur followers keep their positions and family IDs when the player changes. The rescue system clears the previous trail and routes unreunited babies toward the new player. Reunited babies stay with their mothers.

## Saves and offline play

`nyet.settings.v1` records `activeCharacterId`. The existing campaign keeps one progression record per world. It can also store the character associated with the player's last safe ground position and a validated companion position and facing. A companion may include a cycling flag. Older saves default to Nyet and retain their existing progress and achievements. Continue Adventure resolves the saved character to the last valid ground position. Ride poses and mid-jump positions are temporary. Updates defer during character transfers and activities and use the same safe save path before restarting the app.

The cached menu includes both portraits. Each adventure pack references the shared playable GLBs and decoder, and the service worker verifies them before marking the world Offline Ready. Story worlds include the existing cyclist payload and Happy Playground includes Noah's equipment variant. Online world loading can proceed while the service worker connects and prepares the offline copy.

[Character validation](CHARACTER_QA_REPORT.md)
