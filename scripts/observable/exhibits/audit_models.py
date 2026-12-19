import json,struct,sys,pathlib
for p in map(pathlib.Path,sys.argv[1:]):
    raw=p.read_bytes()
    magic,version,total,jlen,jtype=struct.unpack_from("<4sIIII",raw)
    assert (magic,version,total,jtype)==(b"glTF",2,len(raw),0x4e4f534a)
    data=json.loads(raw[20:20+jlen])
    assert not data.get("images") and not data.get("extensionsRequired")
    prim=[q for n in data["nodes"] if "mesh" in n for q in data["meshes"][n["mesh"]]["primitives"]]
    tris=sum(data["accessors"][q["indices"]]["count"]//3 for q in prim)
    assert all(q.get("mode",4)==4 for q in prim)
    assert tris<60000
    roots=[data["nodes"][i]["name"] for i in data["scenes"][0]["nodes"]]
    print(f"{p.name}: {len(raw):,} bytes; {tris:,} triangles; {len(roots)} articulation roots")
    print("  "+", ".join(roots))
