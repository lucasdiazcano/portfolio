"""Decode eleven native frame indices from each existing public MP4.
No temporal interpolation; spatial Lanczos scaling to 384x240.
"""
import hashlib,json,subprocess
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];A=ROOT/'public/observable/capillary-wave';STEPS=[0,12,24,36,48,60,72,84,96,108,119];W,H=384,240
def sha(d):return hashlib.sha256(d).hexdigest()
def ff(*args):return subprocess.check_output(['ffmpeg','-v','error','-threads','1',*args])
def decode(path,select=None):
 filters=('select='+select+',' if select else '')+f'scale={W}:{H}:flags=lanczos,format=rgb24'
 return ff('-i',str(path),'-vf',filters,'-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-')
manifest={'frameIndices':STEPS,'physicalSecondsPerFrame':.5/119,'mediaFps':24,'tileWidth':W,'tileHeight':H,'columns':4,'rows':3,'sources':{}}
for name in ['capillary','crossover','gravity']:
 p=A/(name+'.mp4');probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=r_frame_rate,time_base,width,height:frame=best_effort_timestamp','-of','json',str(p)]))
 st=probe['streams'][0];pts=[int(f['best_effort_timestamp']) for f in probe['frames']]
 assert st['r_frame_rate']=='24/1' and st['time_base']=='1/12288' and pts==[i*512 for i in range(120)] and (st['width'],st['height'])==(768,480)
 raw=decode(p);size=W*H*3;assert len(raw)==120*size
 sparse=decode(p,'+'.join(f'eq(n\\,{i})' for i in STEPS));assert len(sparse)==len(STEPS)*size
 atlas=Image.new('RGB',(W*4,H*3));hashes=[]
 for j,i in enumerate(STEPS):
  tile=raw[i*size:(i+1)*size];assert tile==sparse[j*size:(j+1)*size];hashes.append(sha(tile));atlas.paste(Image.frombytes('RGB',(W,H),tile),((j%4)*W,(j//4)*H))
 out=A/(name+'-compare.webp');atlas.save(out,lossless=True,method=5)
 check=Image.open(out).convert('RGB')
 for j,d in enumerate(hashes):
  x=(j%4)*W;y=(j//4)*H;assert sha(check.crop((x,y,x+W,y+H)).tobytes())==d
 manifest['sources'][name]={'sourceSHA256':sha(p.read_bytes()),'atlasSHA256':sha(out.read_bytes()),'tileRGBSHA256':hashes,'bytes':out.stat().st_size}
(A/'comparison-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({k:v['bytes'] for k,v in manifest['sources'].items()},indent=2))
