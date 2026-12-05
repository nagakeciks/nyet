# Save schema

The `nyet.adventure.v2` LocalStorage envelope contains `version: 2`, `lastWorld`, `worlds` and `completed`. The world and achievement keys are `jungle`, `beach` and `island`. A world record contains `version: 1`, position, checkpoint, visited checkpoints, collected IDs, victory and optional story completion.

Rainbow Island uses `rainbow_red`, `rainbow_orange`, `rainbow_yellow`, `rainbow_green`, `rainbow_blue`, `rainbow_indigo` and `rainbow_violet`. World availability is independent of the campaign's completion flags. The island's own validated completion and all seven stripes determine the restored rainbow and replay state.

Existing v2 campaigns may omit Island keys. Their achievements, last world, position and collectibles remain readable without a schema rewrite. A Coming Soon world is rejected as a resume destination. Positions are validated and recover at the matching checkpoint or spawn. Unknown and duplicate stripe IDs are filtered. The Jungle v1 and legacy Beach shell migration rules continue to run. [Sunny Beach migration](SAVE_MIGRATION.md)
