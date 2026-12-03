# NYET Phase 1.1 | Character, camera and touch controls

## Supplied and runtime models

| Property | Supplied GLB |
| --- | --- |
| Source | `D:\Projects\Personal\Models\Kids\Monkey.glb` |
| Format and generator | glTF 2.0, glTF-Transform v4.2.1 |
| Size | 11,520,120 bytes |
| Mesh | One mesh, 6,140 vertices, 3,071 triangles |
| Skin | One skin, 32 joints |
| Materials | One double-sided baked PBR material |
| Required mesh extensions | EXT_meshopt_compression, KHR_mesh_quantization |
| Albedo | 2048 × 2048 WebP, 362,642 bytes |
| Tangent-space normal | 2048 × 2048 PNG, 9,636,700 bytes |
| Metallic and roughness | 2048 × 2048 WebP, 1,347,412 bytes |
| Original SHA-256 | `A91AEEF35AD49C38E14B77B2A6DC3A42E5064342A9DA181B8810A05BF66D773C` |

The shipped GLB weighs 8,195,204 bytes, a 28.9% reduction from the supplied animated file. The separate derivative changes the normal image to lossless WebP with its own EXT_texture_webp declaration. All 2048 × 2048 × 4 decoded values matched in WebKit. Both versions rendered with the same plush appearance in WebKit comparison screenshots. GPU texture dimensions stay the same. No geometry, UV, skin, skeleton, other images, animation channels or source clip durations were changed. [WebP encoder reference](https://developers.google.com/speed/webp/docs/cwebp)

The old static Phase 1 asset is backed up locally at `.tooling/monkey-phase-1.glb`. The exact supplied animated input also remains intact outside the repository, with a local backup at `.tooling/monkey-animated-original.glb`. The production PWA uses a new asset path and a content-versioned precache.

[Character animation details](CHARACTER_ANIMATIONS.md)

## Camera and controls

The follow camera uses the character's 2.27-unit height to set its distance, and targets around 0.77 times that height. The normal field of view is 49° on landscape layouts and 53° on portrait layouts. The follow angle is fixed with a small amount of movement look-ahead. Close, Normal and Wide are saved options. Foreground scenery fades around the sightline while keeping the original collision volumes.

Fresh touch profiles use SVG directional buttons on the left and an icon-only jump control on the right. A saved joystick or reversed layout stays selected. Pointer capture handles held buttons and multi-touch. CSS and scoped event handlers suppress long-press context menus, drag, selection and viewport gestures on the play canvas and controls. Menus keep ordinary browser accessibility and zoom.

## Verification and release

Strict TypeScript, ESLint, 16 unit tests, 18 browser cases, the production build and Wrangler dry run passed. The suite skipped 12 engine-specific duplicates. The development build loaded the compressed supplied GLB in WebKit. The production browser checks rendered the derivative, detected all three source clips, verified that limb poses changed during Running, and observed Idle and the adapted one-shot jump. Chromium verified default phone controls, touch picking and analog Walking. The desktop, portrait phone, landscape phone, and tablet screenshots were inspected, along with a short touch gameplay recording.

| Short WebKit preview on Windows | Projected standing height | Mean frame rate |
| --- | ---: | ---: |
| 1366 × 768 desktop | 26.8% | 26.5 FPS |
| 1024 × 768 tablet landscape | 26.8% | 31.2 FPS |
| 820 × 1180 tablet portrait | 21.8% | 24.3 FPS |
| 844 × 390 phone landscape | 26.8% | 54.3 FPS |
| 390 × 844 phone portrait | 21.8% | 45.0 FPS |

These were short emulated viewport samples taken while other browser tests ran. The full WebKit keyboard adventure averaged 52.7 FPS and the full Chromium emulated touchscreen adventure averaged 30.4 FPS. Sustained desktop and physical mobile frame rates, native mobile long-press behavior and exact foot slip on hardware remain unverified. Vite reports the existing main-bundle size advisory. The decoder is packaged with the app and the optimized asset is below the Worker upload limit.

The production build from Git commit 93c78ae was pushed to nagakeciks/nyet and deployed to the nyet Cloudflare Worker under version 3f1ef720-2cd9-47fa-9358-42705a91d1e0. The live GLB SHA-256 is 5195b3a9c847a04434a4e34955e68d7be431292bd9b838479ff27e5c0c9c0843. Live WebKit rendered all three clips, ran with the skeletal animation, played the jump and restored one saved banana offline. [Play NYET](https://nyet.nagakeciks.workers.dev)
