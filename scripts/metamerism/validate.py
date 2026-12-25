from pathlib import Path
import numpy as np,json,hashlib
p=Path(__file__).resolve().parent;d=json.load(open(p.parent.parent/'src/features/observable/metamerismData.json'))
m=np.loadtxt(p/'data/CIE_xyz_1931_2deg.csv',delimiter=',');l=m[:,0];CMF=m[:,1:];r=np.array(d['reflectances'])
D=np.loadtxt(p/'data/CIE_std_illum_D65.csv',delimiter=',');A=np.loadtxt(p/'data/CIE_std_illum_A_1nm.csv',delimiter=',')
B=np.array([[.8951,.2664,-.1614],[-.7502,1.7135,.0367],[.0389,-.0685,1.0296]])
M=np.array([[3.2404542,-1.5371385,-.4985314],[-.969266,1.8760108,.041556],[.0556434,-.2040259,1.0572252]])
def lab(x,w):
 v=x/w;t=6/29;f=np.where(v>t**3,np.cbrt(v),v/(3*t*t)+4/29);return np.array([116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])])
def test(table,name):
 e=np.interp(l,table[:,0],table[:,1]);I=e[:,None]*CMF;white=np.trapezoid(I,l,axis=0);N=white[1];white/=N
 xyz=np.array([np.trapezoid(I*x[:,None],l,axis=0)/N for x in r]);labv=np.array([lab(x,white) for x in xyz]);E=float(np.linalg.norm(labv[0]-labv[1]))
 dest=np.array(d['whiteD65DisplayXYZ']);adapt=np.array([np.linalg.inv(B)@np.diag((B@dest)/(B@white))@B@v for v in xyz]);RGB=adapt@M.T
 return dict(white=white.tolist(),xyz=xyz.tolist(),deltaE76=E,rgbLinear=RGB.tolist(),rgb_difference_vs_formula_max=float(np.max(abs(RGB-np.array(d['reference'][name]['rgbLinear'])))),deltaE_difference_vs_formula=E-d['reference'][name]['deltaE76'])
q={'D65':test(D,'D65'),'A_table':test(A,'A'),'reflectance_bounds':[float(r.min()),float(r.max())],'max_adjacent_reflectance_diff':float(abs(np.diff(r,axis=1)).max()),'max_d65_xyz_pair_difference':float(abs(np.array(d['reference']['D65']['xyz'])[0]-np.array(d['reference']['D65']['xyz'])[1]).max()),'source_sha256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in (p/'data').glob('*.csv')}}
print(json.dumps(q,indent=2));(p/'validation.json').write_text(json.dumps(q,indent=2))
assert q['D65']['deltaE76']<1e-8 and q['A_table']['deltaE76']>20 and abs(q['A_table']['deltaE_difference_vs_formula'])<.001
