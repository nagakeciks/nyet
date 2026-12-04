# World 3 progression and validation

Rainbow Island becomes selectable after the Sunny Beach story completes. The Beach completion screen offers **Next Adventure**. World 3 records each stripe immediately and saves checkpoints for recovery. After all seven are found, Rainbow Hill becomes the active destination. The completion menu offers **Continue Exploring**, **Replay Story**, and **World Map**.

## Local checks

- **PASS.** Ground navigation reached all stripes, checkpoints and Rainbow Hill. Jump tests exercised the lagoon, pond edge, cave columns and perimeter fence. Both bridge decks are walkable.
- **PASS.** Two seeded 12-minute Noah simulations each reached all seven named zones. Every moving step matched rear-axle geometry and respected the tricycle footprint and Rainbow Hill exclusion.
- **PASS.** An unfinished Beach story keeps World 3 locked even with all 60 coconuts. An island save restored a three-stripe pickup order, active world and checkpoint, and retained the completed Beach campaign.

## Scope

Physical-device tests require a real Android or iOS device. Browser viewport emulation is reported separately.

## Browser and visual checks

- **PASS.** The final build passed both focused Playwright cases in Chromium and WebKit. The full island journey finished a legacy Beach story, entered World 3, collected stripes in reverse order, reloaded a 3-of-7 save, paused through the map, restored the rainbow and replayed the ending. After completion, a reload retained the achievement and all seven stripes.
- **PASS.** On the same final build, native touch exercised the joystick in both horizontal directions and the jump button. The canvas and HUD fit 667 × 375, 844 × 390, 926 × 428, 1024 × 768, 1366 × 768 and 1920 × 1080. Portrait blocked movement. A separate Malay playthrough showed the translated map and ending, and verified the story timer stopped in portrait.
- **PASS.** A landscape touch tap collected the Violet Stripe, lit its HUD slot and removed its marker. The seven colour zones, selection card, partial and full HUD, map, restoration and completed scene were captured and reviewed.
- **PASS.** A live browser tour recorded Noah yielding and resuming with `Pedal_Loop_Fast`. It reached Violet Flower Field, Blue Waterfall Lagoon, Green Giant Tree Grove, Orange Pumpkin Patch, Red Garden, Yellow Sunflower Meadow and Indigo Crystal Cave in 186 seconds after setting out. Opening the enlarged map froze crank phase. Nyet's collection stayed empty during the tour.
- **PASS.** Strict TypeScript, ESLint and 41 Vitest tests passed on the final source. The production package precaches 23 files under `nyet-086cc46aef58c5fc`.

The visual review and recordings are under `test-results/rainbow-island` and `test-results/rainbow-island-final-recordings`. The setting was desktop browser emulation. **NOT VERIFIED** on physical Android or iOS devices.

The broad Playwright run passed 31 cases, including all earlier-world regressions, with 22 cases intentionally scoped to the other browser. One new test sampled the player before the map click. The player moved 0.044 world units while slowing down before the pause. The corrected assertion samples after the map opens. The complete World 3 route passed again with that correction on the final package, accounting for all 32 applicable browser cases across the runs.

## Matched performance sample

| World | Frames per second | Draw calls | Triangles |
| --- | --- | --- | --- |
| Banana Jungle | 27.1 | 202 | 227,765 |
| Sunny Beach | 31.3 | 330 | 156,798 |
| Rainbow Island | 34.8 | 51 | 359,413 |

The exact production package was measured in WebKit at 844 × 390, Low quality, 0.68 renderer pixel ratio, and Noah visible in each warm entry scene. Each sample ran for 2.4 seconds on the Windows host. Rainbow Island rendered fewer draws and more triangles in this sample. Physical-device and sustained play performance remain unverified.

## Production release

- **PASS.** GitHub `main` received [`d8987ec`](https://github.com/nagakeciks/nyet/commit/d8987ec43841d41b3be363487ba3bad8749567da). Wrangler confirmed the account, accepted the dry run and deployed Worker version `66c79719-ba15-4de0-b6b6-e75c7408f15a`.
- **PASS.** Both production domains served the new HTML, cache version and all nine checked asset URLs. The inspected assets include the Island bundle and card, the entry JavaScript, Noah runtime, both character models and the local Draco decoder. [Custom domain](https://nyet.nagakeciks.my/) · [Worker URL](https://nyet.nagakeciks.workers.dev/)
- **PASS.** A browser already running the prior live custom-domain release installed the new 23-file cache, preserved a completed Sunny Beach save, unlocked Rainbow Island and reloaded the island with Noah offline.
- **PASS.** On the live Worker, a full WebKit run unlocked Rainbow Island, collected all seven stripes in reverse order, restored the rainbow, replayed the story and resumed the completed campaign after reload. The live custom-domain smoke test also completed the picnic and sandcastle stories.
