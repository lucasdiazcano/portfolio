"""Render a bounded atlas and measure every consecutive interval from the verified public film."""
from pathlib import Path
import hashlib,json,re,subprocess
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'public/demos/documentary-engine-en.mp4'
OUT=ROOT/'public/observable/continuity-trace';OUT.mkdir(exist_ok=True)
META=ROOT/'src/app/[locale]/components/demos/continuityTraceEvidence.json'
old=json.loads((ROOT/'src/app/[locale]/components/demos/continuityEvidence.json').read_text())
sha=hashlib.sha256(SRC.read_bytes()).hexdigest();assert sha==old['filmSha256']
W,H=640,360;PW,PH=480,270;N=25;P=12;TB=12288;STEP=512
clips=[]
for pair in old['pairs']:
 start=pair['frame']-P
 p=subprocess.run(['ffmpeg','-hide_banner','-loglevel','info','-threads','1','-copyts','-ss',str(start/24),'-i',str(SRC),'-map','0:v:0','-an','-frames:v',str(N),'-vf',f'showinfo,scale={W}:{H}:flags=area,format=rgb24','-fps_mode','passthrough','-f','rawvideo','-'],capture_output=True,check=True)
 log=p.stderr.decode();assert 'config in time_base: 1/12288, frame_rate: 24/1' in log
 pts=[int(x) for x in re.findall(r'\bn:\s*\d+\s+pts:\s*(\d+)\s+pts_time:',log)][:N]
 assert pts==[i*STEP for i in range(start,start+N)],(pair['id'],pts)
 assert len(p.stdout)==N*W*H*3
 frames=np.frombuffer(p.stdout,np.uint8).reshape(N,H,W,3)
 y=frames.astype(np.float64)@np.array([.2126,.7152,.0722]);delta=abs(np.diff(y,axis=0))
 mean=delta.mean(axis=(1,2));changed=(delta>16).mean(axis=(1,2))*100
 assert abs(mean[P]-pair['mean'])<.00051 and abs(changed[P]-pair['changed'])<.00051
 atlas=Image.new('RGB',(PW*5,PH*5))
 for i,frame in enumerate(frames):
  atlas.paste(Image.fromarray(frame).resize((PW,PH),Image.Resampling.LANCZOS),((i%5)*PW,(i//5)*PH))
 path=OUT/(pair['id']+'.webp');atlas.save(path,quality=84,method=6)
 clips.append({'id':pair['id'],'startFrame':start,'endFrame':start+N-1,'pts':pts,'mean':mean.tolist(),'changed':changed.tolist(),'atlas':f'/observable/continuity-trace/{pair["id"]}.webp','atlasSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size})
 print(pair['id'],start,start+N-1,'max',mean.max(),'mid',mean[P],'bytes',path.stat().st_size)
META.write_text(json.dumps({'sourceSha256':sha,'fps':24,'timeBase':[1,TB],'frameStepPts':STEP,'measurementWidth':W,'measurementHeight':H,'previewWidth':PW,'previewHeight':PH,'columns':5,'rows':5,'count':N,'pairOffset':P,'clips':clips},indent=2)+'\n')
