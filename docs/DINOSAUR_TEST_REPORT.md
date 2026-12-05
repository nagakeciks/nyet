# Dinosaur Land validation

## Local development

- **PASS.** The pre-change baseline passed type checking, ESLint and 44 unit tests.
- **PASS.** World 4 coverage checks reachable routes and boundaries, eight simultaneous followers, all four family matches, a wrong-family visit, independent save restoration and Noah’s roaming across the five regions.
- **PASS.** A native keyboard playthrough discovered eight babies before committing any rescues, paused the parade on the enlarged map, restored all eight followers after a reload, completed the reunions, entered Friendship Hill and tested completion, replay, skip and post-completion restoration.
- **PASS.** In-engine model portraits verified the four adult silhouettes, paired sizes, ground presentation and independent walking clips. The inspection caught the dedicated Mother T. rex's initial height and calibrated it to 2.42 game units versus the babies' 1.28. See the [asset documentation](DINOSAUR_ASSETS.md).
- **NOT VERIFIED.** Physical phone and tablet performance, OS installation and motion on physical touch hardware. The browser tests emulate phone viewport sizes and exercise browser-native input.

## Performance and production package

The warm browser samples ran on the same Windows host with WebKit Low quality and the camera at Friendship Hill. Each sample lasted 3.2 seconds after warm-up. The 844 × 390 case meets the phone-size target in this browser. The 1366 × 768 software-rendered case falls below the desktop target. These results measure browser performance on this host.

| Viewport | Followers | FPS | 95th percentile frame time | Draw calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| 844 × 390 | 0 | 65.6 | 21 ms | 38 | 180,557 |
| 844 × 390 | 8 | 44.2 | 38 ms | 47 | 189,289 |
| 1366 × 768 | 8 | 26.9 | 60 ms | 46 | 189,253 |

- **PASS.** TypeScript, ESLint, 50 Vitest tests and the production build for 0.3.0. Wrangler identified the logged-in account and accepted the dry run. The 42-file production copy matched the tested package byte for byte, including the service worker inventory and all five dinosaur GLBs.
- **PARTIAL.** Mobile viewport performance was measured in WebKit. The software-rendered desktop sample reached 26.9 FPS, below the approximately 60 FPS desktop target. Physical phone, tablet and hardware-accelerated desktop performance remain unverified.

## Browser validation on build `0ea0262c156df91d`

- **PASS.** The final World 4 campaign completed all 8 rescues, the full party, replay and return to play. Its screenshots and recording are under `test-results/dinosaur-final-campaign`.
- **PASS.** The downloaded world loaded all five GLBs offline. Brachy stayed discovered after an offline reload and reunited with his mother. The targeted run used a saved nearby approach for the reunion. See `test-results/dinosaur-offline-verified`.
- **PASS.** The 667 × 375 picker keeps all four download controls and Back visible. The HUD, map and jump control were checked at all nine requested landscape sizes. Native touch input moved Nyet, and the portrait overlay held the followers in place.
- **PASS.** A second real service worker waited while a reunion was paused. After resuming and completing the reunion, the update activated and restored the two reunions and the additional follower. See `test-results/dinosaur-reunion-update`.

The model portraits and gait captures are under `test-results/dinosaur-models`, and the performance samples are under `test-results/dinosaur-performance`.

## Regression and installation

- **PASS.** All 35 existing browser cases are accounted for. The broad run passed 34 existing cases and skipped 25 browser alternatives by design. The full touchscreen Jungle run passed separately at 31.1 FPS on the preceding candidate. The broad run used an earlier version of the new offline test whose saved position was overwritten by a page-hide write. The corrected offline test passed separately on the same production package, alongside the campaign, responsive and paused-reunion update scenarios.
- **PASS.** Banana Jungle, Sunny Beach and Rainbow Island each ran through the full story. The shared tests covered both touch schemes, camera, map, Noah, localization, old saves and the two-worker update across open tabs. The worker restored all four world records, including Dinosaur Land’s reunited and following states.
- **PASS.** Chromium reported zero installability errors, installed NYET and launched Dinosaur Land in a standalone window. After closing and reopening the installed app, Continue Adventure reopened Dinosaur Land. WebKit also displayed the iPhone installation guide in emulation.

## Production release

- **PASS.** Release commit [8c4d8ef](https://github.com/nagakeciks/nyet/commit/8c4d8efa36226d767b0401efbc2bf6d321cbefec) was pushed to GitHub `main`. Cloudflare Worker version `3621328b-dd8c-4664-b050-4fc66a91f139` serves NYET 0.3.0, build `0ea0262c156df91d`.
- **PASS.** Both domains returned the exact live build and 23 byte-matched files per domain, including the manifest, service worker, version metadata, existing Nyet icon, Dinosaur Land chunks and all five dinosaur GLBs. Version metadata used `no-store`, and the manifest and service worker had `no-cache` revalidation. [Custom domain](https://nyet.nagakeciks.my/) · [Worker domain](https://nyet.nagakeciks.workers.dev/)
- **PASS.** A browser running the actual 0.2.0 production worker upgraded to 0.3.0 with one automatic reload. The picker retained valid Jungle, Beach and Island progress and offered Dinosaur Land directly. All five models loaded in live play and Mother T. rex rendered at 2.42 units versus 1.28 for the baby. Brachy began following Nyet and stayed discovered when the game was reloaded at zero reunions.

The live smoke proofs and screenshots are under `test-results/dinosaur-production`. The installed desktop screenshot and launch checks are under `test-results/dinosaur-install`.

## Final picker update

- **PASS.** The final layout keeps the four Download Adventure controls and the Back action visible in all ten checked landscape viewports, including 800 × 360 and 950 × 518. The portrait pause, offline rescue and paused-reunion worker tests passed again on build `d6a2975c184cc34c`.
- **PASS.** The [picker follow-up](https://github.com/nagakeciks/nyet/commit/e2d54c15b4b585eea85cd7b1479670bf545a3d4a) deployed to the live `nyet` Worker under version `05a2612d-f106-43c5-98a7-50b2e060c7cc`. Both domains served this build and 23 byte-matched files each. The live browser upgraded from the initial 0.3.0 build with one automatic reload, retained the three previous-world saves, displayed all four download controls and restored Brachy after gameplay reload.

The final picker and update evidence is under `test-results/dinosaur-picker-release` and `test-results/dinosaur-production-polish`.
