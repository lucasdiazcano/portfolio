# City human avatar: full-body licensed model and measured retarget

## Objective
Replace the approximately 3,044-triangle, 18-mesh capsule/rigid stylized avatar
with a coherent realistic clothed generic human. User requested a complete
redesign, not more small upgrades. Preserve the world controller, route
navigation, collision, camera, existing local identity portrait, and terrain
anchor cadence. This is a generic model, not a personal likeness. The old
appearance remains a local load-failure fallback only.

## Research and selection (2027-01-01)
Microsoft Rocketbox's MIT-licensed fully rigged avatar collection was designed
for real-time avatars and VR; the [original paper](https://doi.org/10.3389/frvir.2020.561558)
and [official repository](https://github.com/microsoft/Microsoft-Rocketbox)
document its origin. The actual official preview of Male_Adult_09 was inspected:
human anatomical proportions, detailed navy shirt, denim trousers, real hands,
shoes, eyes, face and hair. The exact official source FBX and optimized
converter mid/low payloads were fetched and hash-verified. The alternative
MakeHuman CC0 approach would require independent clothing/rig assembly; the
ready coherent Rocketbox source is the stronger immediate benchmark.
All source notices, URLs and hashes are in public/city/avatar/NOTICE.md.
No paid services, dependencies or personal photo uploads.

## Reusable local processing pipeline
1. Download the exact two input GLBs listed in NOTICE.md into a local scratch
   folder; verify SHA-256 first.
2. `node scripts/city-avatar/decode-source.mjs input.glb decoded.glb decode.json`.
   Uses the existing Three MeshoptDecoder **offline only**; no runtime decoder.
   Each source joint's world-rest matrix × inverse bind matrix must equal
   the same dequantization transform within 2e-5 before baking.
3. `python scripts/city-avatar/pack-runtime.py decoded.glb runtime.glb report.json mobile`
   (or `desktop`). Prune inactive face/finger descendants to nearest
   retained ancestor; original rest local transforms mean the descendant and
   ancestor skin deformation transforms are identical for all retained poses.
   Mobile merges two compatible opaque primitives and uses a lossless color
   atlas with periodic 8px gutters; preserve original alpha hair. Mobile
   scalar roughness is actual triangle-area-weighted source texture mean
   (.80649). Desktop preserves seven original compressed map payloads, rather
   than a rejected 3.80 MB lossless atlas (one more opaque draw, no new image
   coding loss). Normal/roughness details only use original maps on desktop.
4. `python scripts/city-avatar/verify-packed.py decoded.glb runtime.glb mobile`
   (or desktop): independently compares actual matrices, skin positions,
   normals, triangles and source textures/atlas pixels across 25 deterministic
   bounded rotations. Python NumPy/Pillow already available in processing
   environment; no production runtime requirement.

| Variant | GLB bytes | Main triangles | Model primitives | Textures | Bones |
|---|---:|---:|---:|---:|---:|
| Desktop | 928,832 | 7,426 | 3 | 7 original | 22 |
| Mobile/LOW/ISO | 553,992 | 4,442 | 2 | 2 | 22 |
The separate local ID badge and existing contact shadow add their original
kind of draw. Actual GL submissions, timing, shadows and memory remain native
acceptance measurements. Desktop and mobile runtime GLB hashes:
`df549da4014fc400d6d0d6bdeb8aad5899bbfec96f9238620ec53d22e0081f93`
and `b7b949b1427c4f4a18d4b407359b0d70647df92dae6ad42df90cfbad45316677`.
GLB assets embedded locally, no external URI, no runtime animation clips or
morph targets. No facial animation or finger articulation is claimed.

## Metric source rig
The source rest height is 1.82218m; actual pelvis .89518m, hip width .17674m,
thigh .399035m, calf .396689m, ankle-to-sole .102442m, shoulder 1.42811m.
The old avatar's 0.75m total leg length and .71m world hip were stylized;
forcing the new source into those local pivots would visibly deform anatomy.
Retarget the existing world anchors into actual source metric space, preserve
their yaws and old cadence. Generalized two-bone solver retains exactly the
old default values and output (1,378 reference comparisons). Arm/elbow
counter-swing and torso breathing drive actual skin bones; A-pose arms lowered
to realistic neutral pose. Spine1/2 drive upper-body motion without rotating
the unusual shared Spine parent of thighs. Source skinning remains GPU-side.

Visual pelvis adapts within a 10cm bounded crouch to measured leg reach; a
damped fall/rise plus hard feasible planted constraint avoids snapping.
Unreachable anchor requests are explicit: preserve reachable targets, project
only impossible horizontal reach (height-priority) so the actual shoe sole
follows terrain. This is not a new gait controller and does not fix every
preexisting unreachable stride. Preserve root movement, groundHeight,
collision, camera, speed, controller, anchor targets and yaw. Badge is the
unchanged original local portrait projected onto actual generic shirt
triangles (35 vertices / 48 triangles); skin weights from triangle
interpolation follow the same source skeleton. No personal texture on face.

## Source evidence
- Dequantization products uniform to 2.13e-6 matrix element. Maximum original
  weighted vertex position discrepancy 1.78e-6 m; all original byte weights
  sum 255 and indices valid. Post-prune dynamic skin parity 187,325 vertex
  comparisons, maximum position 1.024e-7m / normal vector 1.698e-7.
- Desktop all seven original embedded image bytes and material/texture
  contracts exact; mobile atlas decoded pixels exactly equal concatenated
  periodic source tiles, affine UV remap error <3e-8, alpha hair payload exact.
- Actual reconstructed packed geometry at neutral source pose: width .56288m,
  height 1.81418m, lowest shoe sole within 3.4e-7m of actual ground. Fixed
  160-frame walk/run/turn CPU source skin witness on both variants: vertical
  sole error ≤3.23e-7m (legacy .06347m), sampled planted horizontal projection
  zero, maximum unreachable swing horizontal projection .17123m (legacy
  .06089m), visual drop .09519m, max one-frame change .02161m, no sinking,
  max axis width .67560m. Swing shortening is a real tradeoff and requires
  actual visual gait acceptance, not claimed solved. Earlier radial clamp
  human variant had .12767m max vertical error; rejected and corrected.
  Intermediate CPU harness incorrectly used updateWorldMatrix, not Three's
  SkinnedMesh.updateMatrixWorld bind update; actual ankle orientation and
  location were exact, and correcting harness recovered the real sole metric.
  Retain no native gait claim before browser witness.
- Six focused TS tests and scoped ESLint passed.

## Runtime and predeclared acceptance gates (pending)
Runtime async local GLTFLoader, previous appearance retained on quality swap,
fallback legacy only while load fails/pends. One continuing motion/anchor
controller across ISO/third-person and quality switches. Old model-owned
geometry, textures, materials and skeleton disposed on switch/departure.
Mobile viewport (<600px), LOW and ISO use low; desktop HIGH third-person mid.
Alpha hair does not cast solid card shadows. Real browser asset load and
actual texture/geometry lifecycle still to verify.

Fixed matched baseline/candidate desktop HIGH and LOW ISO/rear plus emulated
mobile initial LOW ISO/rear (six conditions), fresh-context ABBA pooled
p50/p95/mean ≤15% unless separately specified prior to measurement. No
rerun-until-pass. Actual near/front/side/rear/ISO captures at representative
camera, real 3–5s walking/running/turn video; two independent reviewers must
see a materially stronger, naturally articulated human without obvious
sliding, disconnection, clipping or toy appearance. Actual movement/collision,
curb crossing, stop/turn, camera/quality change and dialog/route restore.
Do not accept a still image alone, or suppress known inherited gait failures.
Native build, global typecheck, full City suite against exact parent,
disposal/loading/network and live release verification still required.

## Actual production-route visual evidence, 2027-01-01
Runtime source d2be0bdf7313097ee46402fe5efd4c3bcb5c7d37, build
ma4osYcI3u3pLZT_fBOL0, baseline exact local 936c732 (public 44a132e2).
Strict global typecheck, City lint and production build passed. An obsolete
old-head test intentionally hashed the entire previous frame function; the
test-only ac7d3df correction removes **only** the exact new licensed model
branch before requiring the original unchanged SHA-256 of the legacy fallback.
All original portrait/aspect/source checks retained. Full suite now 150/160
against 142/152 baseline: same ten inherited gait/navigation failures; eight
added tests pass, no new known source suite regression. Original failing test
receipt retained separately.

Sixteen actual matched screenshots: desktop 1000 HIGH and emulated mobile
390 initial LOW, ISO/rear/side/front. Both independent visual reviewers
accepted the strong gain over the old capsule avatar: coherent anatomy, face,
hair/hands, original source fabric and shoes, local skin-following portrait
badge visible, no apparent new material seam, disconnected limb or support gap.
ISO dark shirt and slimmer anatomy are less conspicuous than prior bright
orange, but remain visible. Actual default third-person and motion previews
are local production route frames, not Blender concept pictures.
Actual one-frame submissions including available shadow draws (not FPS):
desktop HIGH rear 281→255, 120,776→129,594 triangles and 22→31 textures;
mobile LOW rear 159→146, 109,626→111,330 triangles and 15→19 textures.
Texture counts include skin/bone and badge/scene resources; no claim of
unchanged GPU memory. All four art arms had zero page errors, external
requests or console warnings.

Actual real keyboard walk20/run16/turn12/stop12 rAF frames captured with the
browser compositor; desktop candidate/baseline each 45 encoded image frames,
mobile each 41. Time-normalized silent replay at 12fps: actual captured frames,
not a real-time hardware FPS claim; desktop capture wall time ~16.7s, mobile
~7.1s. Reviewers inspected sequential actual frames and contact sheets, not
claimed to have played an MP4 directly. They accepted the local human artwork
and coherent motion silhouettes without severe clipping/disconnection or
clearly visible planted foot slide. Measured native sampled vertical sole
error ≤2.394e-7m desktop and ≤2.144e-7m mobile, horizontal planted projection
zero in sampled states. Unreachable swing projection reached .343m desktop /
.273m mobile at actual slower software frame steps; running reads as brisk,
somewhat stiff walking, arms often down and flat feet, pronounced crouch and
raised knee near turn/stop. This is improved appearance and retained
procedural locomotion, not natural motion-capture gait or proof of smooth
continuous animation. Further gait research remains warranted.

Fixed timing, actual lifecycle, and release status are separate pending gates.

## Fixed software timing result: **candidate gate failed**
Predeclared fresh-context ABBA, 15 s/arm, 24 completed arms; pooled mean,
p50 and p95 each ≤15% or less. HIGH desktop two completed conditions retained
exact. Original LOW ISO readiness harness was inherited from rear-only tests
and waited for ≥11 renderer textures even though actual baseline initial
LOW ISO has exactly10 stable textures. No LOW arm had begun sampling; aborted
setup preserved. Corrected only view-specific readiness, continued all four
unsampled original LOW conditions in original order. No already-measured arm
repeated, no threshold/window change.

| Actual software condition | n A/B | mean Δ | p50 Δ | p95 Δ | Gate |
|---|---:|---:|---:|---:|---|
| desktop HIGH ISO | 143/142 | +.649% | 0% | −33.325% | PASS |
| desktop HIGH rear | 107/101 | +5.361% | +5.860% | −6.055% | PASS |
| desktop LOW ISO | 187/183 | +2.074% | 0% | −33.300% | PASS |
| desktop LOW rear | 130/132 | −2.806% | 0% | −28.553% | PASS |
| mobile LOW ISO | 363/359 | +.723% | 0% | 0% | PASS |
| mobile LOW rear | 232/228 | +1.755% | 0% | **+15.374%** | **FAIL** |

Mobile rear raw pooled p95 216.6→249.9ms; mean 129.880→132.159ms
(+2.279ms), p50 133.3ms both. Individual p95 old A1/A2 250/183.4ms,
candidate B1/B2 250/166.7ms, maxima 266.7→316.7ms. This is a one-quantum
software tail difference, but still exceeds the fixed threshold by .374
percentage points. Candidate is NOT an all-six-pass release. Actual
frame submissions 159→146, triangles109,626→111,330, texture count15→19.
No causal GPU/CPU bottleneck has been isolated; no favorable rerun or
hardware FPS inference. Bounded source-only lower geometry research
is separate from the original rejected timing result.

## Normal runtime lifecycle and fault diagnostics
Actual supported Menu→quality→Continue exploring, rapid high/low with
delayed local load, ISO/third-person swaps retained spawn/motion state.
Original post-entry hidden-select harness timeout preserved and corrected
only to actual visible control. Five tracked replaced/final human models:
each distinct geometry, material, texture and skeleton received exactly
one disposal on replacement/departure, detached; current visible rig had
no premature disposal. Both baseline/candidate real WebGL loss/restore
returned a visible textured scene; inherited stale-context delete warnings
occurred in both, so no claim of warning-free recovery or pixel parity.
Candidate actual curb x8.62035→9.52525, planted source sole .13000002m
on sidewalk (target .13), swinging .174999888m (target .175), no clamp.
Both actual route to Globant x0 z−11.999964 opened dialog; W held did
not move marker; close and route departure succeeded. Old canvas detached
and context lost, though lost event not observed at final sample.
Blocking local GLB kept genuine old character fallback, portrait present,
no page errors. Missing-portrait scenario **failed**: original fallback
useTexture rejects and actual SceneBoundary failure overlay intercepted
Enter before licensed model could commit; bounded direct diagnostic confirmed
the overlay. This is a real fault-path blocker, not a normal-path art
failure. Source-only fail-soft correction is a separate follow-up; no
publication of this timing-failed candidate.

## Source-only follow-up (not native validated)
The optional legacy fallback portrait now uses a local TextureLoader lease:
missing image returns null rather than throwing through the scene boundary;
a stale asynchronous texture is released exactly once and a successful
texture is owned until fallback unmount. Three additional pure lease tests
and all original byte-exact identity/fallback frame assertions pass. Both
independent source reviewers pass; actual missing-image browser acceptance
and clean release build remain pending.

### Rejected lower-geometry experiment
The installed meshoptimizer 0.22 attribute-aware simplifier was evaluated
offline against the actual source LOW body primitive only (1,906 triangles /
1,293 vertices), preserving head/hair, source shoe/limb articulation,
shirt badge area, exact skin/UV discontinuity topology and original
geometry/texture bytes on retained vertices. At actual mobile vFOV55° and
844 px viewport, focal length ~811 px; a conservative surface depth4.4m
gives ~5.4mm/px. Fixed absolute combined simplifier error budget2.7mm
(~0.5 projected pixel), normal/UV/22 dense skin weights, LockBorder,
target20% body reduction / minimum meaningful10%. This estimated error
would have required an independent skinned bidirectional nearest-triangle
surface oracle across actual poses if a meaningful simplified mesh existed.

Three progressively corrected classifications, same geometry/error target:
1. Blanket neighboring weight-gradient locking plus one-ring: 1,284 locked,
   1,852 protected triangles, zero reduction (overconservative).
2. True duplicate-position UV/skin seams rather than smooth gradients
   plus one-ring around all seams: 1,223 locked, 1,645 protected faces,
   zero reduction.
3. Exact anatomical protected triangle ring plus locked seam vertices
   and verified original border edges (not unnecessary adjacent seam fan):
   1,122 locked, 1,424 protected faces, 502 seam vertices, all 624 original
   border edges retained, no missing/added edges, zero reduction.
All rejected on objective minimum reduction and original LOW byte-exact
asset retained. No posed distance oracle or native timing was warranted
because no changed acceptable geometry existed. The estimated combined
error was zero solely because each result was identical; not an
optimization claim. Raw reports in docs/city/benchmarks, exact failed
source script scripts/city-avatar/simplify-body.mjs. No proof that either
geometry or CPU processing caused the narrow mobile rear p95 failure.

## Explicit release decision, 2027-01-01
The user accepted the disclosed release-specific tradeoff: publish this human
redesign and continue optimizing. Exactly five of the six original fixed
software timing conditions passed; mobile LOW rear p95 +15.374% versus the
predeclared +15% limit remains a **FAIL** (mean +1.755%, median unchanged).
This decision does not change any threshold, waive future regressions, or
establish hardware FPS. The three geometry simplification attempts rejected
above did not change either runtime asset. The separate experimental CPU
orientation cache is excluded from this release. The bounded fallback
portrait correction described above is included; fresh clean release build
and actual normal/missing-image runtime acceptance remain required before
publication.

Clean release receipt: code rebased without changes onto local production
mirror 83698fed (public bbe26f1), typecheck/City lint/build pass; build ID
6hQ3vGxrsTo61fdM9PL2G. Full suite 153/163 vs 142/152 baseline, the same
10 inherited gait/navigation failures, no new. Actual EN route smoke three
cases: normal model and local badge; missing portrait retains human with no
badge; missing portrait and GLB retains original fallback character. Each
entered the district, selected third person, moved using W from z14.99997 to
13.93683, one active canvas, no page errors or SceneBoundary. Normal case had
zero console warnings; fault cases had expected intentionally blocked asset
warnings only. Exact tested City JS 111459B SHA256
cc33a503c20daf65c239118b36ab01fdbd7cea17255884c4babbb8bf0f42f7be.
The original three strict rejected geometry attempts and five-of-six timing
result remain unchanged. This clean acceptance smoke was not a timing rerun.
