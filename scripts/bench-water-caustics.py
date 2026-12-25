"""Separate-process stage benchmark: identical Sobol sequence and model, no GPU claim."""
import sys, subprocess, json, pathlib, resource, importlib.util, numpy as np
p=pathlib.Path(__file__).resolve()
spec=importlib.util.spec_from_file_location('caustic',p.with_name('generate-water-caustics.py'));mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
if len(sys.argv)>1:
 chunk=int(sys.argv[1]);a,m=mod.run(21,47,chunk=chunk)
 np.save(sys.argv[2],a)
 print(json.dumps({'seconds':m['seconds'],'peak_rss_kib':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'ledger':m['max_ledger_abs']}))
else:
 import tempfile,os
 with tempfile.TemporaryDirectory() as t:
  times={'full':[],'stream':[]};err=[]
  for i in range(3):
   for label,chunk in ([('full',21),('stream',17)] if i%2==0 else [('stream',17),('full',21)]):
    dest=f'{t}/{label}.npy'
    out=subprocess.check_output([sys.executable,str(p),str(chunk),dest],env={**os.environ,'OMP_NUM_THREADS':'1','OPENBLAS_NUM_THREADS':'1'})
    times[label].append(json.loads(out))
   err.append(float(np.max(abs(np.load(f'{t}/full.npy')-np.load(f'{t}/stream.npy')))))
  assert max(err)<1e-10
  result={'stage':'trace and deposit 2^21 source rays across 3 depths, 256²','runs':times,'max_abs_difference':max(err),'median_speedup':float(np.median([r['seconds']for r in times['full']])/np.median([r['seconds']for r in times['stream']])),'median_rss_ratio':float(np.median([r['peak_rss_kib']for r in times['full']])/np.median([r['peak_rss_kib']for r in times['stream']]))}
  print(json.dumps(result,indent=2))
