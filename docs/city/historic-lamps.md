# Historic cast iron / opal street lantern source candidate
Base: exact Pip compact parent 5dca52388639e121614b2e197765dcf99bd6ffa4, with released recessed facades and old planter crowns untouched. Replaces only the six existing street lamps from PortenoCorner. Current normal-route baseline screenshots in the vegetation test evidence show blunt box base, thin shaft and rectangular yellow box head; visually dated, especially close in third person.

## Primary design references
- [GCBA urban design manual, farolas históricas](https://buenosaires.gob.ar/gcaba_historico/desarrollourbano/manualdedisenourbano/equipamiento/alumbrado/farolas-historicas): cast iron or steel columns, cast metal capitals, glass/polycarbonate canopy, maintenance access.
- [Official 2010 tender Barrancas historical F2/F3](https://documentosboletinoficial.buenosaires.gob.ar/publico/20100521ax.pdf#page=125): historic single model 4.5m scale.
- [Official bid appendix](https://documentosboletinoficial.buenosaires.gob.ar/publico/LIC-LIC-CIRCULAR-SIN-CONSULTA-2-MAYEPGC-DGORU-347-16-ANX.pdf#page=1): octagonal ribbed canopy, roof/base, finial and transparent or opal glazing.
- [GCBA Farola Mayo material description](https://buenosaires.gob.ar/gcaba_historico/desarrollourbano/manualdedisenourbano/equipamiento/alumbrado/farolas-historicas/farola-mayo): cast iron, satin enamel.
This is an original illustrative procedural lantern, not a replica or measured reconstruction. No downloaded geometry/texture.

## Geometry/material and resource contract
- Exact six STREET_LAMPS locations and existing .5×.5m collision footprints; world/navigation untouched. Lamp 0–4.56m same baseline height; plinth radius .205m (inside .25m), maximum head radius .325m; tapered shaft, stepped collars, octagonal metal lower cup, 8 actual tapered opal panels and 8 actual solid corner ribs, roof and pointed finial.
- Two global instanced batches, one metal one opal, instead of old three (box-metal/pole/lantern). Geometry 372 metal +16 opal triangles =388/lamp, 2,328 total (old ~624, net +1,704). Shared prototype typed arrays total 13,992 bytes plus instance transforms; no new textures, no per-frame CPU operations.
- Enamel is dielectric approximation metalness0, roughness.55; opal diffuse non-metal roughness.48, opaque side panes, no transparency/alpha test or emissive in current daytime-only scene. No new point lights or changes to existing corner lights/global rendering.
- Three pure tests pass, finite positive-wound nondegenerate geometry, deterministic metric extents, eight actual panes and normals, six original collision centers and budget. Tests alone do not establish aesthetic or performance.

## Pending native gate
Actual CITY low/high and ISO/third-person matched positions, desktop and mobile. Baseline camera projection head approx27×34px desktop ISO, ~30×27px desktop third spawn, ~12×15px mobile ISO. Mobile third spawn does not show lamp center due narrow FOV: use native touch yaw or walk toward lamp, not just default capture. Native close desktop third matched player and camera yaw/positions, inspect octagonal glazing and cast iron silhouette vs old box. No photorealism claim; reject if decorative detail is lost or close shape looks primitive, if daylight looks unnaturally glowing, or if controlled frame budget fails. No build/browser yet; unpublished.

## Independent source review and native witness protocol
Independent CPU audit of exact 13ebede: all triangle normals finite/unit-length; positive face orientation (min face/vertex cosine .6145 metal, ~1 glass), actual Three Raycaster 8/8 face-center rays hit opal first and 8/8 corner rays hit ribs first. Decorative rib ends and opal sides are not separate watertight solids; metal sill/roof should hide ends. Inspect close for exposed seam; only if visible, extend ribs 2–4mm within existing caps without adding triangles.

Runner scripts/test-city-historic-lamps-browser.cjs records baseline/candidate build IDs, URL pair, raw 10-second sample intervals and WebGL draw/triangle counters, JS heap, errors and screenshots. Low desktop 1000×700 and low mobile 390×844 ABBA (baseline/candidate/candidate/baseline); high desktop native close matched pair. Normal iso and third-person from exact spawn; mobile second round native touch yaw −100px (no direct camera state writes), desktop high native WASD moves alongside west lamp row (x≈−5.4,z≈14), then pitch via native mouse dy−100; captures default close and head view, records measured marker pose and drag. No photo-realism claim; predeclared 15% p50/p95 frame-time cap, material legibility/closed-looking seams in actual progressive views. Baseline should be exact latest published portfolio parent build if available, otherwise preserve existing City facade baseline until equivalence of City source and current parent build confirmed. No browser until assigned slot.

## Native release evidence (accepted)
Rebased onto exact local Pip controls parent 850efa193382f3039179dff18f602ad0dac79b33, unchanged CITY source vs original façade baseline. Application candidate 9c2fc77ba676ac7bfeffc14074bd86946f5ea330 (tree d6783452...), Build ID 79P818cUmEOVBqRZ2Xkwf. Baseline exact current parent Build ID oDfLL7KuI8ZlRhinxD2Dj. Only City feature/test/runner/docs changed. Typecheck, targeted ESLint, production build PASS; City suite114/124, **same ten pre-existing gait/navigation failures** by name; all 3 lamp tests pass. No runtime exceptions, console warnings, layout overflow in ten actual paired normal-route sessions plus two screenshot-only close sessions. All timings SwiftShader emulation, not real-device/GPU FPS or universal gain.

| condition | baseline p50/p95 ms | candidate p50/p95 ms | mean baseline→candidate ms | gate |
|---|---:|---:|---:|---|
| desktop low iso n94/92 |216.7/399.9|216.7/416.6|214.89→220.64|PASS|
| desktop low third n71/67 |283.4/483.3|300.1/333.3|284.96→300.98|PASS|
| mobile low iso n200/203 |100/133.3|100/116.7|100.41→98.68|PASS|
| mobile low third n128/128 |150/200.1|150.1/216.7|157.68→157.55|PASS|
| desktop high iso n36/34 |283.3/350|300/350.1|281.93→299.5|PASS|
| desktop high third n29/30 |350/433.4|333.4/483.3|355.16→337.77|PASS|
| desktop high near n25/27 |400/533.3|383.3/433.3|415.31→381.46|PASS|

Pooled nearest-rank desktop/mobile low ABBA 10s intervals; high single matched pair. Actual draws −1 low (94→93/195→194 desktop,98→97/175→174 mobile), −2 including shadows high (209→207/310→308), triangles +1704 low/+3408 high. Heap sample varied baseline/candidate ~37–50MB/39–47MB; no memory gain claimed. Existing GPU textures count unchanged per corresponding runs. Measured lamp-region matched low iso RGB MAE11.75 code values, 25.65% pixels >4; outside conservative lamp regions MAE.0181 and 501 pixels >4 among 680,786, localized change.

High native close player x−5.50395 baseline /−5.40265 candidate, z13.94978 identical, actual pitch−100 drag. Candidate close crop shows 8-rib profile, fitted opal panels, lower cup and roof/finial; no visibly exposed rib seams. Baseline top partially clipped, so screenshot-only matched additional witness x−5.4439,z14.99997 exactly both, same native pitch−100. Entire lamp in both high frames: old box base/bright rectangular pane vs new stepped cast iron base, tapered post and octagonal milky daylight head. Mobile native touch yaw shows west lamp, while default narrow third spawn hides lamp. Isometric normal view heads visibly finer and less blocky; mobile iso detail necessarily tiny. Existing primitive shrubs intentionally untouched. No claim photorealism, no new lighting/shader/texture/collision changes. Candidate passes predefined 15% timing budget, local visual gate; recommend integration, root owns publication.
