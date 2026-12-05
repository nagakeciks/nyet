# Family reunion

| Family identifier | Babies | Home |
| --- | --- | --- |
| `triceratops` | Trixie and Trico | Fern Forest |
| `brachiosaurus` | Brachy and Bree | Giant Tree Valley |
| `stegosaurus` | Steggy and Stella | Fossil Garden |
| `trex` | Rexy and Roro | Volcano Valley |

The baby reacts to Nyet's proximity with a heart and appears in the following count. The matching silhouette lights up on the map. Visiting another family gives a short friendly hint. Families can reunite both matching babies on the same visit.

A baby that reaches the clear ground around its own mother has a short reunion animation with its mother. On animation completion, its stable ID is committed once, its family counter advances and it remains at the family home. A reload during the reunion restores the baby as a follower and allows the reunion to finish again. A reload after commitment restores the baby at its mother's side.

Eight valid saved reunion IDs unlock the Friendship Hill destination. The existing story controller handles pause, completion, skip and replay. The star is granted at story completion, and the original family positions resume when the player returns to exploration.
