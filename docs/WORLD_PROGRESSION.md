# World progression

Choose Adventure can start Banana Jungle, Sunny Beach or Rainbow Island from a fresh game. Continue Adventure returns to the last played world. Each released world has independent saved collection, checkpoints and completion. The pause and completion screens both link to adventure selection.

| Adventure | Items | Finale |
| --- | --- | --- |
| Banana Jungle | 60 bananas | Share and eat bananas at Monkey Village |
| Sunny Beach | 60 coconuts | Build a sandcastle at Sandcastle Bay |
| Rainbow Island | Seven rainbow stripes | Restore the rainbow at Rainbow Hill |

The registry in `src/adventures.ts` associates availability with released content. It defines each world's spawn, route and collision data, item IDs and ending. The player earns a star by completing a story. Replay preserves the collected items. Restart resets one run after confirmation and carries its achievement forward.

[Open adventure selection](OPEN_ADVENTURE_SELECTION.md) · [Rainbow Island](RAINBOW_ISLAND.md) · [Save migration](SAVE_MIGRATION.md)
