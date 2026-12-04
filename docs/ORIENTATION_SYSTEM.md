# Landscape gameplay

Phones and tablets use landscape gameplay on both worlds. The main menu remains available in portrait. Starting play requests a landscape lock when the browser exposes it. The PWA manifest also requests landscape. Some browser sessions decline the request, so the live viewport gate remains authoritative.

A portrait touch viewport covers gameplay with the localized rotate screen. It pauses physics, tap routes, camera, collectible processing, sound, animation and the story clock. The screen clears held keys and pointers, and the underlying interface becomes inert. Rotate back to resume in place. Enter a new movement input after returning to landscape. The gate also works during pause panels and before or during either story.

Hardware keyboard and mouse desktop sessions can resize without a touch-device gate. On touch devices with a keyboard, the phone or tablet still uses the landscape rule. Safe-area insets and viewport units keep controls clear in compact landscape.
