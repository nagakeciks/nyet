# NPC roaming

This guide records the original patrols. The current game uses [destination-based free roaming](NOAH_FREE_ROAMING.md).

One Noah rides near Monkey’s Home or Arrival Beach in the currently played world. The Jungle loop is centered at `(-76, 45)` with radii 6.2 and 4.3. The Beach loop is centered at `(-66, 13)` with radii 4.3 and 6.2 and travels in the opposite direction. A tangent supplies heading at every point, including across the loop seam. Each loop stays away from narrow bridges and story destinations.

The controller integrates rear-axle travel at 60 Hz and caps elapsed time to 100 ms per frame. The derivative of the path provides speed conversion and turning curvature. Resolving the change in heading and rear travel yields the same steering angle and front travel used by the supplied mechanical rig.

At world entry, the controller checks 240 poses around the loop against the world's collision map. Every movement step rechecks the footprint with a 0.91-world-unit radius at three longitudinal stations. The collision layer continues to check the player at its original radius. Low terrain grades are required across the footprint. The next valid pose is adopted only after these checks. A rejected step leaves the rider at the previous valid position and preserves phase.

Noah gradually slows near Nyet and waits at close range. Once the player clears the area, a brief pause and an acceleration ramp ease him back into the loop. The bicycle is decorative and has no pushing or blocking response to the player. The game uses its existing player-only collection and story triggers.

Pause, portrait orientation, a hidden tab and the enlarged map freeze the simulation. Story scenes hide Noah. World changes release the previous active skeleton and mixer. The model remains cached in memory for another visit. Near-range sampling and a shared contact shadow keep the additional render cost bounded.
