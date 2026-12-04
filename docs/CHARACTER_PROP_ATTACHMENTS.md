# Character prop attachments

The original asset names the bone `mixamorig:RightHand`. Three.js normalizes the runtime name to `mixamorigRightHand`. `StoryGrip` resolves the normalized bone name on each skeleton and parents an independent `RightHandStoryGrip` group to it. All props inherit the actual hand rotation and uniform character scale.

Sampling the 2.967-second eating clip showed the right wrist approaching the muzzle proxy around 0.37–0.62 seconds and again around 1.43–1.87 seconds. It comes much closer than the left wrist. The sample compares the hands in the posed skeleton's coordinate system. The close-ups then verify the prop against the actual textured face.

The socket offset is `(0.011, 0.048, 0.028)` in the right hand's local coordinates. Banana orientation maps the prop +Y axis to normalized `(0.28, 0.92, 0.27)`. The peeled model has a cream core, three curved yellow peel lobes and a short brown stem. A short fruit core replaces the full core after eating. Spades and buckets use the same grip origin with their own local orientations. Buckets have a curved handle through the gripping area and spades run through the hand along the shaft.

Each of the five rigs owns its socket, current prop and object transform. Geometry and materials are shared. The scene only attaches the current prop and drops it when returning to gameplay. Story props have no collectible IDs. In Sunny Beach, the held tools appear during preparation and construction, with a raised-arm gesture during the working beats.
