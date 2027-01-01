"""Tiny source-only fixtures. Never generate the full atlas from these tests."""
import unittest
import numpy as np
from generate import sweep,sweep_sheared,reference_tau,smoothstep,smin,DIMS,BETA,sun_dirs,BASE,SHIFTS
from pathlib import Path
class VolumeTests(unittest.TestCase):
 def test_density_functions(self):
  self.assertTrue(np.all(smoothstep(0,1,np.array([-1,0,.5,1,2]))==[0,0,.5,1,1]))
  a=np.array([-2.,0,4]);b=np.array([4.,0,-2.]);v=smin(a,b,1.)
  self.assertTrue(np.all(v<=np.minimum(a,b)))
  self.assertAlmostEqual(v[1],-1/6)
 def test_axis_sweep(self):
  rho=np.zeros((12,9,8),np.float32);rho[2:10,2:7,2:6]=.003
  spacing=np.array([10.,12.,14.])
  for sun in [np.array([1.,0,0]),np.array([-1.,0,0]),np.array([0.,1,0]),np.array([0.,0,-1.])]:
   tau=sweep(rho,sun,spacing)
   for idx in [(i,4,4) for i in range(12)]:
    exact=reference_tau(rho,np.array(idx,dtype=float),sun,spacing)
    self.assertLess(abs(tau[idx]-exact),1e-4)
    axis=int(np.argmax(abs(sun)));i=idx[axis];line=np.moveaxis(rho,axis,0)[(slice(None),)+tuple(idx[j] for j in range(3) if j!=axis)]
    segment=line[i:] if sun[axis]>0 else line[:i+1][::-1]
    independent=float(np.trapezoid(segment,dx=spacing[axis])) if len(segment)>1 else 0.
    self.assertLess(abs(tau[idx]-independent),2e-7)
 def test_bounded_oblique_sweep(self):
  p=np.indices((20,16,13),dtype=float);q=((p[0]-9.5)/6)**2+((p[1]-7.5)/5)**2+((p[2]-6)/4)**2
  rho=np.maximum(0,1-q)**2*BETA
  dirs=sun_dirs(Path(__file__).resolve().parents[2])
  spacing=np.array([16.,18.,20.])
  for d in dirs:
   tau=sweep(rho,d,spacing)
   self.assertTrue(np.isfinite(tau).all() and (tau>=0).all())
   for point in [[9,7,6],[7,6,6],[10,9,7]]:
    ref=reference_tau(rho,np.array(point,dtype=float),d,spacing)
    self.assertLess(abs(np.exp(-tau[tuple(point)])-np.exp(-ref)),.06)
 def test_near_cloud_primary_shape_fits_camera(self):
  # Deterministic primary ellipsoid surface samples, not final density/render.
  rng=np.random.default_rng(17);d=rng.normal(size=(4000,3));d/=np.linalg.norm(d,axis=-1)[:,None]
  pitch=.07
  for i,ps in enumerate(BASE):
   p=np.concatenate([(np.array(c)+SHIFTS[i])+d*np.array(r) for c,r in ps])
   y=p[:,1]*np.cos(pitch)-p[:,2]*np.sin(pitch);depth=-p[:,1]*np.sin(pitch)-p[:,2]*np.cos(pitch)
   v=y/depth/np.tan(np.pi/8)
   self.assertGreater(v.min(),.2);self.assertLess(v.max(),.95)
 def test_sheared_reduces_repeated_interpolation_diffusion(self):
  from scipy.ndimage import map_coordinates
  p=np.indices((48,32,32),dtype=float)
  q=((p[0]-23.5)/17)**2+((p[1]-15.5)/11)**2+((p[2]-15.5)/11)**2
  rho=(np.maximum(0,1-q)**.4*(.65+.35*np.sin(p[0]*.9)*np.cos(p[1]*.7)*np.sin(p[2]*.8))*BETA).astype(np.float32)
  spacing=np.array([16.,18.,20.]);rng=np.random.default_rng(17)
  core=np.argwhere(rho>.0008);pts=core[rng.choice(len(core),100,replace=False)].astype(float);pts+=rng.uniform(-.4,.4,pts.shape)
  for sun in sun_dirs(Path(__file__).resolve().parents[2]):
   ref=np.exp(-np.array([reference_tau(rho,p,sun,spacing) for p in pts]))
   errors=[]
   for method in [sweep,sweep_sheared]:
    tau=method(rho,sun,spacing)
    pred=map_coordinates(np.exp(-tau),pts.T,order=1,mode='constant',cval=1,prefilter=False)
    errors.append(np.abs(pred-ref))
   self.assertLess(np.quantile(errors[1],.95),.8*np.quantile(errors[0],.95))
  axis=np.array([1.,0.,0.]);self.assertTrue(np.allclose(sweep(rho,axis,spacing),sweep_sheared(rho,axis,spacing),atol=1e-6))
 def test_fixed_volume_budget(self):
  self.assertEqual(np.prod(DIMS[:2])*(DIMS[2]+2)*2*4,3244032)
if __name__=='__main__':unittest.main()
