# Rainbow Island

Rainbow Island opens after the Sunny Beach sandcastle story. Find seven floating stripes in any order, then meet four friends on Rainbow Hill.

| Zone | Stripe | Landmark |
| --- | --- | --- |
| Red Garden | Red | Apple trees and red flowers |
| Orange Pumpkin Patch | Orange | Rounded rows of pumpkins |
| Yellow Sunflower Meadow | Yellow | Oversized sunflowers |
| Green Giant Tree Grove | Green | A large green canopy above the northern trail |
| Blue Waterfall Lagoon | Blue | A waterfall and a protected lagoon |
| Indigo Crystal Cave | Indigo | An open crystal doorway and bright walkable passage |
| Violet Flower Field | Violet | Violet blossoms beside the southeast path |

A wide loop connects the zones. Rainbow bridges span the space between small pond edges, and an interior path connects the entry to Rainbow Hill. Player physics protects the fence, ponds, lagoon and arch columns during jumps. The camera uses local solid obstructions and fading tree canopies. Route shapes, obstacles and stripe positions are shared with the mini-map.

The HUD lights the matching colour slot on pickup. A cheerful cue, matching sparkles and a short message accompany collection. The map removes that marker and highlights Rainbow Hill when all seven stripes are found. The enlarged map shows Noah, the walkable trails, water and zone labels while gameplay is paused.

Noah uses the existing authored tricycle, contact rig and destination search. Two stops in each zone give him 14 choices. The route planner and every movement step check the tricycle footprint. The rider yields for Nyet and leaves nine world units around Rainbow Hill clear for the story. He rides through the Indigo zone on the wide outer path. Nyet can walk through the narrower crystal doorway on foot.

The island scene loads on demand. Terrain colours are vertex attributes. Instanced geometry renders plants, rails, stones and clouds. The waterfall uses one ribbon and a small batch of moving drops. The restoration uses seven sky bands with animated draw ranges.

[World 3 progress](WORLD3_PROGRESS.md) · [Cinematics](CINEMATICS.md) · [Save schema](SAVE_SCHEMA.md) · [Adventure map](MINIMAP_SYSTEM.md)
