"""Generate GLBs and matching review renders from trusted flat brand artwork.

blender -b -t 2 --python-exit-code 1 --python build_marks.py -- INPUT_DIR OUTPUT_DIR
Expected: bbva.svg, jnj.svg and bh.svg. No network or third-party Blender addons.
"""
import math
from pathlib import Path
import re
import sys
import tempfile
import xml.etree.ElementTree as ET

import bpy
from mathutils import Matrix, Vector


# Preserve the official artwork color; the porcelain backing is distinct framing.
SPEC = {'bbva': ('bbva', 1.65), 'jnj': ('johnson', 1.16), 'bh': ('hipotecario', 1.72)}
PATH_DATA = re.compile(r'[MmZzLlHhVvCcSsQqTtAa0-9Ee.,+\-\s]+')
HEX = re.compile(r'#[a-fA-F0-9]{3}(?:[a-fA-F0-9]{3})?')


def plain_svg(path, output):
    # Blender receives only numeric path geometry and explicit solid fills.
    raw = path.read_bytes()
    if len(raw)>160_000 or b'<!' in raw:
        raise ValueError('Unsupported SVG input')
    root = ET.fromstring(raw)
    vb = root.get('viewBox', '')
    if len(vb.split())!=4 or not all(math.isfinite(float(n)) for n in vb.split()):
        raise ValueError('Expected viewBox')
    palette = {'cls-1':'#6d6e70','cls-2':'#f1801f','cls-3':'#ffffff'}
    result = ET.Element('svg', {'xmlns':'http://www.w3.org/2000/svg','viewBox':vb})
    for node in root:
        tag = node.tag.split('}')[-1]
        if tag in ('defs','title'):
            continue
        fill = node.get('fill') or palette.get(node.get('class'))
        path_data = node.get('d', '')
        if tag!='path' or node.get('transform') or not fill or not HEX.fullmatch(fill) or not PATH_DATA.fullmatch(path_data):
            raise ValueError(f'Unsupported SVG shape or fill: {tag}')
        ET.SubElement(result,'path',{'fill':fill,'d':path_data})
    if not len(result):
        raise ValueError('No paths')
    ET.ElementTree(result).write(output,encoding='utf-8')


def surface(name, color, metal, rough):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    shader=mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    return mat


def block(name, dimensions, y, radius, material):
    bpy.ops.mesh.primitive_cube_add(size=2,location=(0,y,0))
    mesh=bpy.context.object
    mesh.name=name
    mesh.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel=mesh.modifiers.new('Machined rim','BEVEL')
    bevel.width=radius
    bevel.segments=4
    mesh.modifiers.new('Weighted edge normals','WEIGHTED_NORMAL')
    mesh.data.materials.append(material)


def mesh_mark(source, stem, height):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory() as temp:
        plain=Path(temp)/'local.svg'
        plain_svg(source,plain)
        bpy.ops.import_curve.svg(filepath=str(plain))
    objects=list(bpy.context.scene.objects)
    if not objects or any(o.type!='CURVE' for o in objects):
        raise ValueError('No imported logo curves')
    points=[o.matrix_world@Vector(p) for o in objects for p in o.bound_box]
    lo=Vector(tuple(min(p[k] for p in points) for k in range(3)))
    hi=Vector(tuple(max(p[k] for p in points) for k in range(3)))
    scale=min(3.82/(hi-lo).x, (height-.27)/(hi-lo).y)
    transform=(Matrix.Translation((0,-.153,0))@Matrix.Rotation(math.pi/2,4,'X')
        @Matrix.Scale(scale,4)@Matrix.Translation(-(lo+hi)*.5))
    for o in objects:
        o.matrix_world=transform@o.matrix_world
        o.name=f'{stem} original contour'
        o.data.resolution_u=8
        o.data.extrude=.049/scale
        o.data.bevel_depth=.0024/scale
        o.data.bevel_resolution=0
        o.data.fill_mode='BOTH'
        for mat in o.data.materials:
            if mat.use_nodes:
                mat.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.36
    block('Porcelain mounting face',(4.22,.185,height),-.034,.075,surface('Warm porcelain',(.86,.875,.89),.03,.38))
    block('Gunmetal backing',(4.27,.115,height+.04),.104,.044,surface('Blue anodised alloy',(.048,.091,.147),.62,.31))
    bpy.ops.object.select_all(action='SELECT')


def rig(name, output):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=48
    scene.cycles.use_denoising=False
    scene.render.resolution_x,scene.render.resolution_y=760,590
    scene.render.resolution_percentage=100
    scene.render.film_transparent=True
    scene.render.image_settings.color_mode='RGBA'
    scene.render.filepath=str(output/f'{name}.png')
    scene.world=bpy.data.worlds.new("Soft environment")
    scene.world.color=(.26,.26,.26)
    scene.view_settings.view_transform='AgX'
    bpy.ops.object.camera_add(location=(2.5,-9,2.6))
    scene.camera=bpy.context.object
    scene.camera.rotation_euler=(-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.camera.data.type='ORTHO'
    scene.camera.data.ortho_scale=5.45
    for power, location, size, color in [
        (470,(1,-4,5),4,(1,.95,.89)), (330,(-4,-2,2),3,(.65,.8,1)), (530,(2,3,4),3,(.59,.79,1)),
    ]:
        bpy.ops.object.light_add(type='AREA',location=location)
        light=bpy.context.object
        light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
        light.data.energy=power
        light.data.shape='DISK'
        light.data.size=size
        light.data.color=color
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    source, output=(Path(x).resolve() for x in sys.argv[sys.argv.index('--')+1:])
    output.mkdir(parents=True,exist_ok=True)
    for incoming,(name,height) in SPEC.items():
        mesh_mark(source/f'{incoming}.svg',name,height)
        bpy.ops.export_scene.gltf(filepath=str(output/f'{name}.glb'),export_format='GLB',
                                  use_selection=True,export_apply=True,export_cameras=False,export_lights=False)
        rig(name,output)
