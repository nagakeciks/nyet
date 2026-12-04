# Character animations

The game serves the authorized `public/assets/models/monkey-draco.glb` using GLTFLoader and DRACOLoader. The decoder uses one worker and local JavaScript and WebAssembly resources under `public/assets/decoders/draco/`. The production service worker caches the decoder, model and world bundles.

The supplied glTF 2.0 file was exported by glTF-Transform v4.3.0 and is 14,196,316 bytes. Draco compresses the single 6,229-vertex, 3,071-triangle mesh. BakedMaterial includes three 2048 × 2048 WebP maps. The 32-joint SmartRigArmature is shared by the supplied actions. Required extensions are KHR_draco_mesh_compression and EXT_texture_webp. The runtime file matches the original SHA-256 digest `7a78c234159de7f541dbd3623024ce71ef50210148295c90cd94ca922e5b14b9`.

The bundled decoder comes from the glTF build in Three.js r185, with the upstream Draco license included alongside its files. [Three.js decoder sources](https://github.com/mrdoob/three.js/tree/r185/examples/jsm/libs/draco) · [Draco license](https://github.com/google/draco/blob/main/LICENSE)

| Supplied clip | Source length | Used for |
| --- | ---: | --- |
| Running | 0.633333 s | Full-speed controls and tap routes |
| Walking | 1.033333 s | Slow joystick input and arrival |
| Jump_Over_Obstacle | 2.000000 s | Physics-timed jump animation |
| eating | 2.966667 s | Seated, one-shot picnic performance |

Nyet is normalized to 2.27 world units and faces +Z. Physics controls movement, rotation and collisions. The jump’s source hips translate about 2.42 units forward. The runtime normalizes X and Z, subtracts the source foot-height envelope from the Y track and fits source seconds 0.30–1.62 into about 0.835 seconds. The rig retains the takeoff, shape of the tuck, landing and recovery.

The eating clip has much lower hips than the running cycle and drives the right arm and head into a seated bite. Its first pose is sampled for Sit_Idle. Thirteen mesh bounds samples keep the sit and eating motion grounded above the mat. A small banana is parented to the animated right hand. Each of the five monkeys has its own skeleton and mixer, with shared mesh data and maps. The four friends use blue, pink, yellow and orange scarf accessories.

Blender 5.3 decoded and inspected the source and saved an editable production project with the four supplied actions, Idle and Sit_Idle. The runtime keeps the authorized, unmodified GLB and derives its holds in code. Hand-offs and seating use timed prop appearances and cuts. The sandcastle uses a separate runtime upper-body gesture and staged meshes. Dedicated full body give, receive, sit-down, stand-up and sandcastle actions are future animation work.
