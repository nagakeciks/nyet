# Playable Noah validation

Release candidate 0.6.0, build `62705b47e404ac70`.

## Asset and rendering

The supplied GLB is 4,693,492 bytes. The production copy matches the source SHA-256. Inspection found 24 skin joints, 11,104 vertices, 14,234 triangles, one embedded PNG and the three expected clips. Front and side renders show the relaxed standing pose, planted feet and the supplied gait and jump poses. Menu portraits came from the game rigs. The existing artwork, manifest identity, cycling GLB and Playground GLB remain the approved assets.

## Validation coverage

| Check | Coverage |
| --- | --- |
| Build and integrity | TypeScript, ESLint and 57 Vitest tests. Two production builds matched across 50 files. All five verified offline inventories contain the exact standalone Noah model. |
| Character selection and layout | Rendered picker at all nine requested landscape sizes, Malay labels, portrait pause, offline selection and switch, and saved-character reload. Chromium exercised joystick, directional buttons, Bubble Play and portrait pause. |
| Animation and activity ownership | The stress run passed 50 movement stops per character, 20 jumps per character and 30 live switches. The Nyet regression also passed 10 swing exits. The rendered Playground test exercised the slide, seesaw, swing and Bubble Play with each playable character, including rejected mid-activity switches and return to idle. |
| Adventure and companion | Noah triggered representative collection or discovery in all four adventure worlds. Shared progress stayed visible after switching. The Dinosaur Land follower retained its identity and position at transfer. Noah's live cycling variant resumed in Jungle when control returned to Nyet. |
| Cinematics | Both characters triggered completion in each story world from prepared collection or rescue data. The Jungle test verified all five monkeys and held bananas. Separate route tests played Sunny Beach and Rainbow Island through their full collection routes and reunited all eight Dinosaur Land babies. |
| PWA and migration | A real installed Chromium PWA upgraded from 0.5.1 with one automatic reload, retained a Jungle save, and reopened offline with Noah selected after a live switch. WebKit verified updates across separate clients, a failed install, a failed save, a dinosaur reunion, a Nyet swing, and Noah's Bubble Play. |

Story fixtures establish character ownership and end-state behavior. Fresh-save coverage for Noah used representative pickups and discovery. Phone and tablet layouts were exercised through browser emulation.

## Rendering measurements

Headless WebKit on the development host sampled a little over two seconds per world with Noah active. The mobile profile used Low at 844 × 390 and the desktop profile used Medium at 1366 × 768.

| World | Mobile profile fps | Desktop profile fps | Draw calls, mobile / desktop |
| --- | ---: | ---: | ---: |
| Banana Jungle | 72.8 | 49.6 | 182 / 226 |
| Dinosaur Land | 82.5 | 54.8 | 17 / 19 |
| Happy Playground | 88.1 | 55.5 | 93 / 95 |

Rendered screenshots and WebM recordings are kept in the local Playwright output. The `playable-noah.spec.ts` test reproduces the recorded gameplay scenarios. The ownership, touch, and update suites provide the supplemental checks.
