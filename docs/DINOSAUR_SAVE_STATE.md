# Dinosaur Land save state

Dinosaur Land adds an independent `dinosaur` record under the existing version 2 campaign key. The world's version 1 record uses `collected` for committed reunion IDs and `discoveredBabies` for permanent discovery IDs. The difference gives the followers. Stable IDs link to the family's data table, and the count derives from unique valid reunited IDs.

The normal save retains the last valid ground position, visited checkpoints, last played date and story status. Rescued babies restore at family anchors. Discovered babies restore at validated positions near Nyet. Invalid IDs are removed during validation. Same-run saves merge discoveries and reunions. An explicit reset creates a new run so older tabs cannot write back stale rescues. The reset clears local run and story progress. The campaign achievement star retains the existing all-time behavior.

The three prior world records and global settings use the same keys and migrations. A campaign may contain eight reunions with the story still pending. Eligibility is restored at Friendship Hill in that case.
