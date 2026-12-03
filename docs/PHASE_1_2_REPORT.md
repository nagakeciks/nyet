# NYET Phase 1.2 | Automatic navigation and voice

## Navigation

Canvas pointer events use press duration and travel distance to distinguish deliberate taps and clicks from drags or long presses. A Three.js ray from the actual canvas rectangle selects terrain or a visible collectible. The destination uses the shared collision map. A directly walkable segment is used when available. Otherwise the existing four-connected occupancy graph searches around solids. Smoothing validates each selected segment. The follower prefers extra clearance, slows at waypoints, and stops or replans when it stalls. A pulsing ring shows the intended ground location. Bananas still use the original collection radius.

Keyboard has priority over held touch controls. Manual movement or jumping interrupts automatic motion, and a new destination replaces the old one. Accepted voice travel has priority over a destination and uses the same collision-constrained player controller. Motion and speech are cancelled across pause, focus loss, visibility change and rotation. A settings switch disables tap and click navigation.

## Voice

Voice starts disabled. Deliberate tap-to-speak sessions require proof of a local installed pack for the selected language. No recordings or transcripts are kept, no remote recognition fallback is used, and no optional animation commands are offered without matching validated clips. The parent-facing explanation is in Settings.

[Bilingual commands and on-device requirements](VOICE_CONTROL.md)

## Verification and release

The full suite passed 18 browser cases, including complete no-jump keyboard and touchscreen adventures. Browser tests followed a route around a fence with actual clicks, checked that manual keys interrupted an automatic route, rejected a click into the pond, and collected a banana after real emulated touchscreen taps. A long-press regression confirmed that a held canvas press did not start navigation. The keyboard boundary suite exercised a fence, bridge rail, pond and outer edge using movement and jumping.

Unit tests exercised command normalization, expiry, in-place jump processing, path arrival and bounded replanning. A browser test used a simulated local recognizer to verify that the installed-pack requirement fails closed, then exercised command-driven running, cancellation, the stop button and jumping through the game loop.

WebKit exposed no local availability API. Microsoft Edge reported the en-US and ms-MY packs unavailable on this machine. A standalone native availability probe crashed the Chromium automation page. Real microphone recognition and Bahasa Melayu offline speech remain unverified. The application never opened a microphone in these capability checks.

The live nyet Worker serves the release from Git commit 93c78ae, Worker version 3f1ef720-2cd9-47fa-9358-42705a91d1e0. A live WebKit session verified click routing, collection, offline reload and progress restoration. The old-to-new migration was also verified against both builds in Chromium and WebKit, using an actual save created under the previous build. The first live upgrade probe reloaded during takeover and still saw the old page. The version-switch regression waited for the browser's controllerchange event and then verified the animated cache and the original saved banana in both engines. [Play NYET](https://nyet.nagakeciks.workers.dev)
