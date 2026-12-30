# Matter Engine focused exploration

The original Matter Engine case remains at /[locale]/projects/matter-engine and its fragment URLs, lab implementations, case journey, workflow and evidence remain in place. The main project archive keeps its 47 existing experiment entries and their legacy destination paths.

A new visual entry point /[locale]/projects/matter-engine/explore is grouped into five focused routes:

| Route | Existing indexed experiments | Direct lab modules |
|---|---:|---:|
| fluids | 5 | 3 |
| heat | 5 | 5 |
| light | 6 | 7 |
| materials | 2 | 3 |
| motion | 3 | 3 |

All 21 indexed Matter experiments occur once in the catalog. Four additional existing sub-labs (moving caustics, capillary film leveling, distributed photoelastic contact, Doppler audition) are linked in the relevant topic. The same actual components and nested slot composition are used, not copied physics code. Each focused anchor also links to the corresponding original fragment. Exact existing preview WebPs, lazy native images, native navigation without route prefetch and localized labels. The catalog mounts no lab canvases or lab client module. Each topic imports its own lab modules directly; no dynamic route with an eager all-lab import/switch.

Current Next build emits request-time server-rendered routes (ƒ), not pre-generated static HTML (existing shared locale layout remains unchanged). Both languages have distinct canonical and alternate language links, matching Open Graph URLs/title/description, and existing full-case canonical is unchanged. The language switch retains recognized fragment links with JavaScript; without it, it still opens the other language's corresponding page. No hero, City, Pip-Boy, lab physics or media assets modified.

## Verification

Run node --test scripts/test-matter-topics.mjs for registry completeness, exact direct imports, and 12 canonical identities. scripts/test-matter-topics-browser.cjs uses a local production server, fresh browser contexts, a fixed static graphics setting, disabled cache and actual Chromium network events; it verifies direct module membership, script contents, document bytes, original link targets, locale, metadata, keyboard focus, no overflow, and static no-JavaScript views. Its measurements are local cold-page evidence, not end-to-end performance claims on a physical phone or CDN.

Observed ES desktop on this build:
| Route | Response HTML decoded bytes | Actual initial JS transferred bytes | Canvas elements |
|---|---:|---:|---:|
| Full case | 641704 | 544079 | 21 |
| Explore | 70785 | 276559 | 0 |
| Fluids | 292327 | 323723 | 2 |
| Heat | 126013 | 323319 | 8 |
| Light | 137135 | 390934 | 1 |
| Materials | 89478 | 312073 | 5 |
| Motion | 94574 | 307837 | 5 |

Measured at initial navigation, after load plus 650 ms, before user interaction; images, HTML and JS measured separately. HTML is decoded response bytes; JS is Chromium Network.loadingFinished.encodedDataLength (includes transfer overhead). The original full-case initial JS transfer on the previous exact production build was 539691 B. This change re-partitions shared script chunks, increasing full-case transfer about 0.8% while focused pages reduce it by approximately 28–49% versus the same-build full case. The catalog reduces decoded HTML by approximately 89%. Actual module manifests confirm 0 catalog lab modules and 3–7 direct lab modules per topic, compared with 21 in the original full case.
