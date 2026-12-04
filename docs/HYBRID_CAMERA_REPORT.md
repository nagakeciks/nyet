# Hybrid Smart Follow

The earlier implementation automatically followed character heading even during manual input. The movement reference preserved the initial world heading, but the camera could turn far enough that a sustained Left command appeared to move forward or backward on screen. The visible direction of movement and the physical direction had diverged.

Hybrid Smart Follow enables automatic yaw only during meaningful tap-to-move travel. The physics velocity supplies a world-space direction, which must stay outside a 20° dead zone for 500 ms. Follow yaw changes by at most about 56° per second. Releasing input leaves the camera at the last heading. Fixed Follow uses the same translation, collision handling and explicit camera controls with no automatic turn.

Keyboard, directional buttons and joystick input interrupt the automatic yaw and lock the current camera direction before calculating motion. If `x,z` is the control vector and `c,s` are cosine and sine of the captured yaw, the resulting world vector is `(x*c+z*s, z*c-x*s)`. It remains locked until neutral. Navigation keeps its target in world space, and the monkey faces actual movement along its +Z forward axis.

The camera icon recenters deliberately. Optional horizontal dragging rotates the view while Nyet is stationary. Starting manual movement cancels a tap destination and locks the actual camera yaw, including any recent orbit or nudge. Independent scenery clearance still contracts the boom as needed.
