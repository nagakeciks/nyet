# NYET camera system

**Hybrid Smart Follow** is the default. It can turn behind Nyet while following a sustained tap route. Keyboard, directional buttons and joystick input hold the current yaw, with the actual camera direction captured as manual input begins. **Fixed Follow** holds yaw until the player drags or recenters. Both modes provide Close, Normal and Wide distances.

The camera follows position while yaw is held. From behind, a normal clear view has a 50° vertical field of view and about 3.6 character heights of distance. A shortened boom reduces look-ahead and widens the view to protect framing. Small jump lifts follow the physical character path. Stationary horizontal drag is optional, and the camera button recenters toward the monkey’s actual facing.

A tap target and its route remain in world coordinates. The auto turn uses sustained resolved velocity, a 20° dead zone, a 500 ms delay and a speed limit of about 56° per second. Steering manually clears an active route. The shortest-arc turn limits abrupt flips when travel changes direction.

A spatial grid supplies local camera-only obstruction proxies. Walls, rocks, rails, trunks and landforms contract the arm when they obstruct the sightline. Whole foliage components fade only when eligible geometry still masks the character. Unrelated scenery retains its normal opacity and depth behavior. The camera never changes player coordinates or collisions.

`camera.ts` manages heading and the held movement basis. `view.ts` handles projection, clearance and the renderer. `camera-obstacles.ts` handles obstruction queries and foliage. See [Hybrid Smart Follow findings](HYBRID_CAMERA_REPORT.md).

The responsive viewport applies the same measured container dimensions to the drawing buffer and camera aspect. Photo framing and motion still follow the 3D camera, while the adventure map keeps unrotated world X/Z coordinates. Opening the map resets travel and freezes the view. Noah never participates in camera targets, motion input or obstruction queries. [Responsive rendering](RESPONSIVE_RENDERING.md) · [Mini-map](MINIMAP_SYSTEM.md)
