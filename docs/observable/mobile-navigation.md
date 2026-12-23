# Compact mobile station
23 Dec 2026. Main baseline 26cb12ee. The old station consumed 192 CSS px on narrow phones. At 320×568 the first action was below the fold. Use two rows on widths <=680px: identity/language, then three section links, Lab disclosure, graphics toggle. CITY and PIP-BOY remain regular direct links on desktop and are accessible in the native details disclosure on mobile. No menu trap; Escape returns focus, outside pointer and navigation close it. Targets remain at least 44 CSS px. The native summary works without JS. The existing graphics preference and sticky desktop behavior are preserved.

The home hero's mobile layout, not the renderer, has a shorter intro and parallel CTA buttons; very short phones reserve a compact exhibit band above the text. Neither shader/mesh nor material/navigation behavior changes.

Production baselines measured locally in Chromium, reduced motion, English/Spanish, same viewport and font loading before measurements. Numbers are CSS px from top of viewport to CTA bottom:
| Viewport | Language | Before | After |
| --- | --- | ---: | ---: |
| 320×568 | ES | 733 | 495 |
| 320×568 | EN | 721 | 510 |
| 390×844 | ES | 819 | 652 |
| 390×844 | EN | 764 | 652 |
| 680×900 | ES/EN | 865 | 722 |
| 768×1024 | ES/EN | 760 | 760 |
| 1440×900 | ES/EN | 679 | 679 |

Mobile header 192→110 px, desktop unchanged at 72 px. 12 measurements, no horizontal overflow, desktop screenshot unchanged, 36 menu/route checks (six routes × three mobile widths × two languages), keyboard enter/Escape, outside click, both localized links and 44px targets. Reduced motion leaves the shared WebGL canvas unmounted (the actual 2D experiment canvas may remain on its case). Normal mobile Chromium software test toggles 2D→actual cloud-liquid WebGL→2D and retains existing graphics control. Physical phone/GPU latency not measured. Typecheck, scoped lint, production build and 27 tests passed. No private projects or material/City/Pip-Boy files changed.
