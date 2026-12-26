"""Reproduce numerical convergence and finite emitter vs Gaussian comparison."""
import json,argparse,resource
from pathlib import Path
import numpy as np
from scipy.interpolate import RectBivariateSpline
from generate import model,sprites
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);args=p.parse_args()
a=model();b=model(dx=.02,nq=192,nz=32,sup=12);A=sprites(a);B=sprites(b)
pixel=(np.arange(256)+.5-128)/60
G=RectBivariateSpline(a['x'],a['x'],a['baseline'])(pixel,pixel)
summary=dict(max_absolute=float(np.max(abs(A-B))),max_l1_emitted=float(np.max(np.sum(abs(A-B),axis=(1,2))/60**2)),focus_wave_over_gaussian_peak=float(A[0].max()/G.max()),focus_gaussian_l1=float(np.sum(abs(A[0]-G))/60**2),coarse_seconds=a['time_s'],fine_seconds=b['time_s'],peak_rss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
assert summary['max_absolute']<.0004 and summary['max_l1_emitted']<.0005
assert .86<summary['focus_wave_over_gaussian_peak']<.88
args.out.write_text(json.dumps(summary,indent=2)+'\n');print(json.dumps(summary,indent=2))
