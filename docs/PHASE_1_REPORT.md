# NYET Phase 1 implementation report

## Implementation

NYET 0.1.0 runs as a full-screen Three.js game. The player walks a continuous 180 × 120-unit jungle, collects bananas, sees automatic checkpoint landmarks, and visits the treasure village. The winding primary route measures about 511 units. The route exceeds the original 300–450-unit design target to make room for the winding paths, bridges and distinct zone layouts. Fifteen bananas sit on side routes.

| Zone | Primary route | Side route | Total |
| --- | ---: | ---: | ---: |
| Monkey’s Home | 8 | 2 | 10 |
| Banana Forest | 11 | 4 | 15 |
| Mushroom Trail | 7 | 3 | 10 |
| Waterfall Garden | 11 | 4 | 15 |
| Treasure Village | 8 | 2 | 10 |
| **Total** | **45** | **15** | **60** |

The game includes keyboard controls, a touchscreen joystick and a directional pad. English and Bahasa Melayu cover the menus, HUD, world signposts, prompts and victory screen. Settings cover left-handed controls, size, opacity, joystick dead zone, graphics, music and effects. Background music and cues use original Web Audio synthesis. Progress survives ordinary reloads and application updates through versioned LocalStorage. A collision-aware hint can route to collectibles or the chest.

## Supplied monkey model

| Property | Observed |
| --- | --- |
| Source | `D:\Projects\Personal\Models\Kids\Monkey.glb` |
| Bundled location | `public/assets/models/monkey.glb` |
| File size | 8,686,856 bytes, about 8.28 MiB |
| Format | glTF 2.0 binary, exported with Khronos glTF Blender I/O 5.3.43 |
| Geometry | 63,253 position vertices, 150,000 indices, 50,000 triangles |
| Meshes and materials | One mesh, one triangle primitive, one double-sided baked PBR material |
| Textures | Three embedded 2048 × 2048 images. The albedo is JPEG. The tangent-space normal and metallic-roughness images are PNG. |
| Source dimensions | About 1.245 × 1.887 × 0.599 units on X, Y and Z |
| Orientation | Y up and face toward +Z in the browser |
| Origin | Mesh node at GLB origin, with no authored node transform |
| Source ground clearance | Lowest Y is −0.951335. The origin is near the visual center. |
| Runtime alignment | Uniform scale to 2.27 units high, horizontally centered, with the visual base at terrain height. Collision radius is 0.49 units. |
| Rig and animation | No skin, armature or animation clips. |

The original and bundled copies have identical SHA-256 digests, `782DC6FC76D2E3EF88A461422CEDDB0025C280BA14BF5D1234998083BBE15C63`. The original file was left intact. GLTFLoader uses the bundled copy and validates the expected embedded material maps. The renderer preserves the source material assignments and proportions. Character motion uses procedural breathing, sway, walking bounce, jump and landing response, and celebration. The controller also supports blended named clips when available.

Blender 5.3.0 was available locally. A future rig can retain the current UVs and unmodified material, then export named clips alongside the same rest pose and foot pivot.

## Boundary design

The player has a radius-aware horizontal collider and separate vertical motion. Ground height is continuous and includes the profiles for the two bridge approaches. Fixed 120 Hz movement steps check full displacement and slide on clear axes. World bounds, solid props, railings, pond and waterfall exclusions apply at every jump height. Fences, dense vegetation, rock borders and bridge rails make the limits visible. The player’s last valid grounded center is stored separately from animation and can recover an invalid position without changing collected IDs.

Vitest exercises input normalization and speed, jumping and landing, solid obstacles, fence and bridge rail collisions, direct and diagonal bounds, water from four directions, varied frame times, defensive position recovery, all configured route segments, walkable reachability for each banana/checkpoint/chest, save and settings validation, duplicate prevention and one-time victory.

## Verification

The production build produces a self-contained offline package with seven precached files. The staged GLB is below the 25 MiB Workers Static Assets limit. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

### Automated checks

Strict TypeScript, ESLint, 10 Vitest tests across two files, Vite production build and Wrangler dry run passed. The JavaScript bundle is about 709 kB uncompressed and 189 kB gzip. Vite reports its 700 kB chunk-size advisory.

### Browser gameplay and boundaries

A WebKit keyboard run and a Chromium touch run each reached victory with all 60 bananas and all five checkpoints without jumping. The runs followed normal input events and used read-only telemetry for assertions. They verified the locked chest, opening the chest after collection and continuing to explore. The keyboard run also verified restart confirmation and reported no unexpected page or console errors.

Chromium passed simultaneous joystick movement and jumping, directional-pad diagonals, releasing one direction, pointer cancellation, left-handed settings and progress restoration. It used native browser touch for multi-touch and one isolated PointerEvent for independently releasing a direction. Four separate WebKit scenarios restored valid positions near a fence, bridge rail, pond and outer edge, then walked and jumped against them using real keyboard input. Each kept the player on valid ground and preserved the saved collectible.

### Responsive and offline checks

Chromium and WebKit each passed all ten requested viewport sizes, including the orientation-change check. The two viewport contact sheets and individual captures were inspected. The final camera revision was rechecked near the bridge and pond. Both engines verified Malay settings, manifest icons, cache population, and a reload and movement with the network disabled. Both handled a failed GLB request with an explicit retry. The local preview returned HTTP 200 for the homepage, manifest, service worker and exact GLB path. The model was served as `model/gltf-binary`.

Screenshots are under `test-results/visual`, with device contact sheets under `test-results` and test-specific captures in the Playwright output directories.

### Performance

A short WebKit laptop smoke run averaged about 56–61 FPS. The full runs under concurrent test load averaged about 14 FPS in WebKit and 16–17 FPS in Chromium’s emulated mobile viewport. The Chromium victory frame reported 62 draw calls and 211,230 triangles. The longer concurrent runs fell below the target and do not establish physical-device performance. The game reduces canvas resolution, foliage, shadow work and effects in Low quality.

## GitHub and deployment

The local repository was initialized on `main` after GitHub returned no refs. The origin is `https://github.com/nagakeciks/nyet.git`.

The local implementation is recorded in 9f2fbde (game and project setup) and 3c3b115 (camera, touch dead zone, and boundary regression coverage). The report is a separate documentation commit.

The owner confirmed public distribution permission for the optimized model. Commit 44767c0 added the byte-identical GLB at its documented path. The published build includes commit 52f8ac7, which caches the canonical homepage to support offline reloads on Cloudflare Workers.

The nyet Worker was deployed and verified on 3 December 2026. The active release is version 6ae0d94c-17cd-4d6b-8d43-1178f4c82519. Production HTTP checks verified the homepage, exact JavaScript bundle and service worker, PWA manifest, and exact SHA-256 of the published GLB. A fresh WebKit session rendered the supplied monkey, collected a banana and restored the same progress after reloading with the network disabled. [Live game](https://nyet.nagakeciks.workers.dev)

## Limits and Phase 2

- The 10–15 minute child playtime target needs observation with the intended age group.
- Test browsers used viewport and touch emulation on Windows. Physical phone, tablet, Safari Home Screen installation and sustained hardware FPS remain unverified.
- The GLB contains three uncompressed-on-GPU 2K image maps. Further texture optimization should preserve the plush face, fur and fabric. Rigged movement, waving and celebration can follow after the rest pose and published-asset rights are settled.
- Test the camera around dense foreground foliage and calibrate Auto graphics on low-power mobile hardware before making a device performance claim.
