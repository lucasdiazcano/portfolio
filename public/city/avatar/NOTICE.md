# City human avatar: provenance and notices

This generic human is **Microsoft Rocketbox Male_Adult_09**, not a reconstruction
or likeness of the portfolio owner. No personal photograph was sent to a model
provider. The existing local portfolio portrait remains a separate small player
ID badge.

Original Microsoft Rocketbox (Copyright 2020 Microsoft), MIT:
https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Adults/Male_Adult_09

The official source FBX (522,176 bytes, Git blob
78796aac1565ed324548de9b04d5eb7ed6efd6cc; SHA-256
ebb89800dbad28b4352369c7149314e010806268a28d7f5bb954a4393bba3d00)
and official preview were retrieved and inspected on 2027-01-01. See
LICENSE-ROCKETBOX.md.

The local runtime assets are adapted from the public optimized GLB conversion:
https://github.com/ch-bas/rocketbox-threejs/tree/f0203b991d1ec3267fd05284efdf3f16c5f256f5
The deployed conversion bytes were individually hash-verified; the Git commit
identifies the converter source and notices, not an asserted deployment SHA.
See LICENSE-CONVERTER.txt and LICENSE-ROCKETBOX-CONVERTER.md.

- https://ch-bas.github.io/rocketbox-threejs/Male_Adult_09.mid.glb
  1,112,096 bytes, SHA-256
  771fc45c454df61dcc72efd3da75f3a08fee8b44f06048849aae23557567ec19.
- https://ch-bas.github.io/rocketbox-threejs/Male_Adult_09.low.glb
  512,148 bytes, SHA-256
  4f11773e75b2741c16e568da8ee60bda59bb74d3e6a52e49a5fafd93a783c81f.

Offline adaptation: bake mesh quantization using verified original inverse bind
transforms; preserve source rest positions/normals/indices/skin weights;
remove unused facial morphs and collapse static descendants to 22 active
ancestor joints; desktop preserves seven original compressed texture payloads;
mobile combines opaque skin/wardrobe primitives in a lossless wrap-padded
color atlas and preserves original alpha hair. No external renderer or runtime
network asset dependencies. Reproduction scripts and validation in
scripts/city-avatar and docs/city/HUMAN-AVATAR.md.
