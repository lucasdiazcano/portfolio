#!/usr/bin/env python3
"""Independent matrix and texel oracle for decoded-source vs reduced runtime GLB."""
import io
import json
import struct
import sys
from pathlib import Path
import numpy as np
from PIL import Image

TYPES={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}
DTYPES={5121:"u1",5123:"<u2",5126:"<f4"}

def quat_matrix(q):
    x,y,z,w=np.asarray(q,dtype=np.float64)/np.linalg.norm(q)
    return np.array([[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],
                     [2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],
                     [2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]])
def axis_rotation(axis,angle):
    axis=axis/np.linalg.norm(axis)
    return quat_matrix(np.r_[axis*np.sin(angle/2),np.cos(angle/2)])
class Model:
    def __init__(self,path):
        b=Path(path).read_bytes();n=struct.unpack_from("<I",b,12)[0]
        self.doc=json.loads(b[20:20+n]);self.bin=b[28+n:]
        self.nodes=self.doc["nodes"];self.skin=self.doc["skins"][0]
        self.parents={c:i for i,node in enumerate(self.nodes) for c in node.get("children",[])}
        self.inv=self.read(self.skin["inverseBindMatrices"]).reshape(-1,4,4).transpose(0,2,1)
        self.primitives={p["material"]:p for mesh in self.doc["meshes"] for p in mesh["primitives"]}
    def view(self,index):
        v=self.doc["bufferViews"][index];return self.bin[v.get("byteOffset",0):v.get("byteOffset",0)+v["byteLength"]]
    def read(self,index):
        a=self.doc["accessors"][index]
        return np.frombuffer(self.view(a["bufferView"]),dtype=DTYPES[a["componentType"]],
                             offset=a.get("byteOffset",0),count=a["count"]*TYPES[a["type"]]).reshape(-1,TYPES[a["type"]])
    def attrs(self,mat):
        p=self.primitives[mat];return {k:self.read(v) for k,v in p["attributes"].items()}
    def indices(self,mat):
        return self.read(self.primitives[mat]["indices"]).ravel()
    def local(self,node,mods):
        n=self.nodes[node];m=np.eye(4)
        m[:3,:3]=quat_matrix(n.get("rotation",[0,0,0,1]))@mods.get(n.get("name"),np.eye(3))@np.diag(n.get("scale",[1,1,1]))
        m[:3,3]=n.get("translation",[0,0,0])
        return m
    def skin_matrix(self,mods):
        cache={}
        def visit(i):
            if i not in cache:
                m=self.local(i,mods)
                cache[i]=visit(self.parents[i])@m if i in self.parents else m
            return cache[i]
        return np.asarray([visit(j)@m for j,m in zip(self.skin["joints"],self.inv)])
    def image_bytes(self,i):
        return self.view(self.doc["images"][i]["bufferView"])
    def image(self,i):
        return np.asarray(Image.open(io.BytesIO(self.image_bytes(i))).convert("RGB"))
def skin(a,m):
    j=a["JOINTS_0"];w=a["WEIGHTS_0"].astype(np.float64)/255
    p=np.c_[a["POSITION"],np.ones(len(j))]
    blends=np.einsum("nq,nqij->nij",w,m[j])
    posed=np.einsum("nij,nj->ni",blends,p)[:,:3]
    norm=np.einsum("nij,nj->ni",blends[:,:3,:3],a["NORMAL"])
    norm/=np.linalg.norm(norm,axis=1,keepdims=True)
    return posed,norm

def verify(original,packed,mobile):
    a,b=Model(original),Model(packed)
    assert len(a.skin["joints"])==80 and len(b.skin["joints"])==22
    assert all(np.allclose(np.linalg.norm(np.array(node.get("rotation",[0,0,0,1])),axis=0),1,atol=1e-5) for node in b.nodes)
    pairs=[]
    if mobile:
        body=a.attrs(0);head=a.attrs(1);opaque=b.attrs(0)
        n=len(body["POSITION"])
        pairs=[(body,{k:v[:n] for k,v in opaque.items()}),(head,{k:v[n:] for k,v in opaque.items()}),(a.attrs(2),b.attrs(1))]
        assert np.array_equal(b.indices(0),np.r_[a.indices(0),a.indices(1)+n])
        assert np.array_equal(b.indices(1),a.indices(2))
        # Independently reconstruct padded source RGB arrays and atlas UV layout.
        image=b.image(0);size=a.image(1).shape[0];pad=8;pitch=size+2*pad
        exact=np.concatenate([np.pad(a.image(i),((pad,pad),(pad,pad),(0,0)),mode="wrap") for i in [1,4]],axis=1)
        assert np.array_equal(image,exact)
        for tile,(source,target) in enumerate(pairs[:2]):
            uv=(source["TEXCOORD_0"].astype(np.float64)/65535*size+[pad+tile*pitch,pad])/[2*pitch,pitch]
            assert np.max(np.abs(uv-target["TEXCOORD_0"]))<3e-8
        assert b.image_bytes(1)==a.image_bytes(6)
    else:
        pairs=[(a.attrs(i),b.attrs(i)) for i in range(3)]
        assert all(a.image_bytes(i)==b.image_bytes(i) for i in range(7))
        assert a.doc["materials"]==b.doc["materials"]
        assert a.doc["textures"]==b.doc["textures"]
        assert all(np.array_equal(a.indices(i),b.indices(i)) for i in range(3))
        for source,target in pairs:
            assert np.max(np.abs(source["TEXCOORD_0"]/65535-target["TEXCOORD_0"]))<3e-8
    for source,target in pairs:
        assert np.array_equal(source["POSITION"],target["POSITION"])
        assert np.array_equal(source["NORMAL"],target["NORMAL"])
        assert np.all(target["WEIGHTS_0"].astype(int).sum(axis=1)==255)
    rng=np.random.default_rng(128320)
    names=[b.nodes[j]["name"] for j in b.skin["joints"]]
    poses=[{}]
    # Random but bounded source-joint rotations exercise all retained ancestors,
    # including heavily articulated fingers/face descendants being collapsed.
    for _ in range(24):
        poses.append({name:axis_rotation(rng.normal(size=3),rng.uniform(-.95,.95)) for name in names})
    max_p=max_n=0
    for pose in poses:
        am,bm=a.skin_matrix(pose),b.skin_matrix(pose)
        for left,right in pairs:
            apos,an=skin(left,am);bpos,bn=skin(right,bm)
            max_p=max(max_p,float(np.max(np.linalg.norm(apos-bpos,axis=1))))
            max_n=max(max_n,float(np.max(np.linalg.norm(an-bn,axis=1))))
    assert max_p<1e-6 and max_n<1e-6
    return {"mobile":mobile,"poses":len(poses),"vertexComparisons":sum(len(x["POSITION"]) for x,_ in pairs)*len(poses),
            "maxPositionErrorMetres":max_p,"maxNormalVectorError":max_n,"exactTopologyAndTextureChecks":True}
if __name__=="__main__":
    result=verify(sys.argv[1],sys.argv[2],sys.argv[3]=="mobile")
    print(json.dumps(result,indent=2))
