# Offline adventures

The first successful worker install caches the menu and its UI files. It transfers zero character GLBs. Each released world can download when first entered online or from its card. A verified world download includes its built module and dependencies, both shared GLBs, the cycling runtime and local decoder files. Cinematic props and audio are generated in the game code.

The worker uses a shared SHA-256 revision key per asset. It verifies fetched bytes and reuses identical downloads for each world and across builds. A world says Ready Offline only after all required resources are present. Failed or partial downloads can retry. An uncached adventure selected without a connection leaves the picker or menu usable and asks the player to reconnect.

New versions preserve compatible downloaded worlds and stage required newer resources before activation. The cache keeps the active and preceding shell plus their referenced shared revisions. Cleanup is limited to NYET cache names. The player save and settings live separately in LocalStorage. Operating systems and browsers may evict site storage. Each origin, browser profile and isolated installation has its own storage.
