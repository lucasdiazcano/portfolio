"""Package losslessly scoped source stills and native 96-frame silent compressed video."""
import argparse, hashlib, json, shutil, subprocess
from fractions import Fraction
from pathlib import Path
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def ffmpeg(args):subprocess.run(['ffmpeg','-nostdin','-v','error','-y',*args],check=True)
def info(path):return dict(file=path.name,sha256=sha(path),bytes=path.stat().st_size)
def main():
    cli=argparse.ArgumentParser();cli.add_argument('source',type=Path);cli.add_argument('--proof',type=Path);args=cli.parse_args()
    src=args.source;meta=json.loads((src/'metrics.json').read_text())
    n=meta['frames'];fps=meta['fps'];size=meta['size'];assert n==96 and fps==24
    out=root/'public/observable/caustic-motion';out.mkdir(exist_ok=True)
    shutil.copyfile(src/'frame-000.png',out/'poster.png');shutil.copyfile(src/'flat.png',out/'flat.png')
    settings=['-c:v','libx264','-threads','2','-preset','medium','-crf','15','-g','24','-pix_fmt','yuv420p','-color_primaries','bt709','-colorspace','bt709','-color_trc','iec61966-2-1','-color_range','tv','-movflags','+faststart','-an']
    movie=out/'motion.mp4'
    ffmpeg(['-framerate',str(fps),'-i',str(src/'frame-%03d.png'),'-frames:v',str(n),'-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p',*settings,str(movie)])
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_frames','-show_streams','-show_entries','stream=index,codec_type,width,height,time_base,duration,avg_frame_rate:frame=pts,best_effort_timestamp','-of','json',str(movie)]))
    assert len(probe['streams'])==1 and probe['streams'][0]['codec_type']=='video'
    s=probe['streams'][0];tb=Fraction(s['time_base'])
    assert s['width']==size and s['height']==size and Fraction(s['avg_frame_rate'])==fps
    assert len(probe['frames'])==n and all(Fraction(f['pts'])*tb==Fraction(i,fps) for i,f in enumerate(probe['frames']))
    p=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-i',str(movie),'-vf','scale=in_color_matrix=bt709:in_range=limited:out_range=full,format=rgb24','-f','rawvideo','pipe:1'],stdout=subprocess.PIPE)
    hashes=set();mse=[];maxerr=[];mae=[]
    for i in range(n):
        raw=p.stdout.read(size*size*3);assert len(raw)==size*size*3
        hashes.add(hashlib.sha256(raw).hexdigest());actual=np.frombuffer(raw,dtype=np.uint8).reshape(size,size,3)
        orig=np.asarray(Image.open(src/f'frame-{i:03d}.png').convert('RGB'))
        d=actual.astype(np.float64)-orig
        mse.append(float(np.mean(d*d)));maxerr.append(float(np.max(abs(d))));mae.append(float(np.mean(abs(d))))
    assert not p.stdout.read(1) and p.wait()==0 and len(hashes)==n
    meta['delivery']=dict(video=info(movie),poster=info(out/'poster.png'),flat=info(out/'flat.png'),videoPTS='exact i/24',videoFrames=n,decodedUnique=n,decodedRGBRMSE=float(np.sqrt(np.mean(mse))),decodedRGBMAE=float(np.mean(mae)),decodedRGBMax=max(maxerr),encoding='H.264 YUV420 BT709 primaries/matrix, sRGB transfer tag; silent')
    (out/'metrics.json').write_text(json.dumps(meta,indent=2)+'\n')
    small=dict(size=size,flatExpected=meta['flatExpected'],video=meta['delivery']['video'],poster=meta['delivery']['poster'],flat=meta['delivery']['flat'],frames=n,fps=fps,physicalTimeRate=meta['physicalTimeRate'],frameMetrics=[{k:f[k] for k in ['deposited','cv','p95']} for f in meta['frameMetrics']])
    (root/'src/features/observable/generated/movingCausticEvidence.json').write_text(json.dumps(small,separators=(',',':'))+'\n')
    print(json.dumps(meta['delivery'],indent=2))
    if args.proof:
        d=args.proof;d.mkdir(exist_ok=True,parents=True)
        # Native moving and flat pixels laid out side by side or stacked; no frame interpolation.
        # 576px roof-to-floor source stays at its native raster in each comparison.
        for label,stack in [('H','hstack=inputs=2,pad=1280:720:64:72:color=0x0b1925'),('V','vstack=inputs=2,pad=720:1280:72:64:color=0x0b1925')]:
            ffmpeg(['-framerate','24','-i',str(src/'frame-%03d.png'),'-loop','1','-framerate','24','-i',str(src/'flat.png'),'-filter_complex','[0:v][1:v]'+stack+',scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p','-frames:v',str(n),*settings,str(d/f'Caustics-{label}.mp4')])
if __name__=='__main__':main()
