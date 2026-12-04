# World progression

Start in Banana Jungle. Collect 60 bananas, meet the four friends in Monkey Village and complete or skip the picnic to unlock Sunny Beach. World Map shows each world's collectible count and completion. The map is available from the main menu, pause menu and completion screen. Continue Adventure resumes the last visited world.

Each world registers its spawn, playable zones, collectibles, collision map, story destination and optional prerequisite in `src/adventures.ts`. Game screens, physics, navigation and input are shared. Sunny Beach's scene is imported on demand and the departing world's scenery and friend rigs are disposed. Both worlds use the same decoded monkey asset.

The `nyet.adventure.v2` LocalStorage envelope stores a position, latest checkpoint, visited checkpoints, collectible IDs and story completion for each world. The campaign separately records achievements so restarting an earlier world leaves the beach accessible. `nyet.settings.v1` continues to hold controls, camera, quality, language and sound.

An existing `nyet.adventure.v1` save becomes the Jungle record. Valid positions, checkpoints, banana IDs and earlier treasure completion carry forward. Its owner can go directly to the picnic if they already collected all 60 bananas. Completing or skipping that story activates the new unlock. Invalid positions recover at the last valid checkpoint or world spawn. Reloading the migrated record is idempotent.
