# NYET camera system

**Smart Follow** is the default. It follows the monkey from behind and turns toward sustained movement. **Fixed Camera** follows the monkey with a stable world-relative heading. Both modes support **Close**, **Normal** and **Wide** in Settings. The camera icon recenters the view. Recenter preserves an active tap-to-move route.

## Framing and movement

The camera uses the monkey’s rendered height of 2.27 world units, a nominal 24.6° downward pitch and a 50° vertical field of view (53° in portrait). Close, Normal and Wide use about 3.1, 3.6 and 4.2 character heights. Portrait uses a slightly shorter arm to keep the monkey readable on taller displays. Normal clear-view framing puts the target near 0.78 character height and slightly ahead of the monkey. A short boom reduces look-ahead, centers the character and widens the field of view to protect framing in tight spaces.

Smart Follow reads the physics character heading and actual travel velocity. Comparable headings must persist for about 0.36 seconds outside a 15° dead zone. The orbit uses the shortest angular difference, a 90°/s cap and 0.58-second exponential smoothing. Standing still, braking and short tap adjustments suspend heading changes. Jumps keep the horizontal heading and lift the camera by a filtered fraction of jump height. The movement reference locks when a movement gesture begins and releases at neutral. This preserves an input’s world direction through camera turns. Diagonals and analog strength continue through the same normalized movement pipeline. Directional input, joystick and keyboard use the same reference policy.

Tap targets and route waypoints are world coordinates. A moving camera only changes the next screen ray used to select a new destination. Camera code has no write path into player position, checkpoint state or collision geometry.

## Obstruction and fading

`World` builds an 8-unit camera spatial grid from simplified solid volumes and the actual pieces of eligible vegetation. Houses, trunks, rocks, mushrooms, logs, fences and rails contribute camera-only proxies. Cast the character-to-eye segment against the local volumes with a near-eye clearance margin. The distance contracts immediately when blocked and eases back toward the optional saved distance when clear. A small temporary side shift or steeper pitch can retain visibility when the direct arm is too short.

Candidate foliage must intersect the actual geometry on a center or shoulder sightline. The camera pulls in when it can clear a crown comfortably. If foliage still obscures the body, fade an entire tree canopy, palm crown or shrub as one visual component. Per-instance opacity uses alpha hashing with opaque depth writes. Its attribute affects only the selected component’s instances. As soon as its sightline clears, opacity eases back to 1. The normal scenery never uses a player- or camera-centered clipping volume. The intentional destination ring and character contact shadow use their own materials.

`src/camera.ts` owns heading, movement reference and boom recovery. `src/camera-obstacles.ts` owns spatial queries and whole-component fading. `src/view.ts` integrates camera pose, zoom, picking and renderer. `src/world.ts` defines camera geometry and builds the vegetation; `src/physics.ts` continues to own motion and child-safe boundaries.

[Rendering and release validation](RENDERING_STABILIZATION_REPORT.md)
