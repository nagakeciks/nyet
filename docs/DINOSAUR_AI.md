# Dinosaur and rider navigation

The rescue state machine lives in `src/dinosaur-rescue.ts`. A baby starts missing, reacts once on discovery, then follows, waits or catches up. Near a matching home the baby approaches its own family anchor, plays the reunion and remains with its mother.

Player movement leaves ground breadcrumbs. A staggered queue samples older breadcrumbs according to each baby's collision radius. Segment checks and the shared `Navigation` grid keep the babies on valid terrain. Acceleration, braking and damped yaw control the gait. Local side steps avoid Nyet, the other babies and Noah. The follower uses an alternative route when blocked and has a validated recovery position after a prolonged stall. Recovery keeps the family assignment and save.

Mothers have fixed collision footprints. Followers apply soft avoidance without affecting Nyet's movement. Noah checks extended tricycle segments, slows for a dinosaur in the lane and can reroute around a stationary group. The deterministic roaming test visits Fern Forest, Giant Tree Valley, Fossil Garden, Volcano Valley and Friendship Hill.

Pause, the enlarged map, portrait orientation, a hidden page and a claimed update hold stop simulation. The existing camera retains manual input behavior and adds world-specific framing and static mother obstructions.
