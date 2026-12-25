import subprocess,hashlib,io,re,json,time
from pathlib import Path
import numpy as np
from scipy.fft import rfft,rfftfreq
from scipy.signal.windows import hann
from PIL import Image,ImageDraw
import base64,os
root=Path(__file__).resolve().parents[1];demos=root/'public/demos';mp4=demos/'documentary-engine-en.mp4'
sha=hashlib.sha256(mp4.read_bytes()).hexdigest();assert sha=='857ab6623ad7ba19b17a5cdf33e2f57f5ab991aeae52099fbdb5e0ea5e520331'
SR=48000;NFFT=4096;HOP=960;CHANNELS=2;FLO=80.;FHI=8000.;ROWS=128;DBMIN=-75.;DBMAX=0.
ts=(root/'src/app/[locale]/components/demos/documentaryEdit.ts').read_text()
SHOTS=[(m.group(1),int(m.group(2)),int(m.group(3))) for m in re.finditer(r"\{id:'([^']+)',at:\d+,lo:(\d+),hi:(\d+),title:",ts)]
assert len(SHOTS)==8
# Stream one complete actual decode; preserve native stereo, no lossy re-encode or external fetch.
# Decode full PTS=0 audio sequence once. Keep only each needed analysis window including contextual padding.
ranges=[(lo*SR+HOP//2-NFFT//2,(hi*SR-HOP//2)+NFFT//2) for _,lo,hi in SHOTS]
buffers=[bytearray((b-a)*CHANNELS*4) for a,b in ranges]
t0=time.perf_counter();p=subprocess.Popen(['ffmpeg','-nostdin','-v','error','-i',str(mp4),'-map','0:a:0','-f','f32le','-acodec','pcm_f32le','pipe:1'],stdout=subprocess.PIPE,stderr=subprocess.PIPE)
idx=0;bytesper=CHANNELS*4
while True:
    block=p.stdout.read(1024*1024)
    if not block:break
    # byte intersection, not rounded frame index, allows partial chunks.
    e=idx+len(block)
    for (a,b),buf in zip(ranges,buffers):
        l=max(idx,a*bytesper);r=min(e,b*bytesper)
        if r>l:buf[l-a*bytesper:r-a*bytesper]=block[l-idx:r-idx]
    idx=e
err=p.stderr.read();assert p.wait()==0,err
assert idx%bytesper==0
decoded=idx//bytesper;assert decoded==SR*600
decode_time=time.perf_counter()-t0
win=hann(NFFT,sym=False).astype(np.float64);gain=win.sum()
freq=rfftfreq(NFFT,1/SR);frows=np.geomspace(FHI,FLO,ROWS)
def spec(x,vector=True):
    # x indexed [sample,channel]. Window center at exact 10ms,30ms,... local source offset.
    windows=np.lib.stride_tricks.sliding_window_view(x,NFFT,axis=0)[::HOP]
    if vector:X=rfft(windows*win,axis=-1,workers=1)
    else:X=np.stack([rfft(w*win,axis=-1,workers=1) for w in windows])
    amp=abs(X)/gain;amp[...,1:-1]*=2
    # Average channel powers; avoids cancellation and does not pretend stem isolation.
    return np.mean(amp*amp,axis=1)
def to_log(P):
    # linear interpolation of power, not log dB; row frequencies exact, no claim higher resolution.
    y=np.stack([np.interp(frows,freq,p) for p in P],axis=1)
    return 10*np.log10(np.maximum(y,1e-15))
def rgb(db):
    a=np.clip((db-DBMIN)/(DBMAX-DBMIN),0,1)
    knots=np.array([0,.25,.5,.75,1])
    colors=np.array([[8,18,32],[15,44,70],[30,99,140],[94,188,221],[242,250,255]])
    return np.uint8(np.stack([np.interp(a,knots,colors[:,k]) for k in range(3)],axis=-1)+.5)
def cue_time(t):
    h,m,s=t.split(':');return int(h)*3600+int(m)*60+float(s)
def vtt(path):
    out=[]
    for group in path.read_text().strip().split('\n\n'):
        lines=group.splitlines()
        for i,line in enumerate(lines):
            if '-->' in line:
                a,b=line.split('-->'); start=cue_time(a.strip());end=cue_time(b.strip().split()[0])
                if not start<end:raise ValueError('bad cue')
                out.append((start,end,'\n'.join(lines[i+1:])));break
    return out
cues={l:vtt(demos/f'documentary-engine-{l}.vtt') for l in ['en','es']}
# synthetic tone oracle: amplitude -6.0206dBFS for exactly coherent 1k-ish tone at bin85;
# antiphase stereo must match; full-scale DC and Nyquist no factor2.
nn=np.arange(NFFT);k=85;si=.5*np.sin(2*np.pi*k*nn/NFFT);xx=np.stack((si,-si),axis=1)
tone=spec(xx)[0];dc=spec(np.ones((NFFT,2)))[0,0];nyq=spec(np.broadcast_to((-1.)**nn[:,None],(NFFT,2)))[0,-1]
sanity={'tone_frequency_Hz':float(freq[k]),'tone_expected_dBFS':20*np.log10(.5),'tone_measured_dBFS':float(10*np.log10(tone[k])),
        'tone_peak_bin':int(np.argmax(tone)),'DC_dBFS':float(10*np.log10(dc)),'Nyquist_dBFS':float(10*np.log10(nyq))}
tiles=[];metrics=[];bench={}
for (name,lo,hi),buf in zip(SHOTS,buffers):
    x=np.frombuffer(buf,dtype='<f4').reshape(-1,2)
    t0=time.perf_counter();P=spec(x);elapsed=time.perf_counter()-t0;db=to_log(P)
    assert P.shape[0]==(hi-lo)*SR//HOP
    selected={l:[dict(start_s=max(a,lo),end_s=min(b,hi),source_start_s=a,source_end_s=b,text=txt) for a,b,txt in cc if a<hi and b>lo] for l,cc in cues.items()}
    a=np.frombuffer(buf,dtype='<f4').reshape(-1,2)
    metrics.append(dict(id=name,start_s=lo,end_s=hi,time_columns=db.shape[1],frequency_rows=ROWS,
      first_window_center_s=lo+HOP/(2*SR),last_window_center_s=hi-HOP/(2*SR),spectral_seconds=elapsed,
      above_0dBFS_pixels=int(np.sum(db>0)),db_percentiles=[float(v) for v in np.percentile(db,[1,10,50,90,99,100])],
      cues=selected,pcm_context_peak=float(np.max(abs(a)))))
    tiles.append((name,lo,hi,db,selected))
    pic=io.BytesIO();Image.fromarray(rgb(db)).save(pic,'PNG',optimize=True);raw=pic.getvalue()
    metrics[-1].update(tile=name+'.png',width=db.shape[1],height=db.shape[0],png_bytes=len(raw),png_sha256=hashlib.sha256(raw).hexdigest())
    if name=='mist':
       vec=[];loop=[];delta=[]
       for ii in range(3):
           if ii%2:
               t=time.perf_counter();r=spec(x,False);loop.append(time.perf_counter()-t)
               t=time.perf_counter();q=spec(x,True);vec.append(time.perf_counter()-t)
           else:
               t=time.perf_counter();q=spec(x,True);vec.append(time.perf_counter()-t)
               t=time.perf_counter();r=spec(x,False);loop.append(time.perf_counter()-t)
           delta.append(float(np.max(abs(q-r))))
       bench={'median_vector_s':float(np.median(vec)),'median_loop_s':float(np.median(loop)),
          'speedup':float(np.median(loop)/np.median(vec)),'max_abs_power_delta':max(delta)}
report=dict(schema=1,sha256=sha,cue_source_hashes={l:hashlib.sha256((demos/f'documentary-engine-{l}.vtt').read_bytes()).hexdigest() for l in ['en','es']},decoded_frames=decoded,decoded_seconds=decoded/SR,decode_time_s=decode_time,
  sr_hz=SR,nfft=NFFT,hop_samples=HOP,window_seconds=NFFT/SR,hop_seconds=HOP/SR,hann_coherent_gain=float(gain/NFFT),
  amplitude_DBFs='20log10 peak sine per FFT bin; stereo mean powers, log frequency interpolation in power; not PSD or LUFS',
  db_range=[DBMIN,DBMAX],frequency_row_Hz=frows.tolist(),sanity=sanity,bench=bench,clips=metrics)
summary={k:v for k,v in report.items() if k not in ('clips','frequency_row_Hz')};summary['clips']=[{k:v for k,v in m.items() if k!='cues'}|{'cue_counts':{l:len(c) for l,c in m['cues'].items()}} for m in metrics]
print(json.dumps(summary,indent=2),flush=True)
# Actual spectrogram contact with frequency axes and real cue intersections in 2 tracks.
canvas=Image.new('RGB',(800,640),'#08101a');d=ImageDraw.Draw(canvas)
for i,(name,lo,hi,db,selected) in enumerate(tiles):
    x=12+(i%2)*397;y=9+(i//2)*156;w=366;h=100
    im=Image.fromarray(rgb(db)).resize((w,h),Image.Resampling.BILINEAR)
    canvas.paste(im,(x,y+18));d.text((x,y),f'{name}  {lo}-{hi} s',fill='#cfefff')
    for off,lang in enumerate(['en','es']):
       yy=y+120+off*9
       for c in selected[lang]:
           x0=x+round(w*(c['start_s']-lo)/(hi-lo));x1=x+round(w*(c['end_s']-lo)/(hi-lo))
           d.rectangle((x0,yy,max(x0,x1-1),yy+4),fill='#79aacf' if lang=='en' else '#538ea4')
    d.text((x,y+140),'80Hz-8kHz | fixed -75..0 dBFS',fill='#8ca6bc')


report['cues']={l:[dict(start=a,end=b,text=txt) for a,b,txt in cc] for l,cc in cues.items()}
out=Path(os.environ.get('AUDIO_SCOPE_OUTPUT','/tmp/documentary-audio-scope'));out.mkdir(exist_ok=True)
for name,lo,hi,db,selected in tiles:
    Image.fromarray(rgb(db)).save(out/(name+'.png'),'PNG',optimize=True)
    expected=next(c['png_sha256'] for c in metrics if c['id']==name)
    assert hashlib.sha256((out/(name+'.png')).read_bytes()).hexdigest()==expected
(out/'scope.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
canvas.save(out/'contact.jpg',quality=90)
