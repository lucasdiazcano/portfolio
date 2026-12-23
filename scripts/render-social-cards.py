"""Rebuild the 1200x630 social cards from repository artwork. Run from repo root with Pillow, NumPy, and DejaVu Sans installed (Linux font path)."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
import math
import argparse, json, subprocess
import numpy as np
W,H=1200,630
def font(n,w='regular'):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if w!='regular' else '')+'.ttf',n)
parser=argparse.ArgumentParser()
parser.add_argument('--new-only', action='store_true', help='Preserve the three original card files')
args=parser.parse_args()
def card(name,kicker,title,tag,art,accent):
 y,x=np.mgrid[:H,:W];r=np.exp(-((x-890)**2/(420**2)+(y-310)**2/(340**2)))
 base=np.array([5,11,22])+r[...,None]*np.array([13,27,51])
 im=Image.fromarray(np.clip(base,0,255).astype(np.uint8),'RGB').convert('RGBA')
 d=ImageDraw.Draw(im)
 # quiet double frame and coordinate ticks inspired by the existing Observatory
 d.rounded_rectangle((27,27,W-28,H-28),radius=18,outline=(66,103,137,255),width=2)
 for a,b,c,e in [(46,76,46,46),(46,46,76,46),(W-47,76,W-47,46),(W-77,46,W-47,46),(46,H-77,46,H-47),(46,H-47,76,H-47),(W-47,H-77,W-47,H-47),(W-77,H-47,W-47,H-47)]:
  d.line((a,b,c,e),fill=(117,182,219,255),width=2)
 # artwork is existing approved portfolio still, no fabricated screenshot
 src=(art if isinstance(art,Image.Image) else Image.open(art)).convert('RGBA')
 if name=='documentary':
  # rectangle has a dark background; feather only its edges into card
  mask=Image.new('L',src.size,0);m=ImageDraw.Draw(mask);m.rounded_rectangle((42,42,src.width-42,src.height-42),radius=38,fill=255);mask=mask.filter(ImageFilter.GaussianBlur(26));src.putalpha(mask)
 src.thumbnail((555,460),Image.Resampling.LANCZOS)
 px= W-70-src.width;py=(H-src.height)//2
 im.alpha_composite(src,(px,py))
 # overlay subtle left gradient to keep typography crisp on every card
 g=np.zeros((H,W,4),np.uint8);g[:,:,:3]=[5,11,22];g[:,:,3]=np.clip((600-x)*.8,0,238).astype(np.uint8);im=Image.alpha_composite(im,Image.fromarray(g,'RGBA'))
 d=ImageDraw.Draw(im)
 d.rounded_rectangle((27,27,W-28,H-28),radius=18,outline=(57,91,122,255),width=2)
 d.rounded_rectangle((64,62,64+int(d.textlength(kicker,font=font(15,'700')))+26,96),radius=9,outline=(88,147,183,255),width=1)
 d.text((77,68),kicker,font=font(15,'700'),fill=(191,226,245,255))
 ty=165
 for line in title.split('\n'):
  d.text((63,ty),line,font=font(65,'800'),fill=(240,247,254,255));ty+=72
 d.rectangle((65,ty+18,128,ty+23),fill=accent)
 ty+=42
 for line in tag.split('\n'):
  d.text((65,ty),line,font=font(26),fill=(190,212,232,255));ty+=37
 d.text((65,H-91),'LUCASDIAZCANO.COM',font=font(17,'700'),fill=(157,202,228,255))
 d.text((W-274,H-91),'THE OBSERVABLE',font=font(17,'700'),fill=(232,196,139,255))
 im.convert('RGB').save(f'public/social/{name}.jpg',quality=91,optimize=True,subsampling=0)
if not args.new_only:
 card('home','PERSONAL OBSERVATORY','Lucas\nDíaz Cano','Frontend engineering.\nHuman perception. Complex systems.','public/observable/matter-cloud-wide.webp',(232,196,139))
 card('documentary','LIVE EXPERIMENT / 01','Documentary\nEngine','Local-first audiovisual production.\nAn evolving AI engineering experiment.','public/observable/documentary.webp',(135,219,255))
 card('wiel','HACKATHON / 02','Wiel','A simulation-first trading terminal.\nVoice, text and verifiable rules.','public/observable/wiel.webp',(232,196,139))

def heat_art():
 # Same analytic XY covariance and normalization used by the public HeatWitness.
 code="import {heatProjection,sigma0,endTime} from './src/features/observable/heatWitness.ts'; console.log(JSON.stringify({sigma0, endTime, modes:['isotropic','anisotropic'].map(m=>heatProjection(m,endTime))}))"
 data=json.loads(subprocess.check_output(['node','--experimental-strip-types','--input-type=module','-e',code],text=True))
 art=Image.new('RGBA',(520,430),(5,13,25,255)); d=ImageDraw.Draw(art)
 d.rounded_rectangle((2,2,517,427),radius=20,outline=(59,91,120),width=2)
 for i,(mode,lab) in enumerate(zip(data['modes'],['ISOTROPIC','FULL TENSOR'])):
  x0=12+i*250; side=246; px=side/2; scale=47
  y,x=np.mgrid[:side,:side]; x=(x-px)/scale;y=(px-y)/scale
  inv=np.linalg.inv(np.array([[mode['xx'],mode['xy']],[mode['xy'],mode['yy']]]))
  relative=mode['peak']*2*math.pi*data['sigma0']**2*np.exp(-.5*(inv[0,0]*x*x+2*inv[0,1]*x*y+inv[1,1]*y*y))
  # Identical shared intensity scale, same display-only exponent as SVG witness.
  rgb=np.stack([110+145*np.sqrt(relative),186+57*np.sqrt(relative),242-30*np.sqrt(relative)],axis=-1)
  alpha=relative[...,None]**.42
  pixels=(np.array([7,15,27])*(1-alpha)+rgb*alpha).astype(np.uint8)
  pane=Image.fromarray(pixels,'RGB').convert('RGBA'); q=ImageDraw.Draw(pane)
  for k in [-2,-1,0,1,2]:
   v=px+k*scale; q.line((v,0,v,side),fill=(74,94,112,90),width=1);q.line((0,v,side,v),fill=(74,94,112,90),width=1)
  # Draw mass contours using the actual eigenvalues and principal axis.
  for mass,col in [(.9,(142,217,255,255)),(.5,(243,213,172,255))]:
   radius=math.sqrt(-2*math.log1p(-mass));a=mode['angle'];points=[]
   for theta in np.linspace(0,2*math.pi,201):
    u=radius*mode['major']*math.cos(theta);v=radius*mode['minor']*math.sin(theta)
    points.append((px+scale*(u*math.cos(a)-v*math.sin(a)),px-scale*(u*math.sin(a)+v*math.cos(a))))
   q.line(points,fill=col,width=2)
  # Avoid transparency from the grid line drawing creating holes in the card.
  art.alpha_composite(pane,(x0,82))
  d.text((x0+8,49),lab,font=font(15,'700'),fill=(188,221,239))
  d.text((x0+8,339),f"XY ratio {mode['ratio']:.2f}:1",font=font(17),fill=(193,220,235))
 d.text((22,13),'HEAT DIFFUSION  /  t = 1.20 s',font=font(19,'700'),fill=(245,247,249))
 d.text((22,389),'Analytic projection · synthetic parameters',font=font(16),fill=(150,182,201))
 return art

def spatial_art():
 art=Image.new('RGBA',(520,430),(5,13,25,255));d=ImageDraw.Draw(art)
 d.rounded_rectangle((2,2,517,427),radius=20,outline=(59,91,120),width=2)
 d.text((112,15),'VALIDATED CAMERA ASSET',font=font(19,'700'),fill=(245,247,249))
 for i,(path,label) in enumerate([('material','MATERIAL'),('topology','TOPOLOGY')]):
  x=10+i*250; im=Image.open(f'public/observable/spatial/{path}.webp').convert('RGBA')
  im.thumbnail((246,246),Image.Resampling.LANCZOS)
  art.alpha_composite(im,(x,86));d.text((x+8,53),label,font=font(16,'700'),fill=(188,221,239))
 d.text((22,364),f"7 components  ·  {json.load(open('public/observable/spatial/validation.json'))['triangles']:,} triangles",font=font(20,'700'),fill=(191,223,242))
 d.text((22,391),'Local GLB validation',font=font(16),fill=(150,182,201))
 return art

def archive_art():
 art=Image.new('RGBA',(520,430),(5,13,25,255)); d=ImageDraw.Draw(art)
 d.rounded_rectangle((2,2,517,427),radius=20,outline=(59,91,120),width=2)
 for i,(img,label) in enumerate([('documentary','DOCUMENTARY'),('wiel','WIEL'),('spatial/material','SPATIAL'),('heat','MATTER')]):
  x=16+(i%2)*250; y=48+(i//2)*179
  src=heat_art().crop((263,82,509,328)) if img=='heat' else Image.open(f'public/observable/{img}.webp').convert('RGBA')
  src.thumbnail((224,138),Image.Resampling.LANCZOS)
  art.alpha_composite(src,(x+(224-src.width)//2,y));d.text((x+5,y+143),label,font=font(15,'700'),fill=(185,220,236))
 d.text((22,18),'SELECTED WORK  /  INTERACTIVE EXHIBITS',font=font(15,'700'),fill=(245,247,249))
 return art

card('matter','RESEARCH LAB / 03','Matter\nEngine','Computational physics.\nReproducible experiments.',heat_art(),(135,219,255))
card('spatial','ASSET PIPELINE / 04','Spatial Asset\nEngine','Geometry, materials and validation.\nLocal-first 3D asset pipeline.',spatial_art(),(232,196,139))
card('projects','TECHNICAL ARCHIVE','Selected\nProjects','Research, product demos\nand production systems.',archive_art(),(135,219,255))
card('profile','ABOUT / PROFILE','Lucas\nDíaz Cano','Frontend engineering.\nPerception and complex systems.','public/observable/identity.webp',(232,196,139))
