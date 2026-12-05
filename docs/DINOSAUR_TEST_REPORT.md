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
