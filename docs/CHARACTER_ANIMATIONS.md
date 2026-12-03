# Character animations

The browser loads `public/assets/models/monkey-animated.glb` with Three.js GLTFLoader and its bundled MeshoptDecoder. It normalizes the neutral mesh from 1 source unit to 2.27 world units. The original feet are at source Y = 0, and the character faces +Z. The scene uses the existing skin and its 32 joints. The physics controller owns position, facing, ground contact and collision.

| Name | Source duration | Playback |
| --- | ---: | --- |
| Running | 0.6333 s | Default keyboard, directional pad, fast joystick, navigation and regular voice travel |
| Walking | 1.0333 s | Slow analog movement and optional slow voice travel |
| Jump_Over_Obstacle | 2.0000 s | One-shot gameplay adaptation of the supplied jump |
| Idle | 3.6000 s | Runtime loop on the existing head and upper spine, based on the neutral pose |

The original GLB contains the first three clips. Idle is generated in TypeScript, using a small looping head shift and spine motion. The runtime lists the contents of the GLB as loaded. Wave, dance, sit and stand-up remain unavailable as voice actions. The existing victory effects still work.

## Locomotion and jump

Running and Walking are in-place loops. The measured hip Z ranges were 0.0327 and 0.0227 source units respectively, with matching start/end positions. Both keep their local translation, rotation and scale channels. Running enters at 55% of maximum resolved speed and exits below 45%. Base speed remains 7.2 world units per second. The playback references are 5.1 world units per second for Running and 2.25 for Walking, with rate bounds to keep both gaits readable. Transition time is about 190 ms during ordinary locomotion.

The original jump had about 2.42 units of forward travel, 0.187 of lateral range and 0.394 of hip vertical range. Takeoff develops around 0.4 s, the feet reach their highest position around 0.8 s, impact occurs around 1.18 s and usable recovery continues to about 1.62 s. The runtime adapts source seconds 0.30–1.62 to an approximately 0.835-second clip with takeoff, apex, landing and recovery anchors. It fixes only the hips' horizontal channel to its neutral position and subtracts the sampled source foot-height envelope from the hip Y track. Lower-body bending and local skeletal offsets remain in the pose. The original clip and its two-second duration remain embedded.

Blender 5.3 reopened a temporary decompressed inspection copy and read the original three actions against the 32-bone armature. Front, side and three-quarter previews are stored locally under `test-results/animated-character/blender`. No Blender rig edits were needed.
