# Nyet app icon production

The portrait uses the character, rig, green overalls and packed original material from `Nyet_Adventure_Expansion.blend`. The game assets remain byte-for-byte intact. Blender renders a neutral pose in a separate portrait studio with soft boxes, an orthographic camera and an opaque green gradient. The maskable render uses wider framing for the central 40% radius safe circle.

`scripts/render-icon.py` renders two 1024 × 1024 masters and saves an editable `NYET_PWA_Icon.blend` in the selected local output directory. Blender background mode ran with the packed source and the local `.tooling/pwa-icon` output. `scripts/icons.ps1` makes the runtime sizes and a two-size ICO from those masters.

| Output | Size |
| --- | --- |
| Local `icon-master.png` and `maskable-master.png` | 1024 × 1024 |
| `public/icons/icon-192.png` and `icon-512.png` | 192 and 512 |
| `public/icons/icon-maskable-192.png` and `icon-maskable-512.png` | 192 and 512 |
| `public/icons/apple-touch-icon.png` | 180 |
| `public/icons/favicon-16.png`, `favicon-32.png` and `public/favicon.ico` | 16 and 32 |

The runtime contains only optimized icon derivatives. The Blender studio and masters are local working files. [Maskable icon safe zone](https://www.w3.org/TR/appmanifest/#icon-masks)

## Reproduce the local renders

Open the packed character source with Blender background mode. Keep the studio output in a working directory.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' -b 'D:/Projects/Personal/Models/Kids/MonkeyProduction/Nyet_Adventure_Expansion.blend' --python-exit-code 1 --python scripts/render-icon.py -- .tooling/pwa-icon
& ./scripts/icons.ps1 -Studio .tooling/pwa-icon
```

Mask and size previews are recorded in `test-results/pwa-brand/icon-masks.png`.
