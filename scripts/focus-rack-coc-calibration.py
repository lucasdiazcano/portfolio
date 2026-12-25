"""Independent benign aperture metrology: exact virtual camera, small emissive disks in black field."""
import bpy,math,time,json,os,numpy as np
from pathlib import Path
P=Path(os.environ.get('FOCUS_RACK_OUTPUT','/tmp/focus-rack-render')).resolve();P.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=512;s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=False;s.cycles.seed=2026
s.render.threads_mode='FIXED';s.render.threads=2;s.render.resolution_x=640;s.render.resolution_y=440;s.render.resolution_percentage=100
s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_mode='RGB';s.render.image_settings.color_depth='32'
s.world=bpy.data.worlds.new('Black');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
bpy.ops.object.camera_add(location=(0,0,0),rotation=(0,0,0));cam=bpy.context.object;s.camera=cam
cam.data.lens=72;cam.data.sensor_width=36;cam.data.sensor_fit='HORIZONTAL';cam.data.dof.aperture_fstop=2.8;cam.data.dof.aperture_blades=9
m=bpy.data.materials.new('Emission');m.use_nodes=True;m.node_tree.nodes.clear();n=m.node_tree.nodes.new('ShaderNodeEmission');n.inputs[0].default_value=(1.,1.,1.,1);n.inputs[1].default_value=1
out=m.node_tree.nodes.new('ShaderNodeOutputMaterial');m.node_tree.links.new(n.outputs[0],out.inputs['Surface'])
depth=[.338714,.353821,.395508];centers=[160,320,480];fx=1280.
for z,x in zip(depth,centers):
 bpy.ops.mesh.primitive_circle_add(vertices=32,radius=.00030,fill_type='NGON',location=((x-320)*z/fx,0,-z),rotation=(0,0,0))
 bpy.context.object.data.materials.append(m)
results={}
for k,focus in [('pinhole',None),('near',depth[0]),('far',depth[2]),('heldout',.37)]:
 cam.data.dof.use_dof=focus is not None
 if focus is not None:cam.data.dof.focus_distance=focus
 s.render.filepath=str(P/f'coc-{k}.exr');t=time.monotonic();bpy.ops.render.render(write_still=True);elapsed=time.monotonic()-t
 im=bpy.data.images.load(s.render.filepath,check_existing=False);a=np.array(im.pixels[:],dtype=float).reshape(440,640,4)[...,0];bpy.data.images.remove(im)
 rows=[]
 for z,x in zip(depth,centers):
  cut=a[180:260,x-40:x+41];yy,xx=np.indices(cut.shape);total=cut.sum();cx=(cut*xx).sum()/total;cy=(cut*yy).sum()/total
  vx=(cut*(xx-cx)**2).sum()/total;vy=(cut*(yy-cy)**2).sum()/total
  pred=0 if focus is None else fx*(.072/2.8)*abs(1/z-1/focus)
  rows.append({'depth_m':z,'predicted_diameter_px':pred,'var_x':vx,'var_y':vy,'sum':total})
 results[k]={'seconds':elapsed,'focus_m':focus,'rows':rows}
for k in ('near','far','heldout'):
 for i,d in enumerate(results[k]['rows']):
  baseline=results['pinhole']['rows'][i]
  var=.5*(d['var_x']+d['var_y']-baseline['var_x']-baseline['var_y'])
  # Regular polygon circumradius. Exact for uniform area, independent geometric metrology.
  measured=2*math.sqrt(max(0,12*var/(2+math.cos(2*math.pi/9))))
  d['estimated_diameter_px']=measured;d['abs_error_px']=abs(measured-d['predicted_diameter_px'])
(P/'coc-calibration.json').write_text(json.dumps(results,indent=2))
print(results,flush=True)
