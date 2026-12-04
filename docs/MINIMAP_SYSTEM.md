# Mini-map

Tap or click the map under the top-right HUD buttons to see the full adventure map. Close Map and Escape return to the current world. The larger map shows the current collectible count, named zones, a route legend, Noah and the story destination.

`AdventureMap` builds one cached SVG per world from collision bounds, shared route and checkpoint definitions, actual collectible coordinates, major solid collision proxies, water boundaries, and the bridge or boardwalk geometry. Paths communicate the authored trails and major water barriers. Individual trees and minor collision details are simplified at map scale.

The SVG viewBox uses world X and Z directly with one uniform scale, X to the right and negative Z at the top. The player pointer uses the authoritative motion heading. The camera has no dependency into either the map's orientation or its coordinates. Noah's marker reads the combined rider root position. Friends are grouped into the final destination marker.

Collection updates remove a marker by ID immediately. Starting or resuming reads the authoritative collected IDs for that world. The destination becomes a gold star when the player has collected every item for that world. The compact map uses dots, while the expanded map shows banana, coconut or coloured stripe icons and zone labels over the same geometry. The Rainbow Island map shares bridge, pond and trail coordinates with the scene. Its stripe markers use their actual colours, and the Rainbow Hill star becomes active after all seven are found. Hints highlight one remaining collectible on the map. The temporary 3D circle marks a target the player chose for tap-to-move.

Opening the map adds a separate pause reason. It freezes gameplay and animations, clears manual input and cancels active guidance movement. Landscape and document-visibility pauses still apply independently. The overlay takes focus and blocks pointer access to the world. The map surface is informational and tapping it selects no destination.
