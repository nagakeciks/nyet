# Nyet's Little Adventure artwork

The official application name is **Nyet's Little Adventure** and the short name is **Nyet**. The HTML, accessible menu title, settings and install manifest use these names. The manifest ID, scope and start URL remain at the root of the existing origin.

The approved source files are `public/PWA.png` (1254 × 1254 RGB) and `public/Menu.png` (1672 × 941 RGB). The artwork remains as supplied. Build tooling excludes the two source PNGs and serves only the runtime derivatives.

| Runtime artwork | Output |
| --- | --- |
| Complete standard artwork | `public/icons/icon-192.png`, `icon-512.png` |
| Opaque face crop with extended edges | `public/icons/icon-maskable-192.png`, `icon-maskable-512.png` |
| Apple touch crop | `public/icons/apple-touch-icon.png` |
| Small face crop | `public/icons/favicon-32.png`, `favicon-16.png`, `public/favicon.ico` |
| Full menu composition | `public/assets/brand/menu.webp` |

The landscape menu respects the artwork's aspect ratio, and its controls sit over the clearing on the right. The artwork covers landscape screens from the upper left so the title and Nyet's face remain visible on wide phones. Mobile portrait displays the branded rotate screen. Landscape keeps the artwork across the viewport and the menu controls on the right. The on-screen text heading is available to assistive technology. Versioned assets are staged in the service worker so the cover is available offline. Installed applications can pick up the new game through the original identity. The operating system or browser controls the schedule for updating its launcher icon and app name.

On Windows, `scripts/brand-artwork.ps1 -Cwebp <path-to-cwebp>` regenerates the runtime artwork without changing either original source file.
