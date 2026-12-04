# Noah cycling integration

NYET uses the supplied `Noah_Cycling_Mobile.glb`. It is glTF 2.0 exported by Khronos glTF Blender I/O v5.3.43. The 1,692,400-byte file contains 22 meshes, 23,360 triangles, one skin, two embedded JPEG textures and no compression extensions. SHA-256 is `2525275e3b4a6d82c644386cffeecb494031191cd962a968fdc798b17be75215`. The original source files remain in the production asset folder.

| Exact clip | Seconds |
| --- | ---: |
| Standing_Idle | 3.0 |
| Walk_Loop | 1.2 |
| Run_Loop | 0.8 |
| Sit_Idle | 3.0 |
| Pedal_Start | 1.0 |
| Pedal_Loop_Slow | 2.0 |
| Pedal_Loop | 1.2 |
| Pedal_Loop_Fast | 0.8 |
| Brake_Stop | 1.0 |
| Steer_Left | 1.6 |
| Steer_Right | 1.6 |
| Pedal_Loop_Left_Max | 1.2 |
| Pedal_Loop_Right_Max | 1.2 |
| Look_Around | 3.0 |
| Celebrate_Seated | 3.0 |
| Celebrate_Standing | 2.0 |

A plain GLTFLoader loads Noah after gameplay starts. One cached model supplies either world, and the active instance uses independent bones with shared mesh geometry and textures. The existing Draco monkey loader is separate. An unavailable Noah asset logs a warning while the adventure remains playable.

The supplied RuntimeCycling module accepts the selected center clip, exports its original mechanical dimensions and can accumulate phase without posing. NYET directly samples `Pedal_Loop_Fast` by normalized crank phase. The left and right maximum-steer clips blend at that same phase. The mechanical pass rotates the front wheel and crank together, counter-rotates the pedal platforms, and advances each rear wheel from its own resolved travel. The original two-bone solver keeps hand and foot contacts aligned and preserves the authored grip rotation.

The original parameters are ±23° of steering, 0.150 m front radius, 0.125 m rear radius, 0.238 m rear half-track and 0.634 m wheelbase. The 0.8-second loop corresponds to 75 RPM at about 1.18 m/s authored front-wheel speed. The model keeps +Z forward and uses uniform 1.8× world scale. Pitch follows the terrain under both axles. The runtime estimates inside and outside wheel travel from the validated rear-axle motion.

The normalized fast and canonical samples differed by at most about 1.37° on a rotation track and 2.75 mm on a linear track. Across 252 phase and steering samples at authored scale, the largest solved hand or foot target error was about 0.044 mm. Runtime tests also exercise a rotated and uniformly scaled rig. Visible animation is sampled after bounded simulation substeps. Offscreen movement still accumulates every wheel angle.

Start and stop use speed ramps and a phase-preserving seated hold. The authored Pedal_Start and Brake_Stop remain in the GLB for future uses at their matching phases. This release uses the sampled cycling pose through arbitrary stops and starts.
