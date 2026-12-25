import bpy,json,time
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'relief-hybrid.blend'))
s=bpy.context.scene
s.cycles.use_denoising=False;s.render.threads_mode='FIXED';s.render.threads=4
ground=bpy.data.objects['Plane'];ground.visible_camera=False
# Camera-only uniform backdrop: diffuse world illumination, specimen and physical shadows retained.
settings=json.loads((P/'hybrid-metrics.json').read_text())
base=bpy.data.objects['Flat plane; bump only'];geo=bpy.data.objects['Explicit height geometry']
bs=bpy.data.objects[base.name+' connected profile'];gs=bpy.data.objects[geo.name+' connected profile']
hyb=bpy.data.materials['True mesh plus residual height bump'];plain=hyb.copy();plain.name='Same height: geometry only'
bsdf=plain.node_tree.nodes.get('Principled BSDF')
for link in list(bsdf.inputs['Normal'].links):plain.node_tree.links.remove(link)
for name,isdisp in [('bump',False),('geometry',True),('hybrid',True)]:
 base.hide_render=bs.hide_render=isdisp;geo.hide_render=gs.hide_render=not isdisp
 geo.data.materials[0]=bpy.data.materials['True mesh plus residual height bump' if name=='hybrid' else 'Same height: geometry only']
 s.render.filepath=str(P/f'seamless-grazing-{name}.png')
 st=time.monotonic();bpy.ops.render.render(write_still=True)
 settings['shots']['grazing']['seamless_'+name+'_seconds']=time.monotonic()-st
 (P/'seamless-metrics.json').write_text(json.dumps(settings,indent=2))
 print('RENDER seamless',name,settings['shots']['grazing']['seamless_'+name+'_seconds'],flush=True)
s.render.filepath='//preview.png';bpy.ops.wm.save_as_mainfile(filepath=str(P/'relief-seamless.blend'))
