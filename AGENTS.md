# NYET repository guide

## Architecture

- `playground-layout.ts` defines the free-play park and its equipment anchors. `playground-play.ts` owns coordinated movement and dismounting. `playground-rig.ts` aligns the Nyet and Noah limbs. Keep visual equipment poses separate from validated ground positions and hold updates across active rides.

- `dinosaur-land.ts` defines the five regions, family IDs, rescue anchors and shared collision data. `dinosaur-rescue.ts` owns follower state and reunion commits. `dinosaur-models.ts` shares five GLBs across twelve rigs. Keep the existing save and PWA interfaces when evolving the world.

- `island.ts` defines colour zones, stripe IDs, protected terrain and Noah destinations. `island-world.ts` draws the scenery and restoration state.
- `level.ts` defines routes, collectible distribution and progression landmarks. `scenery-data.ts` defines placement and associated solid geometry.
- `physics.ts` owns continuous terrain, fixed movement steps and safety validation. `navigation.ts` uses the same validity predicate to route hints.
- `input.ts` combines keyboard and independent touch pointers. `destination.ts` steers world-space routes through the player controller. `camera.ts` owns follow heading, the held-input reference and zoom recovery. `camera-obstacles.ts` isolates visual obstruction from player collisions. `character.ts` handles the GLB, scale, alignment, lighting fill and animation. `view.ts` integrates camera, lighting and graphics quality.
- `world.ts`, `art.ts`, `structures.ts`, `objects.ts` and `effects.ts` build and animate the visuals. `game.ts` coordinates gameplay. Progress and user settings are versioned in `persistence.ts`.
- `ui.ts`, `locale.ts` and the CSS files own interface layouts and translations. `scripts/offline.mjs` builds release asset inventories from Vite's manifest. `scripts/sw-runtime.js` stages verified assets and coordinates activation with every client. `pwa.ts` owns installation and update integration.

- `src/characters/noah/` owns the loaded tricycle, the supplied mechanical runtime and destination-based navigation. Validate the full tricycle footprint along every planned and applied segment. `minimap.ts` shares world coordinates with gameplay and keeps its own modal pause reason.

## Conventions

Keep TypeScript strict and use seeded procedural scenery. Put level changes into level data and translate new copy in English and Bahasa Melayu. Prefer shared Three.js geometry and instancing after checking placement and visibility. Preserve pointer IDs and reset input across focus, pause and orientation changes.

## Assets and release

Keep original models intact. Keep the approved `public/PWA.png` and `public/Menu.png` source images intact and publish their production derivatives. Bundle the authorized Draco runtime at `public/assets/models/monkey-draco.glb` and keep its decoder local. Bundle the authorized Noah runtime GLB at `public/assets/characters/noah/Noah_Cycling_Mobile.glb`. Keep Noah off narrow routes and give him a validated footprint independent of player collisions. Confirm permission before committing or publishing the GLB or other private assets. Preserve existing Git changes and credentials. Use focused commits, avoid force pushes and publish only to the authorized GitHub repository and Cloudflare Worker.

For deployment, test the production build, check Wrangler account identity, run a dry run and verify the deployed page and asset URLs. Do not write credentials into the repository.

Voice work is preserved at Git commit `bdb3aa4`. The stabilization release omits speech controls, dependencies, workers and assets. Preserve old adventure and ordinary settings, ignore retired voice preferences and keep the service worker’s cache cleanup scoped to NYET keys.

## Safety and testing

Keep walkable routes continuous. Solid railings, houses, trees, rocks and water guards must use collision data. The outside boundary is radius-aware and independent of jump height. The player’s validated ground position is separate from visual animation. Defensive recovery preserves collectibles.

Size the renderer and camera from the same observed container. Keep camera collision independent of player collision. Allow automatic yaw only on tap routes and keep manual motion screen-relative. Use local sightlines and whole-component fading for actual blockers. Keep the movement reference locked through a continuous gesture and verify the character framing before publishing camera changes.

Keep exploration forgiving, puzzle-free on the main route and independent of jumping. Register each world with its content release status in adventures.ts. Keep access independent of achievements and preserve all campaign progress during save migration. Pause all worlds and their stories on portrait touch viewports. Keep persistent hints on the map and maintain one-to-one migration of legacy Beach item IDs. Follow each geometry change with route reachability and boundary tests. Run typecheck, lint, Vitest and Playwright where supported. Before publication, inspect desktop, portrait and landscape screenshots and check both touch schemes, save restoration and the cached production build.
