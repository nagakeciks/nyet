# NYET repository guide

## Architecture

- `level.ts` defines routes, collectible distribution and progression landmarks. `scenery-data.ts` defines placement and associated solid geometry.
- `physics.ts` owns continuous terrain, fixed movement steps and safety validation. `navigation.ts` uses the same validity predicate to route hints.
- input.ts combines keyboard and independent touch pointers. destination.ts steers automatic routes through the player controller, and voice.ts gates one-shot local speech. `character.ts` handles the GLB, scale, alignment and animation. `view.ts` handles camera, lighting and graphics quality.
- `world.ts`, `art.ts`, `structures.ts`, `objects.ts` and `effects.ts` build and animate the visuals. `game.ts` coordinates gameplay. Progress and user settings are versioned in `persistence.ts`.
- `ui.ts`, `locale.ts` and the CSS files own interface layouts and translations. `scripts/offline.mjs` versions the production service worker against the built contents.

## Conventions

Keep TypeScript strict and use seeded procedural scenery. Put level changes into level data and translate new copy in English and Bahasa Melayu. Prefer shared Three.js geometry and instancing after checking placement and visibility. Preserve pointer IDs and reset input across focus, pause and orientation changes.

## Assets and release

Keep original models intact. Bundle the optimized copy at `public/assets/models/monkey-animated.glb`. Confirm permission before committing or publishing the GLB or other private assets. Preserve existing Git changes and credentials. Use focused commits, avoid force pushes and publish only to the authorized GitHub repository and Cloudflare Worker.

For deployment, test the production build, check Wrangler account identity, run a dry run and verify the deployed page and asset URLs. Do not write credentials into the repository.

## Safety and testing

Keep walkable routes continuous. Solid railings, houses, trees, rocks and water guards must use collision data. The outside boundary is radius-aware and independent of jump height. The player’s validated ground position is separate from visual animation. Defensive recovery preserves collectibles.

Keep exploration forgiving, puzzle-free on the main route and independent of jumping. Follow each geometry change with route reachability and boundary tests. Run typecheck, lint, Vitest and Playwright where supported. Before publication, inspect desktop, portrait and landscape screenshots and check both touch schemes, save restoration and the cached production build.
