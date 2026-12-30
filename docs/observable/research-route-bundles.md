# Route-local research exhibits

The research case shell used to statically import thirteen Matter client lab entry points and SpatialScan. Next's generated manifests exposed the combined set on both routes. The shared shell now owns only the common server markup and receives server-rendered children. Each route imports its own client exhibit entry points. The introductory copy remains shared; the visible thin-film evidence plate belongs to the Matter route. All exhibits remain rendered on the server and hydrate normally; no SSR removal, opt-in visibility change, lazy-placeholder substitution or new dependency is involved.

## Actual production build experiment

Baseline: local commit `67dd47c`, tree `76c2648841b8f39a2ecbc2cbbb873cf56c8dd418` (public main `4c1d4c6`). Same local Next.js 16.5.1 production build, same VM, Chromium, static graphics preference, cache disabled through CDP, fresh context for each cold request, reduced motion, 1280px and 390px widths, English and Spanish. All eight cases returned identical byte totals by route. CDP requests were recorded until the load event plus one second and before independent byte fetching; no additional navigation was simulated. An unused legacy no-module script is declared but not requested in this Chromium browser.

| Metric | Both baseline | Matter after | Spatial after |
|---|---:|---:|---:|
| Declared scripts | 17 | 14 | 14 |
| Actual requested scripts | 16 | 13 | 13 |
| Actual resource bytes decoded | 2,289,863 | 1,483,668 | 1,700,404 |
| Actual resources re-gzipped, level 9 | 717,609 | 468,305 | 523,307 |
| Actual CDP encoded bytes (includes response overhead) | 728,348 | 475,771 | 531,231 |
| Declared decoded bytes (including unused script) | 2,402,457 | 1,596,262 | 1,812,998 |
| Declared resources re-gzipped, level 9 | 757,129 | 507,825 | 562,827 |

The measured encoded transfer is 34.68% lower on Matter (252,577 bytes fewer) and 27.06% lower on Spatial (197,117 bytes fewer). This is not a page-load timing, device FPS, CPU, or CDN-cache claim. Compression and transfer framing vary by server; the deterministic gzip recompression measures the same bytes under the same encoder. If a visitor loads both exhibits, the union of actual requested script content is 16 unique hashes in both versions, increasing only from 2,289,863 to 2,292,902 decoded bytes (+0.13%) and 717,609 to 720,166 re-gzipped bytes (+0.36%). Thus the first-route benefit does not imply a saving across every possible multi-route visit.

The production client-reference manifests previously listed 32 client modules each. After the split, Matter lists 31 and no SpatialScan, Spatial lists 19 and none of the thirteen Matter lab entry modules. The actually requested JavaScript contains the expected own exhibit anchor markers and no opposite-route marker among the tested Matter and Spatial markers. The visible shell, ordered stable DOM anchor IDs and case-journey fragments were identical across all eight page visits. Seven Matter React-generated SVG identifiers changed automatically with the React tree, but all generated ARIA relationships resolve. Existing independent native lab controls and no-script fallbacks remain.

Reproduce with `npm run build`, `npm run start -- --hostname 127.0.0.1 --port 3295`, and `node scripts/test-research-route-bundles.cjs` (requires local Playwright Core and Chromium; set NODE_PATH/CHROMIUM_PATH as needed). Use `RESEARCH_ROUTE_BASELINE_MODE=1` on the baseline build, preserve the output, then set `RESEARCH_ROUTE_BASELINE=/path/to/baseline.json` on the candidate to assert the byte savings and stable anchor equality. See `RESEARCH_ROUTE_TEST_URL` and `RESEARCH_ROUTE_TEST_OUT` for endpoint/output. The source unit test also guards the route-local entry points independently of generated manifests.

References: [Next.js Server and Client Components](https://nextjs.org/docs/app/getting-started/server-and-client-components), [Package Bundling](https://nextjs.org/docs/app/guides/package-bundling), [Prefetching](https://nextjs.org/docs/app/guides/prefetching).
