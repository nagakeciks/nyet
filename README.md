# Nyet's Little Adventure

Nyet's Little Adventure is a gentle 3D adventure game for children ages 4–10. Explore Banana Jungle and share a picnic, gather coconuts for a sandcastle in Sunny Beach, recover the colours of Rainbow Island or guide eight baby dinosaurs home in Dinosaur Land. Happy Playground has a slide, seesaw, double swing and Bubble Play. Reunited dinosaur families roam across Dinosaur Land together. Both characters and all five worlds are available immediately, and jumping is optional.

## Play

- **Keyboard** uses WASD or the arrow keys. Space jumps, Esc pauses and R opens restart confirmation.
- **Character selection** follows Choose Adventure. Play as Nyet or Noah, and use the portrait button to switch during exploration. Noah rides his tricycle as an adventure companion, and Nyet follows on foot when Noah is playing. Both stay on foot at Happy Playground.
- **Touch** uses the joystick by default, with optional directional buttons and a jump icon. Play on phones and tablets in landscape. Touch controls support size, opacity and handedness settings.
- **Tap or click** on reachable ground or a collectible to follow a safe path. Manual movement takes over immediately.
- **Camera** uses Hybrid Smart Follow by default. It may turn during a tap route. Manual motion holds the current view, and Fixed Follow lets you steer the view yourself. Drag horizontally while stationary or use the recenter icon.
- **Adventure map** opens from the mini-map beneath the upper-right controls. It shows the trails, remaining collectibles or dinosaur families, your adventure buddy and the story destination. Open it to pause play while you look around the map.
- **Hints and saves** use the question-mark button to highlight a collectible, missing baby or family destination on the map, and use per-world checkpoints. Continue Adventure restores the last world and your saved character. Each world's progress is shared between Nyet and Noah. The first run also migrates existing Jungle saves.

## Development

Use Node.js 22.12 or newer on the 22 line, or Node.js 24 or newer, with npm. The authorized Draco model and local decoder are bundled in `public/assets/`.

```powershell
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run lint` | ESLint |
| `npm test` | Vitest |
| `npm run build` | Build and populate the versioned offline package |
| `npx playwright install chromium webkit` | Install test browsers |
| `npm run test:e2e` | Run real-input tests against the production preview |
| `npm run deploy` | Build and deploy through Wrangler |

Three.js renders the supplied animated rig in procedural worlds. LocalStorage holds settings and progress, and Web Audio generates music and effects. Auto graphics quality adapts to frame timing. On Low, a simplified contact shadow replaces directional shadows.

Download Adventure on a world card to prepare offline play. **Offline Ready** confirms that world's shared character models, decoder and scene are ready. The menu has its own smaller offline cache. On Android, use the browser’s **Install app** menu. On iPhone or iPad, use **Share** and **Add to Home Screen** in Safari.

[Playable characters](docs/PLAYABLE_CHARACTERS.md)

## Cloudflare

Wrangler serves `dist` through the existing `nyet` Worker. Verify the active account with `npx wrangler whoami`, run the validation commands and check `npx wrangler deploy --dry-run` before publishing. Then verify the page and assets at [the live game](https://nyet.nagakeciks.workers.dev/).

[Gameplay refinement](docs/GAMEPLAY_REFINEMENT.md) · [Dinosaur posture inspection](docs/DINOSAUR_POSTURE.md) · [Happy Playground](docs/HAPPY_PLAYGROUND.md) · [Rebranding and validation report](docs/PLAYGROUND_RELEASE_REPORT.md) · [Brand artwork](docs/NYET_BRAND_ARTWORK.md) · [Dinosaur Land](docs/DINOSAUR_LAND.md) · [Dinosaur Land validation](docs/DINOSAUR_TEST_REPORT.md) · [Open adventure selection](docs/OPEN_ADVENTURE_SELECTION.md) · [PWA architecture](docs/PWA_ARCHITECTURE.md) · [PWA test report](docs/PWA_TEST_REPORT.md) · [Rainbow Island](docs/RAINBOW_ISLAND.md) · [World 3 validation](docs/WORLD3_PROGRESS.md) · [Adventure refinement report](docs/ADVENTURE_REFINEMENT_REPORT.md) · [Noah release report](docs/GAMEPLAY_STABILIZATION_REPORT.md) · [Expansion report](docs/ADVENTURE_EXPANSION_REPORT.md) · [Character animations](docs/CHARACTER_ANIMATIONS.md) · [Camera](docs/CAMERA_SYSTEM.md) · [World progression](docs/WORLD_PROGRESSION.md) · [Landscape play](docs/ORIENTATION_SYSTEM.md)
