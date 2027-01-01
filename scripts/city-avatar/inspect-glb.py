#!/usr/bin/env python3
"""Lightweight local glTF binary audit, before loading a browser or Blender."""
import hashlib
import json
import struct
import sys
from pathlib import Path

def main(path: Path):
    blob = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", blob)
    if magic != b"glTF" or version != 2 or length != len(blob):
        raise ValueError("Invalid GLB v2 envelope")
    offset = 12
    doc = None
    bin_len = 0
    while offset < len(blob):
        size, kind = struct.unpack_from("<II", blob, offset)
        offset += 8
        payload = blob[offset:offset + size]
        if len(payload) != size:
            raise ValueError("Invalid GLB chunk size")
        if kind == 0x4E4F534A:
            doc = json.loads(payload)
        elif kind == 0x004E4942:
            bin_len += size
        offset += size
    if doc is None or offset != length:
        raise ValueError("Missing JSON or misaligned chunks")
    nodes = doc.get("nodes", [])
    accessors = doc.get("accessors", [])
    parents = {child: i for i, node in enumerate(nodes) for child in node.get("children", [])}
    def acc(index):
        a = accessors[index]
        return {key: a[key] for key in ("count", "type", "componentType", "min", "max", "normalized") if key in a}
    mesh_rows = []
    for i, mesh in enumerate(doc.get("meshes", [])):
        for j, p in enumerate(mesh["primitives"]):
            mode = p.get("mode", 4)
            n = accessors[p["indices"]]["count"] if "indices" in p else accessors[p["attributes"]["POSITION"]]["count"]
            mesh_rows.append({
                "mesh": i, "name": mesh.get("name"), "primitive": j,
                "mode": mode, "triangles": n // 3 if mode == 4 else None,
                "vertices": acc(p["attributes"]["POSITION"]), "material": p.get("material"),
                "attributes": sorted(p["attributes"]), "morphTargets": len(p.get("targets", [])),
                "extensions": sorted(p.get("extensions", {})),
            })
    skins = []
    for s in doc.get("skins", []):
        skins.append({
            "name": s.get("name"), "skeleton": s.get("skeleton"),
            "joints": [{"node": i, "name": nodes[i].get("name"),
                        "parent": parents.get(i), "translation": nodes[i].get("translation"),
                        "rotation": nodes[i].get("rotation"), "scale": nodes[i].get("scale"),
                        "matrix": nodes[i].get("matrix")} for i in s["joints"]],
        })
    external = [obj["uri"] for key in ("images", "buffers") for obj in doc.get(key, [])
                if "uri" in obj and not obj["uri"].startswith("data:")]
    report = {
        "file": path.name, "bytes": len(blob), "sha256": hashlib.sha256(blob).hexdigest(),
        "generator": doc.get("asset", {}).get("generator"),
        "extensionsUsed": doc.get("extensionsUsed", []), "extensionsRequired": doc.get("extensionsRequired", []),
        "binaryBytes": bin_len, "externalURIs": external,
        "triangles": sum(p["triangles"] or 0 for p in mesh_rows),
        "primitiveCount": len(mesh_rows), "meshes": mesh_rows,
        "skins": skins, "animations": [{"name": a.get("name"), "channels": len(a.get("channels", []))}
                                        for a in doc.get("animations", [])],
        "materials": doc.get("materials", []),
        "images": doc.get("images", []), "textures": doc.get("textures", []),
    }
    print(json.dumps(report, indent=2))
    if external:
        raise ValueError("GLB refers to external resources; do not load until resolved locally")

if __name__ == "__main__":
    main(Path(sys.argv[1]))
