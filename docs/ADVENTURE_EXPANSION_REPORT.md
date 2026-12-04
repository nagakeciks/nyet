# Multi-world adventure expansion

This release adds the supplied Draco monkey, full Banana Jungle picnic, Sunny Beach with sixty shells and a sandcastle finale, world selection, campaign migration, Hybrid Smart Follow and a mobile landscape gate.

## Validation and limitations

The release build passed typecheck, lint and 25 Vitest cases. Playwright covered 24 scenarios, with 16 browser-specific exclusions. The full run passed 23 scenarios and exposed a rapid camera-drag issue. The revision accumulates every pointer delta before the next frame. The subsequent input and camera run passed all 10 applicable cases, including the corrected drag check. The final Wrangler dry run passed.

- The supplied GLB decoded in Blender and in the browser with local Draco resources. The production browser exercised the 32-joint rig and shared materials. The village fixture verified a real seated eating clip on all five characters and story interruption during portrait rotation.
- The unit suite covers shell totals and route reachability, water and boundary collision, campaign migration and story timing. Browser tests cover both complete collection paths, camera behavior, touch controls, loading, orientation and the production offline cache.
- The friendly monkeys use original colors on small scarf accessories. Picnic entry and hand-offs use staged cuts and poses. The sandcastle scene uses a procedural gesture and staged props. The original source model stays intact.
- Browser device dimensions are emulated. Measurements depend on the host GPU and browser. Physical phones and tablets require separate validation.

In the local browser suite, the full Jungle route averaged approximately 48 fps with desktop WebKit and 27 fps with the Chromium phone viewport. The completion frames drew 143 and 137 calls respectively. These are host measurements taken during gameplay and rendering, and include test input overhead.

The Draco model fits Cloudflare Workers Static Assets’ 25 MiB per-file limit. The repository includes only the authorized runtime GLB. The editable Blender project and local browser captures are stored separately. [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/)

See [Character animations](CHARACTER_ANIMATIONS.md), [Camera](CAMERA_SYSTEM.md), [World progression](WORLD_PROGRESSION.md), [Banana Jungle picnic](BANANA_JUNGLE_ENDING.md), [Sunny Beach](SUNNY_BEACH.md) and [Orientation](ORIENTATION_SYSTEM.md).

## Production verification

Runtime commit `be77bad0596ca90d7181f3c06e0bf7ac8fc1096e` was pushed to GitHub main. The existing Cloudflare Worker `nyet` deployed version `7b04e534-b482-4d8c-a833-6e1be41bb6eb` with offline cache `nyet-7e01f0c59abc9ef3` on December 4, 2026. [Live game](https://nyet.nagakeciks.workers.dev/)

Live WebKit verified the authorized model checksum and decoder, all 19 cached game files, the landscape manifest, the retired voice endpoint, and migration of the 60-bananas save. All five monkeys performed the picnic animation, portrait rotation paused the story, and the resulting unlock opened Sunny Beach offline. Local screenshots, video and the production request log are under `test-results/expansion`.
