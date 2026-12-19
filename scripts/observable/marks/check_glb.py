"""Offline sanity check: each mark has its own geometry with nonzero relief and no textures."""
import json
from pathlib import Path
import struct
import sys


def inspect(path):
    raw=path.read_bytes()
    magic,version,length,count,kind=struct.unpack_from('<4sIIII',raw)
    assert (magic,version,length,kind)==(b'glTF',2,len(raw),0x4e4f534a)
    glb=json.loads(raw[20:20+count])
    assert not glb.get('images') and not glb.get('textures')
    assert all('uri' not in b for b in glb['buffers'])
    names=[node.get('name','') for node in glb['nodes']]
    assert any('Porcelain mounting face' in n for n in names)
    assert any('Gunmetal backing' in n for n in names)
    marks=[node for node in glb['nodes'] if 'original contour' in node.get('name','')]
    assert marks
    spans=[]
    for node in marks:
        assert 'mesh' in node
        for primitive in glb['meshes'][node['mesh']]['primitives']:
            accessor=glb['accessors'][primitive['attributes']['POSITION']]
            spans.append((accessor['max'][1]-accessor['min'][1])*node.get('scale',[1,1,1])[1])
    assert min(spans)>0
    print(f'{path.name}: {len(raw):,} B; {len(marks)} extruded contours; {len(glb["materials"])} materials')


if __name__=='__main__':
    for name in ('bbva','johnson','hipotecario'):
        inspect(Path(sys.argv[1])/f'{name}.glb')
