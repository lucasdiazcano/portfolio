"""Optional silent H/V physics A/B from actual cached native-field frames."""
from pathlib import Path
import argparse,json,subprocess,hashlib
from PIL import Image,ImageDraw,ImageFont
import numpy as np

def main():
    parser=argparse.ArgumentParser();parser.add_argument('source',type=Path);parser.add_argument('out',type=Path);args=parser.parse_args()
    root,out=args.source,args.out;out.mkdir(exist_ok=True,parents=True)
    m=json.loads((root/'frames.json').read_text());n=m['width'];assert n==480 and m['height']==n and len(m['frames'])==192
    font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    title=ImageFont.truetype(font,26);detail=ImageFont.truetype(font,19)
    first=Image.frombytes('RGB',(n,n),(root/'field-000.rgb').read_bytes())
    for label,size,positions in [('H',(1280,720),[(60,98),(660,98)]),('V',(720,1280),[(90,70),(90,670)])]:
        w,h=size;side=540 if label=='V' else 560
        movie=out/f'Film-Leveling-{label}.mp4'
        cmd=['ffmpeg','-nostdin','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r','24','-i','pipe:0','-an','-c:v','libx264','-threads','2','-preset','medium','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',str(movie)]
        p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
        for f in m['frames']:
            current=Image.frombytes('RGB',(n,n),(root/f"field-{f['i']:03d}.rgb").read_bytes())
            im=Image.new('RGB',size,'#0a1623');draw=ImageDraw.Draw(im)
            for (x,y),field,title_text in zip(positions,[first,current],['INITIAL FILM','LEVELING FILM']):
                im.paste(field.resize((side,side),Image.Resampling.BILINEAR),(x,y));draw.text((x,y-37),title_text,font=title,fill='#e1edf6')
            x,y=positions[1];draw.text((x,y+side+7),f"t = {f['physicalSeconds']:.3f} s   RMS {f['rmsNm']:.2f} nm",font=detail,fill='#e8c48b')
            p.stdin.write(im.tobytes())
        p.stdin.close();assert p.wait()==0
        # Decode all frames; count unique evolving crop and compare initial crop motion.
        p=subprocess.Popen(['ffmpeg','-v','error','-i',str(movie),'-pix_fmt','rgb24','-f','rawvideo','pipe:1'],stdout=subprocess.PIPE)
        prev=None;motion=[];static=[];unique=set()
        for _ in range(192):
            b=p.stdout.read(w*h*3);assert len(b)==w*h*3
            v=np.frombuffer(b,dtype=np.uint8).reshape(h,w,3);x,y=positions[1];moving=v[y:y+side,x:x+side];unique.add(hashlib.sha256(moving.tobytes()).hexdigest())
            if prev is not None:
                delta=np.abs(v.astype(np.int16)-prev);x,y=positions[0];static.append(delta[y:y+side,x:x+side].mean());x,y=positions[1];motion.append(delta[y:y+side,x:x+side].mean())
            prev=v.astype(np.int16)
        assert not p.stdout.read(1) and p.wait()==0 and len(unique)>100
        print(label,len(unique),float(np.mean(motion)),float(np.mean(static)),movie.stat().st_size)
if __name__=='__main__':main()
