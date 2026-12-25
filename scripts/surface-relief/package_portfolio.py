import json,hashlib
from pathlib import Path
from PIL import Image
import argparse
parser=argparse.ArgumentParser();parser.add_argument('--study',required=True,type=Path);args=parser.parse_args()
P=args.study.resolve()
Q=Path(__file__).resolve().parents[2]
dest=Q/'public/observable/surface-relief'
dest.mkdir(parents=True,exist_ok=True)
metrics=json.loads((P/'seamless-metrics.json').read_text())
ev={'metrics':metrics,'verification':json.loads((P/'verify-metrics.json').read_text()),'images':{}}
views=[]
for shot,es,en,esnote,ennote in [
 ('grazing','Vista rasante','Grazing view','Mirá el perfil real y cómo cada piedra tapa parte de la siguiente.','Inspect the actual silhouette and how each stone occludes its neighbour.'),
 ('macro','Vista macro','Macro view','Las juntas y el grano fino muestran los límites de la resolución de malla.','The joints and fine grain reveal the mesh-resolution tradeoff.')]:
 item=dict(id=shot,label=dict(es=es,en=en),note=dict(es=esnote,en=ennote))
 for kind,src in [('bump','bump'),('displaced','geometry'),('hybrid','hybrid')]:
  fn=f'{shot}-{kind}.webp'
  # final matched closed/backdrop variants are chosen together per view; normal identical within pair.
  prefix='seamless-' if all((P/f'seamless-{shot}-{m}.png').exists() for m in ('bump','geometry','hybrid')) else 'closed-'
  native=P/f'{prefix}{shot}-{src}.png';im=Image.open(native).convert('RGB');assert im.size==(900,600)
  im.save(dest/fn,lossless=True,method=6)
  decoded=Image.open(dest/fn).convert('RGB');assert im.tobytes()==decoded.tobytes()
  b=(dest/fn).read_bytes();ev['images'][fn]={'sha256':hashlib.sha256(b).hexdigest(),'bytes':len(b),'source_png_sha256':hashlib.sha256(native.read_bytes()).hexdigest(),'width':900,'height':600,'source':'actual '+prefix+shot+' '+src}
  item[kind]=fn
 views.append(item)
data=dict(width=900,height=600,assetTitle='Cobblestone Floor 01',assetUrl='https://polyhaven.com/a/cobblestone_floor_01',author='Rob Tuytel',heightAmplitudeMm=35,observedReliefMm=metrics['displacement']['height_range_mm'][1]-metrics['displacement']['height_range_mm'][0],sampleWidthM=1,bumpTriangles=metrics['control']['triangles'],displacedTriangles=metrics['displacement']['triangles'],views=views)
(Q/'src/features/observable/generated/surfaceRelief.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
(Q/'docs/observable/surface-relief-evidence.json').write_text(json.dumps(ev,ensure_ascii=False,indent=2)+'\n')
print(sum(x['bytes'] for x in ev['images'].values()),'bytes, six exact lossless assets')
