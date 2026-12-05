# Sunny Beach save migration

The campaign remains at `nyet.adventure.v2`. Sunny Beach uses 60 `coconut-{zone}-{ordinal}` IDs in the original positions. Each `shell-{zone}-{ordinal}` maps to exactly its matching coconut. The checkpoint ID `cove` and the other original world and zone IDs are unchanged.

On reading a record with known shell IDs, the game maps them, removes duplicates and filters unknown entries. The previous raw campaign is written once to `nyet.adventure.v2.seashell-backup` before the normalized record is written. A subsequent read of the normalized record leaves it alone. If storage is unavailable, the current session can still read the migrated progress in memory.

The position is checked with the existing collision rules, so a valid position survives. Checkpoints, visited zones, the active world, the Jungle unlock and Beach completion continue to be loaded through the existing campaign validator. A 25-shell save becomes 25 coconuts. A completed 60-shell save remains complete and can replay the revised sandcastle. The Banana Jungle adventure and earlier Jungle-only migration are preserved.

Open selection retains the v2 envelope, including existing world IDs and achievements. It adds optional last-played timestamps and per-world reset identities. A new run has the same stable collectible IDs. Saves from tabs with an older reset identity cannot repopulate a deliberately restarted adventure. An old completion flag continues to represent an earned achievement. Cache updates never modify the LocalStorage schema or clear saved progress.
