# Adventure refinement report

| Area | Result and evidence |
| --- | --- |
| Ground arrow | **PASS.** `Game.makeArrow` drew an always-on-top ShapeGeometry for the next hint waypoint. The frame positioned it near Nyet until the target changed, including on the picnic objective. Hints now highlight their target on the map. The compact map still shows Nyet's heading and tap-to-move still shows its temporary ring. The old Village Treasure sign now reads Picnic or Berkelah. |
| Picnic | **PASS.** Five independent yellow banana props follow the authored right wrist and use the existing seated eating clip with staggered timing. Rendered close-ups and front, left, right and three-quarter views were reviewed. The wide final shot shows the peels. The campaign still records 60 bananas and permits replay. |
| Noah roaming | **PASS.** Bounded, forward-only path search validates curved segments against the tricycle footprint. Two 12-minute simulations in each world, with different seeds, visited every zone and checked each moving step. Real-time browser captures show Home → Forest and Arrival Beach → Coconut Cove. Noah held his crank phase near Nyet, resumed after Nyet moved clear and paused when the enlarged map opened. |
| Coconut collection | **PASS.** A keyboard playthrough collected all 60 coconuts and completed the finale. A landscape touch capture confirmed the HUD increment and removal of the collected coconut from the mini-map. Original 25-of-60 and completed seashell saves restored to the equivalent coconut progress with a backup of the original local value. |
| Sandcastle | **PASS.** The updated finale frames five monkeys with buckets or spades, then shows the base, towers, flags and completion. The staging uses procedural upper-body gestures, timed castle growth and camera cuts. Completion, portrait pause, skip and replay were checked with browser fixtures. |
| Physical-device coverage | **NOT VERIFIED.** The responsive and touch tests use desktop Chromium and WebKit with target viewport and input emulation. |

## Code and assets

- `game.ts`, `minimap.ts`, `minimap.css` and `structures.ts` own the map guidance, temporary ring and sign.
- `story-props.ts`, `character.ts`, `animation.ts`, `story-scene.ts` and `cinematic.ts` contain prop placement and both story scenes. Each story actor owns a socket on the exported `mixamorig:RightHand` bone, with a palm-local offset of `(.011, .048, .028)`. The peel and cream-colored fruit are generated with Three.js. The shared model has wrist animation and no articulated finger tracks.
- `characters/noah/bike-path.ts`, `characters/noah/roaming.ts` and `characters/noah/noah.ts` own route search and resolved travel. Stops favor under-visited zones with seeded variation. The controller drives movement and the existing cycling runtime from the same resolved rear-axle travel. Wheel travel, steering, crank phase and `Pedal_Loop_Fast` stay linked. The supplied cycling runtime and both published GLB files are byte-for-byte unchanged.
- `beach.ts`, `beach-world.ts`, `coconut.ts`, `persistence.ts`, the world registry and UI/locale files define the objective and migration. Coconut positions reuse the original 60 reachable anchors. The Sunny Beach card shows the new collectible art.
- `tests/unit` covers grip geometry and sockets, roaming mechanics and footprint safety, reachability and migration. `tests/e2e` covers browser journeys, map guidance, story props and saved campaigns.

## Roaming coverage

| World | Zones visited in both simulations |
| --- | --- |
| Banana Jungle | Monkey's Home, Banana Forest, Mushroom Trail, Waterfall Garden, Monkey Village |
| Sunny Beach | Arrival Beach, Coconut Cove, Coconut Trail, Crab Village, Sandcastle Bay |

## Visual evidence

The matched Village screenshots are `before/ground-arrow.png` and `final-visuals/clean-village.png` under `test-results/refinement`. Compare `before/picnic.png` with `final-visuals/five-monkeys-eating.png` and `final-visuals/banana-bite-closeup.png`. `grip-angles` has the four hand views. `noah-roaming` and `noah-yield` hold real-time browser recordings. `zone-captures` shows the six requested locations using a live Arrival Beach frame and five deterministic route captures. `coconut-pickup` holds the map and HUD sequence. `final-visuals` also contains the sandcastle stages and both ending recordings.

[Picnic](BANANA_PICNIC_REFINEMENT.md) · [Prop attachments](CHARACTER_PROP_ATTACHMENTS.md) · [Noah roaming](NOAH_FREE_ROAMING.md) · [Sunny Beach](SUNNY_BEACH.md) · [Save migration](SAVE_MIGRATION.md)

## Release validation

- **PASS.** TypeScript, ESLint, Vitest and the Vite production build. Vitest passed 36 tests across nine files. The build generated cache `nyet-755dfcf27c0198db` with 21 precached files. Wrangler authenticated to the existing account and its dry run accepted the built assets.
- **PASS.** Playwright passed 30 cases across Chromium and WebKit. The other 20 project cases were explicitly scoped to the alternate browser. Coverage includes the full keyboard and native joystick Banana Jungle routes, the full keyboard Sunny Beach route, the direction-button scheme, responsive layouts, Hybrid Smart Follow, tap movement, boundaries, map pause and save restoration.
- **PASS.** Desktop, portrait rotation prompt and phone landscape images were reviewed. The rotated game keeps the HUD, mini-map and icon-only jump correctly positioned. The browser cache test reloaded the Draco model offline. Retired voice controls remained absent.
- **PASS.** A matched low-quality WebKit sample at 844 × 390 with Noah visible measured 40.5 FPS on the prior live release and 40.2 FPS on this build. Draw calls were 202 and 203, and triangles were 227,765 and 227,885. The sample used the same 0.68 render scale and Windows host. It measures a short warm scene and leaves physical-device performance unverified.

## Production release

- **PASS.** Runtime commit [`4c72446`](https://github.com/nagakeciks/nyet/commit/4c72446c18c8a0eae32334e2408755ca344e289a) was pushed to GitHub `main`. Cloudflare Worker `nyet` is serving version `d60b3dc2-b338-4b41-8158-e3909d617611`.
- **PASS.** Both production domains served the new HTML, main JavaScript, Noah runtime, Beach bundle, two GLB files, local Draco decoder, and refreshed Beach card. Both served cache `nyet-755dfcf27c0198db`. [Custom domain](https://nyet.nagakeciks.my/) · [Worker URL](https://nyet.nagakeciks.workers.dev/)
- **PASS.** A browser already running the previous custom-domain cache updated in place. It removed the prior NYET cache, installed 21 new assets, restored 25 coconuts from 25 seashells, showed 35 remaining and reloaded the same adventure with Noah while offline.
- **PASS.** A fresh browser on the Worker URL played both endings. It verified five hand-held bananas, the preserved 60-banana total, a migrated 60-coconut save, five construction tools, portrait pause and replay. The browser recorded no JavaScript errors.
