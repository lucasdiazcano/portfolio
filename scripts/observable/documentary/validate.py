import json,struct
from pathlib import Path
p=Path(__file__).with_name("documentary-engine.glb")
data=p.read_bytes()
assert data[:4]==b'glTF' and struct.unpack_from('<I',data,8)[0]==len(data)
n,typ=struct.unpack_from('<II',data,12); assert typ==0x4e4f534a
g=json.loads(data[20:20+n])
a=g['accessors']; traces=0; draws=0
for m in g['meshes']:
 for prim in m['primitives']:
  assert prim.get('mode',4)==4
  k=a[prim['indices']]['count']; assert k%3==0;traces+=k//3;draws+=1
named=[node['name'] for node in g['nodes'] if 'name'in node and ' · ' not in node['name']]
assert traces<60_000 and len(g['scenes'])==1
print(dict(bytes=len(data),triangles=traces,draws=draws,stages=named,external_buffers=sum('uri'in b for b in g['buffers'])))
