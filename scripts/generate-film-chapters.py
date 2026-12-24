"""Extract ten representative stills from the existing public film, not new media."""
from pathlib import Path
import hashlib,json,subprocess
root=Path(__file__).resolve().parents[1];source=root/'public/demos/documentary-engine-en.mp4';out=root/'public/demos/chapters';out.mkdir(exist_ok=True)
times=[8,92,152,236,284,332,392,452,512,584]
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,"sha256").hexdigest()
entries=[]
for i,t in enumerate(times):
 p=out/f'{i+1:02d}.webp'
 subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(source),'-map','0:v:0','-frames:v','1','-vf','scale=320:180:flags=lanczos','-c:v','libwebp','-quality','82',str(p)],check=True)
 entries.append({'id':i+1,'start':i*60,'thumbnailSecond':t,'path':f'/demos/chapters/{p.name}','sha256':sha(p),'bytes':p.stat().st_size})
record=dict(sourceSha256=sha(source),durationSeconds=600,frameRate=24,width=320,height=180,entries=entries)
(root/'src/features/observable/generated/documentaryChapters.json').write_text(json.dumps(record,indent=2)+'\n')
