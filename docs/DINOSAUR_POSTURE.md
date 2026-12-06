# Dinosaur rig and posture validation

Blender MCP connected on port 9876 to Blender 5.3.0 with add-on 2.2. The active scene was unsaved and contained one light. The audit and correction ran in a separate background process. All five originals under `D:/Projects/Personal/Models/Kids/Cycling/Production/Models/dino` were inspected and preserved.

## Individual assets

| Original | Production file in `public/assets/characters/dinosaurs` | Source bytes | Previous → new runtime bytes | Imported rig and orientation | Finding |
| --- | --- | ---: | ---: | --- | --- |
| `brachiosaurus.glb` | `brachiosaurus_corrected.glb` | 5,899,856 | 1,133,148 → 1,134,816 | 29 joints. `head`, `neck2`, `neck1`, `neck_01`. Source −X forward, runtime +90° yaw maps it to +Z. | **PASS.** The snout already rotated off the body's sagittal plane in the neutral mesh. The same bias survived both gait clips. Head −43° and upper neck −9° in parent space restore alignment. |
| `stegosaurus.glb` | `stegosaurus_corrected.glb` | 7,781,384 | 2,437,772 → 2,439,436 | 62 joints. `head` and `neck1`. Source +Z forward. | **PASS.** The head was visibly off center with the mixer stopped and stayed turned during gait. Head −26° and neck −6° center the face with the body and plates. |
| `triceratops.glb` | `triceratops.glb` | 7,395,764 | 2,200,544 → 2,200,544 | 50 joints. `head`, `neck1`, `neck_01`, and `jaw`. Source +Z forward. | **PASS.** Horn, head and frill aligned to the torso in bind and gait frames. Existing curved tail and natural motion retained. |
| `Baby_T_Rex.glb` | `Baby_T_Rex.glb` | 1,796,236 | 1,796,236 → 1,796,236 | 27 joints. `Head`, `Neck_02`, `Neck_01`. Source +Z forward. | **PASS.** Neutral head centered on the spine with the custom hind-leg walk and run. Asset is byte-identical to the original. |
| `Mother_T_Rex.glb` | `Mother_T_Rex.glb` | 1,781,312 | 1,781,312 → 1,781,312 | Dedicated 27-joint adult rig with its own scale and `Head`, `Neck_02`, `Neck_01`. Source +Z forward. | **PASS.** Neutral alignment and adult gait reviewed independently. Asset is byte-identical to the original. |

The previous Brachiosaurus, Stegosaurus and Triceratops entries were texture-optimized versions of the originals. Their node hierarchies and animation channel declarations matched the original files. Blender's imported weight totals were within 0.01 of one on the skinned mesh vertices. All skeletons have inverse bind data. The two corrected production files retain that data, all original vertex weights, textures, materials and mesh topology. The new default joint rotations express the corrected neutral display pose relative to the original skinning reference. The same parent-space offset is baked into each targeted quaternion sampler, preserving duration, pitch, articulated gait and loop interpolation. The operation touches only the two named joints in each asset and the corresponding rotation tracks.

[Reproducible Blender script](../scripts/dinosaur-posture.py) authors the corrected rotations using Blender's quaternion math and re-imports both outputs to validate the named joints and clips. The packed GLB workflow retains the optimized WebP textures and does not introduce another decoder. The original GLBs stay in the source repository. The released offline inventory references only the new corrected filenames for those two species.

## Animation mapping

| Asset | Verified exported actions | Used in game |
| --- | --- | --- |
| Brachiosaurus, Stegosaurus, Triceratops | `Walking` 0.667 s, `Running` 0.375 s | Both gaits. `Rest` is a runtime loop holding the first corrected walk pose. |
| Baby T. rex | `Walk` 1.4 s, `Run` 0.8 s, `Idle` 3 s, `Happy` 2 s, `Nuzzle` 2 s, `Look_Around` 3 s, `Eat` 3 s, `Lie_Down` 1.5 s, `Sleep` 4 s, `Stand_Up` 1.5 s | Walk, run, idle, happy and nuzzle. |
| Mother T. rex | Same as baby except `Run` | Walk, idle, happy, nuzzle and authored `Look_Around`. |

The runtime leaves mixer time independent for each of the twelve clones. It restores the previous authored head pose before advancing the mixer, then stores the new authored pose before applying that frame's local glance. Glance range is species-specific and distributed across two or three neck and head joints. Gait glances are much smaller and nuzzle, happy, running and authored look-around own their joint poses. The other three mothers reuse their species' corrected or verified rig with uniform scaling. The dedicated adult T. rex stays separate.

Five-angle Three.js evidence includes front, both sides, rear and three-quarter views of all five production files. Bind, rest, walking and running captures are in `test-results/refinement-rigs`. Game captures by family and the twelve-instance model checks are in `test-results/refinement-families`.
