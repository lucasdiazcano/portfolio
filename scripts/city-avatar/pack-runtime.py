#!/usr/bin/env python3
"""Merge compatible opaque surfaces, create wrap-padded local atlases and prune
static joint descendants. Inputs are verified metric-rest decoded Rocketbox GLBs.
No external runtime decoder, no model/texture downloads.
"""
import copy
import hashlib
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

KEEP = {
    "Bip01 Pelvis", "Bip01 Spine", "Bip01 Spine1", "Bip01 Spine2",
    "Bip01 Neck", "Bip01 Head",
    *{f"Bip01 {side} {joint}" for side in ["L", "R"]
      for joint in ["Thigh", "Calf", "Foot", "Toe0", "Clavicle", "UpperArm", "Forearm", "Hand"]},
}
TYPES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
DTYPES = {5121: np.dtype("u1"), 5123: np.dtype("<u2"), 5126: np.dtype("<f4")}

def pack(input_path: Path, output: Path, report_path: Path, mobile: bool):
    blob = input_path.read_bytes()
    n = struct.unpack_from("<I", blob, 12)[0]
    doc = json.loads(blob[20:20+n])
    binary = blob[28+n:]
    assert doc["extensionsRequired"] == ["EXT_texture_webp"]
    assert len(doc["skins"]) == 1
    def view(index):
        v = doc["bufferViews"][index]
        return binary[v.get("byteOffset", 0):v.get("byteOffset", 0)+v["byteLength"]]
    def read(index):
        a = doc["accessors"][index]
        return np.frombuffer(view(a["bufferView"]), dtype=DTYPES[a["componentType"]],
                             offset=a.get("byteOffset", 0), count=a["count"]*TYPES[a["type"]]).reshape(a["count"], -1).copy()
    primitives = {p["material"]:p for mesh in doc["meshes"] for p in mesh["primitives"]}
    assert set(primitives) == {0, 1, 2}
    buffers, views, accessors, images, textures = bytearray(), [], [], [], []
    def write(data, target=None):
        while len(buffers) % 4:
            buffers.append(0)
        v = {"buffer":0,"byteOffset":len(buffers),"byteLength":len(data)}
        if target:
            v["target"] = target
        views.append(v)
        buffers.extend(data)
        return len(views)-1
    def add(a, c, kind, normal=False, target=None, bounds=False):
        a = np.asarray(a,dtype=DTYPES[c])
        spec={"bufferView":write(a.tobytes(),target),"componentType":c,"count":len(a),"type":kind}
        if normal:
            spec["normalized"]=True
        if bounds:
            spec.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
        accessors.append(spec)
        return len(accessors)-1
    def add_image(data, name):
        images.append({"name":name,"mimeType":"image/webp","bufferView":write(data)})
        textures.append({"sampler":0,"extensions":{"EXT_texture_webp":{"source":len(images)-1}}})
        return len(textures)-1
    def pixels(i):
        return np.asarray(Image.open(io.BytesIO(view(doc["images"][i]["bufferView"]))).convert("RGB"))
    # Preserve exact original decoded pixels, including periodic border samples.
    gutter=8
    def atlas(a,b,name):
        p,q=pixels(a),pixels(b)
        assert p.shape==q.shape and p.shape[0]==p.shape[1]
        atlas_image=np.concatenate([np.pad(p,((gutter,gutter),(gutter,gutter),(0,0)),mode="wrap"),
                                    np.pad(q,((gutter,gutter),(gutter,gutter),(0,0)),mode="wrap")],axis=1)
        data=io.BytesIO()
        Image.fromarray(atlas_image).save(data,format="WEBP",lossless=True,method=4)
        # Prove lossless atlas decoding, not merely original texture names.
        assert np.array_equal(np.asarray(Image.open(io.BytesIO(data.getvalue())).convert("RGB")),atlas_image)
        return add_image(data.getvalue(),name),p.shape[0]
    size=pixels(1).shape[0]
    if mobile:
        base,size=atlas(1,4,"body_head_color")
        hair=add_image(view(doc["images"][6]["bufferView"]),"original_hair_opacity")
    else:
        # Source compressed WebP textures are much smaller than a new lossless
        # desktop atlas. Keep all seven payloads byte-identical and three draws.
        for i in range(len(doc["images"])):
            add_image(view(doc["images"][i]["bufferView"]),doc["images"][i]["name"])
        textures=copy.deepcopy(doc["textures"])
    # Reduced-joint exact transfer: static local descendants have the same skin
    # deformation matrix as the closest animated ancestor in all retained poses.
    nodes=doc["nodes"]
    skin=doc["skins"][0]
    parents={child:i for i,n in enumerate(nodes) for child in n.get("children",[])}
    kept=[i for i in skin["joints"] if nodes[i]["name"] in KEEP]
    assert len(kept)==len(KEEP)==22
    retained={node:i for i,node in enumerate(kept)}
    mapping=[]
    for j in skin["joints"]:
        k=j
        while k not in retained:
            k=parents[k]
        mapping.append(retained[k])
    inverse=read(skin["inverseBindMatrices"])
    inverse_new=inverse[[skin["joints"].index(j) for j in kept]]
    ibm=add(inverse_new,5126,"MAT4")
    def read_attrs(p, tile=None):
        a={k:read(v) for k,v in p["attributes"].items()}
        uv=a["TEXCOORD_0"].astype(np.float64)/65535
        assert (uv>=0).all() and (uv<=1).all()
        if tile is not None:
            pitch=size+2*gutter
            uv=(uv*size+np.array([gutter+tile*pitch,gutter]))/np.array([2*pitch,pitch])
        a["TEXCOORD_0"]=uv.astype("<f4")
        jnew=np.zeros_like(a["JOINTS_0"],dtype=np.uint8)
        wnew=np.zeros_like(a["WEIGHTS_0"],dtype=np.uint8)
        for i,(j,w) in enumerate(zip(a["JOINTS_0"],a["WEIGHTS_0"])):
            mapped={}
            for index,weight in zip(j,w):
                if weight:
                    target=mapping[index]
                    mapped[target]=mapped.get(target,0)+int(weight)
            ordered=sorted(mapped.items(),key=lambda pair:(-pair[1],pair[0]))
            assert len(ordered)<=4 and sum(w for _,w in ordered)==255
            for q,(index,weight) in enumerate(ordered):
                jnew[i,q],wnew[i,q]=index,weight
        a["JOINTS_0"]=jnew;a["WEIGHTS_0"]=wnew
        return a,read(p["indices"]).ravel()
    body,bi=read_attrs(primitives[0],0 if mobile else None)
    head,hi=read_attrs(primitives[1],1 if mobile else None)
    opacity,oi=read_attrs(primitives[2])
    opaque={k:np.concatenate([body[k],head[k]],axis=0) for k in body}
    indices=np.concatenate([bi,hi+len(body["POSITION"])])
    def emit(a,i,material):
        assert i.max()<len(a["POSITION"])
        return {"attributes":{
            "POSITION":add(a["POSITION"],5126,"VEC3",target=34962,bounds=True),
            "NORMAL":add(a["NORMAL"],5126,"VEC3",target=34962),
            "TEXCOORD_0":add(a["TEXCOORD_0"],5126,"VEC2",target=34962),
            "JOINTS_0":add(a["JOINTS_0"],5121,"VEC4",target=34962),
            "WEIGHTS_0":add(a["WEIGHTS_0"],5121,"VEC4",normal=True,target=34962)},
            "indices":add(i,5123,"SCALAR",target=34963),"material":material,"mode":4}
    if mobile:
        opaque_primitives=[emit(opaque,indices,0)]
        hair_primitive=emit(opacity,oi,1)
    else:
        opaque_primitives=[emit(body,bi,0),emit(head,hi,1)]
        hair_primitive=emit(opacity,oi,2)
    # Representative mobile roughness is weighted by actual per-triangle metric
    # surface area and sample at its original texture-space centroid.
    rr=[]
    for mat,a,idx,img_idx in [(0,body,bi,2),(1,head,hi,5)]:
        orig_uv=read(primitives[mat]["attributes"]["TEXCOORD_0"]).astype(np.float64)/65535
        f=idx.reshape(-1,3);v=a["POSITION"][f]
        area=np.linalg.norm(np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]),axis=1)/2
        pix=pixels(img_idx);xy=(orig_uv[f].mean(axis=1)*size).astype(int)%size
        rr.append((np.sum(area*pix[xy[:,1],xy[:,0],1]/255),np.sum(area)))
    avg_rough=sum(r[0] for r in rr)/sum(r[1] for r in rr)
    if mobile:
        opaque_mat={"name":"Rocketbox opaque wardrobe and skin","pbrMetallicRoughness":{"metallicFactor":0,"baseColorTexture":{"index":base},"roughnessFactor":float(avg_rough)}}
        hair_mat=copy.deepcopy(doc["materials"][2])
        hair_mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]=hair
        materials=[opaque_mat,hair_mat]
    else:
        materials=copy.deepcopy(doc["materials"])
    # Preserve root, two existing primitive mesh nodes, and only necessary bones.
    all_kept=set(kept)|{i for i,n in enumerate(nodes) if "mesh" in n}|set(doc["scenes"][doc["scene"]]["nodes"])
    ordered=sorted(all_kept);remap={old:new for new,old in enumerate(ordered)}
    new_nodes=[]
    for old in ordered:
        node=copy.deepcopy(nodes[old]);node["children"]=[remap[c] for c in node.get("children",[]) if c in all_kept]
        if not node["children"]:
            node.pop("children")
        if "mesh" in node:
            node["mesh"]=1 if any(p["material"]==2 for p in doc["meshes"][node["mesh"]]["primitives"]) else 0
            node["skin"]=0
        new_nodes.append(node)
    assert sum("mesh" in n for n in new_nodes)==2
    out={"asset":doc["asset"],"scene":0,"scenes":[{"name":"Scene","nodes":[remap[i] for i in doc["scenes"][doc["scene"]]["nodes"]]}],
         "nodes":new_nodes,"meshes":[{"name":"opaque","primitives":opaque_primitives},{"name":"hair","primitives":[hair_primitive]}],
         "skins":[{"name":"Bip01","joints":[remap[i] for i in kept],"inverseBindMatrices":ibm}],
         "materials":materials,"images":images,"textures":textures,"samplers":doc["samplers"],
         "accessors":accessors,"bufferViews":views,"buffers":[{"byteLength":len(buffers)}],
         "extensionsUsed":["EXT_texture_webp"],"extensionsRequired":["EXT_texture_webp"]}
    js=json.dumps(out,separators=(",",":")).encode()
    js+=b" "*(-len(js)%4)
    buffers.extend(b"\0"*(-len(buffers)%4))
    packaged=struct.pack("<4sII",b"glTF",2,12+8+len(js)+8+len(buffers))+struct.pack("<II",len(js),0x4e4f534a)+js+struct.pack("<II",len(buffers),0x004e4942)+buffers
    output.write_bytes(packaged)
    report={"mobile":mobile,"inputSHA256":hashlib.sha256(blob).hexdigest(),"outputSHA256":hashlib.sha256(packaged).hexdigest(),
            "bytes":len(packaged),"triangles":int((len(indices)+len(oi))//3),"vertices":len(opaque["POSITION"])+len(opacity["POSITION"]),
            "drawPrimitives":2 if mobile else 3,"skinJoints":len(kept),"originalSkinJoints":len(skin["joints"]),
            "textureCount":len(images),"opaqueAtlasDimensions":[2*(size+2*gutter),size+2*gutter] if mobile else None,
            "wrapGutterPixels":gutter if mobile else None,"mobileAreaWeightedRoughness":float(avg_rough),
            "retainedJoints":[nodes[j]["name"] for j in kept],"jointMap":mapping}
    report_path.write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))

if __name__=="__main__":
    pack(Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]),sys.argv[4]=="mobile")
