"""Generate bounded, source-bound analysis-only frames for the public audio inspector."""
import hashlib, json, subprocess, re
from pathlib import Path
import numpy as np
from scipy.fft import rfft
from scipy.signal.windows import hann

ROOT = Path(__file__).resolve().parents[1]
DEMOS = ROOT / 'public/demos'
SOURCE = DEMOS / 'documentary-engine-en.mp4'
SOURCE_SHA = '857ab6623ad7ba19b17a5cdf33e2f57f5ab991aeae52099fbdb5e0ea5e520331'
assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SOURCE_SHA
SR, N, HOP, SAMPLES = 48000, 4096, 960, 28800000
# Validate every decoded frame's native sample clock before mapping samples to film time.
probe = json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0',
    '-show_streams','-show_frames','-show_entries','stream=sample_rate,channels,time_base,start_pts:frame=pts,nb_samples',
    '-of','json',str(SOURCE)]))
stream = probe['streams'][0]
assert (stream['sample_rate'],stream['channels'],stream['time_base'],stream['start_pts']) == ('48000',2,'1/48000',0)
clock=0
for frame in probe['frames']:
    assert frame['pts']==clock and frame['nb_samples']>0
    clock+=frame['nb_samples']
assert clock==SAMPLES, clock
text = (ROOT/'src/app/[locale]/components/demos/documentaryEdit.ts').read_text()
shots = [(m.group(1),int(m.group(2)),int(m.group(3))) for m in re.finditer(r"\{id:'([^']+)',at:\d+,lo:(\d+),hi:(\d+),title:",text)]
assert len(shots)==8
ranges = [(lo*SR+HOP//2-N//2, hi*SR-HOP//2+N//2) for _,lo,hi in shots]
buffers = [bytearray((b-a)*8) for a,b in ranges]
with subprocess.Popen(['ffmpeg','-nostdin','-v','error','-i',str(SOURCE),'-map','0:a:0','-f','f32le','-acodec','pcm_f32le','pipe:1'],stdout=subprocess.PIPE) as p:
    idx=0
    while block:=p.stdout.read(1024*1024):
        end=idx+len(block)
        for (a,b),buf in zip(ranges,buffers):
            left,right=max(idx,a*8),min(end,b*8)
            if right>left:buf[left-a*8:right-a*8]=block[left-idx:right-idx]
        idx=end
    assert p.wait()==0 and idx==SAMPLES*8
w=hann(N,sym=False).astype(np.float64)
frequencies=np.fft.rfftfreq(N,1/SR)
rows=np.geomspace(8000.,80.,128)
band_edges=[0,80,300,1000,3000,8000,24000]
# Inclusive Nyquist only in final band.
bounds=[0,7,26,86,256,683,2049]
assert all(frequencies[b-1]< edge <=frequencies[b] for b,edge in zip(bounds[1:-1],band_edges[1:-1]))
dtype=np.dtype([('rows','<i2',(128,)),('powers','<f4',(7,))])
assert dtype.itemsize==284
out=DEMOS/'audio-scope'
out.mkdir(exist_ok=True)
entries=[]
for (name,lo,hi),buf in zip(shots,buffers):
    pcm=np.frombuffer(buf,dtype='<f4').reshape(-1,2)
    frames=np.lib.stride_tricks.sliding_window_view(pcm,N,axis=0)[::HOP]
    assert len(frames)==(hi-lo)*50
    weighted=frames*w
    fft=rfft(weighted,axis=-1,workers=1)
    raw=np.mean(abs(fft)**2,axis=1)
    factors=np.ones(N//2+1);factors[1:-1]=2
    peak=raw*(factors/w.sum())**2
    db=np.stack([10*np.log10(np.maximum(np.interp(rows,frequencies,row),1e-15)) for row in peak])
    q=raw*factors/(N*np.sum(w*w))
    total=q.sum(axis=1)
    direct=np.mean(np.sum(weighted**2,axis=-1),axis=1)/np.sum(w*w)
    residual=float(np.max(abs(total-direct)))
    assert residual<1e-12
    bands=np.stack([q[:,a:b].sum(axis=1) for a,b in zip(bounds,bounds[1:])],axis=1)
    assert np.max(abs(bands.sum(axis=1)-total))<1e-12
    scaled=np.rint(100*db)
    assert np.isfinite(scaled).all() and scaled.min()>=-15000 and scaled.max()<=32767
    data=np.empty(len(frames),dtype=dtype)
    data['rows']=scaled.astype('<i2')
    data['powers']=np.column_stack([bands,total]).astype('<f4')
    assert np.isfinite(data['powers']).all()
    encoded=data.tobytes()
    filename=name+'.spectrum.bin'
    (out/filename).write_bytes(encoded)
    entries.append(dict(id=name,file=filename,lo=lo,hi=hi,columns=len(frames),bytes=len(encoded),sha256=hashlib.sha256(encoded).hexdigest(),parsevalMaxAbs=residual))
manifest=dict(schema=1,sourceSha256=SOURCE_SHA,sampleRate=SR,nfft=N,hop=HOP,rows=128,stride=284,centiDbFloor=-15000,minHz=80,maxHz=8000,bands=band_edges,shots=entries)
dest=ROOT/'src/app/[locale]/components/demos/audioMicroscopeEvidence.json'
dest.write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print(json.dumps(manifest,indent=2))
