# Dinosaur model inspection

The five files use one mesh, one material and one skin each. These measurements count GLB accessors and use the posed scene bounds in glTF units before NYET's uniform scale. The quadrupeds have diffuse, normal and packed surface images. The two T. rex models have one diffuse texture each.

| GLB | Source bytes | Runtime bytes | Triangles | Vertices | Bones | Width × height × depth |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `triceratops.glb` | 7,395,764 | 2,200,544 | 6,744 | 20,188 | 50 | .662 × .890 × 1.000 |
| `brachiosaurus.glb` | 5,899,856 | 1,133,148 | 1,974 | 5,916 | 29 | .940 × 1.000 × .409 |
| `stegosaurus.glb` | 7,781,384 | 2,437,772 | 7,574 | 22,678 | 62 | .440 × .703 × 1.000 |
| `Baby_T_Rex.glb` | 1,796,236 | 1,796,236 | 8,276 | 5,660 | 27 | .418 × .707 × 1.062 |
| `Mother_T_Rex.glb` | 1,781,312 | 1,781,312 | 8,276 | 5,660 | 27 | .753 × 1.272 × 1.911 |

| Family | Baby scale | Mother scale | Rendered baby / mother height | Baby / mother clearance radius |
| --- | ---: | ---: | --- | --- |
| Triceratops | 1.58 | 2.844 | 1.41 / 2.53 | .62 / 1.27 |
| Brachiosaurus | 1.48 | 2.96 | 1.48 / 2.96 | .72 / 1.74 |
| Stegosaurus | 1.85 | 3.33 | 1.30 / 2.34 | .65 / 1.30 |
| T. rex | 1.81 | 1.90 | 1.28 / 2.42 | .64 / 1.63 |

The Brachiosaurus faces authored −X. Three.js rotates it by +90° to match the game's +Z forward. The other four files face +Z. The loader centers the ground footprint and offsets the model by its measured lowest point. The T. rex mother was recalibrated using the actual skinned scene bounds.

All three quadruped rigs use `purebind_armature` and the clips `Walking` (0.667 s) and `Running` (0.375 s). Their standing pose samples the first frame of `Walking`. Discovery, reunion and celebration use a gentle turn and heart effect with that rest pose. Their walk clips are in place. The run clips have small cyclical root motion that stays inside the visual rig.

The T. rex rigs use `T_Rex_Rig` with a `Root` bone and authored dinosaur locomotion. Both contain `Eat` (3 s), `Happy` (2 s), `Idle` (3 s), `Lie_Down` (1.5 s), `Look_Around` (3 s), `Nuzzle` (2 s), `Sleep` (4 s), `Stand_Up` (1.5 s) and `Walk` (1.4 s). The baby also contains `Run` (0.8 s). The root stays fixed while the pelvis has small looping motion. Gameplay uses `Idle`, `Walk`, baby `Run`, `Happy` for discovery and celebration, and `Nuzzle` for reunion. Three.js owns world motion.

The runtime files are under `public/assets/characters/dinosaurs/`. Each unique GLB loads once per world entry. Its instances share geometry, textures, materials and clips, and use independent cloned skeletons and mixers. The two original 1024 × 1024 PNG T. rex models are bundled byte-for-byte. The quadrupeds’ 2048 × 2048 JPG/PNG textures were resized to 1024 × 1024 WebP with `EXT_texture_webp`. Normal and packed surface maps are encoded losslessly after resize. The equivalent vertex, index, skeletal and animation buffers are unchanged. The five runtime files total 9,349,012 bytes versus 24,654,552 original bytes. Source files stayed in their supplied directory. No Blender corrections were required.

To rebuild the three texture derivatives, run `node scripts/dinosaur-textures.mjs <source-directory> public/assets/characters/dinosaurs <cwebp-executable>`. The card image was rendered from the actual Brachiosaurus family in Giant Tree Valley.
