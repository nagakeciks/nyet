# Noah free roaming

Noah previously moved along a fixed ellipse near each world’s spawn. The revised version selects a destination in the active world, follows a forward-only route, rests briefly and chooses a different reachable stop.

The destinations are mapped to the existing adventure zones and use open positions around actual paths. Recent destinations and the previous zone carry a penalty. Stops are selected from several useful distance bands with seeded score variation. Recent choices, successful arrivals and failed attempts are runtime state. They do not become save-game objectives.

A sliced A* search explores position and heading with five steering inputs. At each turn change it validates a short steering ramp followed by a constant arc. Paths use the collision map, grade checks, a three-station bike footprint, and a nine-world-unit exclusion around the story destination. The planner uses a 1.03-world-unit station radius and checks motion in intervals of at most 0.26 world units. Runtime motion repeats the 0.91-unit footprint check every 60 Hz physics step. Rest points need extra room and a legal forward exit. The ±0.365-radian steering commands stay below the 23-degree rig limit.

The controller converts accepted rear travel into front-wheel speed using the cosine of steering and Noah's uniform 1.8× scale. The existing cycling runtime samples `Pedal_Loop_Fast` from that travel and advances the wheels and crank. The renderer continues to skip the costly contact solve while Noah is distant.

Near Nyet, the tricycle slows and yields. A persistent obstruction can trigger a detour with additional clearance. Failed destinations are bounded, and the rider holds safely if all reachable alternatives are exhausted. Noah is independent of player collision and can never block collection or push the player. Pause, portrait rotation, the enlarged map, and story cutscenes freeze the cycling simulation. The map marker follows the active rider's combined world position.

Automated long runs use multiple seeds in both worlds. They verify continuous travel, a legal footprint at every move, rear-axle motion against the mechanical input, and visits to all five zones. The long runs simulate world time. Browser captures exercise the visible rig, yielding and route changes on the normal game clock. [Rig and contact validation](NOAH_CYCLING_INTEGRATION.md)
