import unittest,math
import numpy as np
from atmosphere import *
class Tests(unittest.TestCase):
 def test_phases_normalize(self):
    x,w=np.polynomial.legendre.leggauss(96)
    self.assertAlmostEqual(2*PI*np.dot(w,rayleigh_phase(x)),1.,places=12)
    self.assertAlmostEqual(2*PI*np.dot(w,mie_phase(x)),1.,places=11)
 def test_mor_and_coefficients(self):
    self.assertAlmostEqual(transmittance(VISUAL_RANGE*density(EYE_ALT,H_R),VISUAL_RANGE*density(EYE_ALT,H_M))[1],.02,places=13)
    self.assertTrue(np.all(BETA_R>0));self.assertGreater(BETA_M_EXT,BETA_M_SCAT)
 def test_spherical_t_geometry(self):
    for mu in [-1.,-.05,-.01,0,.25,1.]:
     d=path_length(EYE_ALT,mu);self.assertGreater(d,0)
     expected=0 if intersects_ground(EYE_ALT,mu) else TOP
     self.assertAlmostEqual(float(altitude_along(EYE_ALT,mu,d)),expected,places=6)
    self.assertTrue(np.all(sun_transmittance(EYE_ALT,-.1)==0))
 def test_transmittance_monotone_and_columns(self):
    for mu in (0.,.5,1.):
     prev=np.ones(3)
     for d in (0.,100.,1000.,10000.,min(50000.,top_distance(EYE_ALT,mu))):
      T=transmittance(*integrate_columns(EYE_ALT,mu,d,256));self.assertTrue(np.all(T<=prev+1e-12));self.assertTrue(np.all(T>=0));prev=T
    self.assertAlmostEqual(mean_column(1000,1000,100,H_R),100*math.exp(-1000/H_R),places=12)
    self.assertAlmostEqual(mean_column(1000,1500,700,H_M),mean_column(1500,1000,700,H_M),places=11)
 def test_mu_round_trip(self):
    for mu in np.linspace(-1,1,101):self.assertAlmostEqual(mu_from_uv(uv_from_mu(float(mu))),mu,places=14)
 def test_near_exact_and_metric(self):
    T,L=surface_aerial(EYE_ALT,EYE_ALT,0,1,np.ones(3));np.testing.assert_array_equal(T,np.ones(3));np.testing.assert_array_equal(L,np.zeros(3))
    self.assertEqual(effective_path([1,2,2],-10),(3.,2.,1.))
    d,h,s=effective_path([1,2,2],-90);self.assertAlmostEqual(d,3/.034);self.assertAlmostEqual(h,2/.034);self.assertAlmostEqual(s,1/.034)
 def test_reference_radiance_converges_and_nonnegative(self):
    for vm,sm,phi in ((.5,.64,1.),(.02,.64,2.),(.2,.12,.6),(-.005,.12,1.8)):
     a,T=exact_sky(EYE_ALT,vm,sm,phi,64,96);b,U=exact_sky(EYE_ALT,vm,sm,phi,128,192)
     self.assertTrue(np.all(a>=0));self.assertTrue(np.all(T<=1));self.assertTrue(np.all(T>=0))
     # Low elevation quadrature is stiffer, especially aerosol exponential.
     self.assertLess(np.max(abs(a-b)),.004)
     self.assertLess(np.max(abs(T-U)),.005)
 def test_finite_segment(self):
    sun=sun_transmittance(EYE_ALT,.64,192)
    prev=np.ones(3)
    for d in (0,100,500,1000,4000):
     T,L=surface_aerial(EYE_ALT,EYE_ALT+100*d/4000,d,.1,sun);self.assertTrue(np.all(T<=prev+1e-12));self.assertTrue(np.all(L>=0));prev=T
 def test_trans_parameter_and_small_lut(self):
    for h in (0.,1360.,20000.,79990.):
     for mu in (.0,.2,.9,1.):
      u,v=trans_uv(h,mu);hh,mm,d=inverse_trans_uv(u,v)
      self.assertAlmostEqual(hh,h,places=6);self.assertAlmostEqual(mm,mu,places=7)
    small=build_trans_lut(24,16,48)
    self.assertEqual(small.shape,(16,24,3));self.assertTrue(np.all(np.isfinite(small)))
    self.assertTrue(np.all(small>=0));self.assertTrue(np.all(small<=1))
    self.assertTrue(np.all(query_trans_lut(small,1000.,-.2)==0))
    T=query_trans_lut(small,EYE_ALT,.64);ref=sun_transmittance(EYE_ALT,.64,128)
    self.assertLess(np.max(abs(T-ref)),.02)
    sky=build_sky_lut(small,.64,12,10,24)
    self.assertTrue(np.all(sky>=0));self.assertTrue(np.all(np.isfinite(sky)))
 def test_finite_midpoint_vs_exact_heldout(self):
    worst_T=worst_L=0.
    for distance,vm in ((1000.,-.1),(3000.,.05),(5000.,.08)):
     for sm in (.116,.177,.639):
      for phi in (.15,1.57,3.):
       v=view_from_mu_phi(vm,phi);sun=sun_from_mu(sm);mid=np.array([0.,R+EYE_ALT,0.])+v*(distance*.5);radius=np.linalg.norm(mid)
       exactT,exactL=exact_segment(EYE_ALT,vm,sm,phi,distance,96,96)
       T,L=surface_aerial(EYE_ALT,EYE_ALT+distance*vm,distance,float(np.dot(v,sun)),sun_transmittance(radius-R,float(np.dot(mid,sun)/radius),96))
       worst_T=max(worst_T,float(np.max(abs(T-exactT))));worst_L=max(worst_L,float(np.max(abs(L-exactL))))
    print('finite approximation heldout absolute max T,L',worst_T,worst_L)
    self.assertLess(worst_T,.002)
    self.assertLess(worst_L,.004)
 def test_artist_near_off_axis_and_horizon_weights(self):
    # A near lateral fictional point can be >64m away radially; axial
    # coordinate alone controls the staged physical transition.
    self.assertEqual(foreground_weight(-12),0.)
    self.assertEqual(foreground_weight(-14),0.)
    self.assertEqual(foreground_weight(-64),1.)
    values=[foreground_weight(-d) for d in range(0,81)]
    self.assertTrue(all(a<=b for a,b in zip(values,values[1:])))
    self.assertEqual(upper_sky_weight(-.1),0.)
    self.assertEqual(upper_sky_weight(0.),0.)
    self.assertAlmostEqual(upper_sky_weight(.03),.5)
    self.assertEqual(upper_sky_weight(.06),1.)
 def test_display_shoulder_identity_hue_monotonic_continuity_bound(self):
    np.testing.assert_array_equal(display_shoulder([.1,.3,.62]),[.1,.3,.62])
    np.testing.assert_array_equal(display_shoulder([0,0,0]),[0,0,0])
    direction=np.array([1.,.53,.21])
    p=np.concatenate([np.linspace(0,.62,100),np.geomspace(.620001,1e6,300)])
    vals=[display_shoulder(direction*m) for m in p];maxes=np.array([a.max() for a in vals])
    self.assertTrue(np.all(np.diff(maxes)>=0));self.assertTrue(np.all(maxes<=.94))
    for m,rgb in zip(p[1:],vals[1:]):
     np.testing.assert_allclose(rgb/rgb[0],direction,atol=1e-14)
    e=1e-7;self.assertAlmostEqual((display_shoulder(direction*(.62+e))[0]-.62)/e,1.,places=5)
    self.assertAlmostEqual((.62-display_shoulder(direction*(.62-e))[0])/e,1.,places=5)
    self.assertGreater(vals[-1][0],.939999)
if __name__=='__main__':unittest.main()
