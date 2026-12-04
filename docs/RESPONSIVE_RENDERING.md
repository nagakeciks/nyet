# Responsive rendering

The previous renderer resized only on the window resize event. When the game container changed size without that event, CSS immediately resized the displayed canvas while the drawing buffer and camera projection retained the previous dimensions. A controlled WebKit reproduction resized the container from 844 × 390 to 844 × 325 while leaving the surrounding viewport alone. The old buffer stayed at 573 × 265 on Low, causing about 20% horizontal distortion. An ordinary initial landscape layout already matched.

`View.resize` now observes the game container and measures its content in CSS pixels. The window, Visual Viewport, screen orientation and fullscreen events feed the same resize method. The drawing buffer receives the selected DPR and the perspective camera receives the unscaled width divided by height. A quality change uses the same path. Zero-sized containers are ignored and unchanged sizes are skipped. No independent width or height transforms are applied to the 3D scene.

| Quality | DPR ceiling | Shadow map |
| --- | ---: | ---: |
| Low | 0.68 | Contact shadows |
| Medium | 1.25 | 512 px |
| High | 1.75 | 1024 px |

The full-bleed canvas uses its existing dynamic viewport height and fallback. Safe-area insets apply to the HUD, lower controls and map surfaces. Landscape follows the existing 50° gameplay base FOV and keeps the previous short-boom adjustments. A wide viewport naturally reveals more horizontal scenery.

The corrected 844 × 325 container produced a 573 × 221 drawing buffer and a camera aspect of 2.59692. The remaining 0.16% presentation ratio difference is drawing-buffer pixel rounding. The before/after captures are under `test-results/noah-render`. The short-container fixture deliberately leaves the rest of the simulated outer viewport visible below the game. Ordinary play remains full-bleed.
