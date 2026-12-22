"""Rebuild the three 1200x630 social cards from repository artwork. Run from repo root with Pillow, NumPy, and DejaVu Sans installed (Linux font path)."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
import math
import numpy as np
W,H=1200,630
def font(n,w='regular'):return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if w!='regular' else '')+'.ttf',n)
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
 src=Image.open(art).convert('RGBA')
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
card('home','PERSONAL OBSERVATORY','Lucas\nDíaz Cano','Frontend engineering.\nHuman perception. Complex systems.','public/observable/matter-cloud-wide.webp',(232,196,139))
card('documentary','LIVE EXPERIMENT / 01','Documentary\nEngine','Local-first audiovisual production.\nAn evolving AI engineering experiment.','public/observable/documentary.webp',(135,219,255))
card('wiel','HACKATHON / 02','Wiel','A simulation-first trading terminal.\nVoice, text and verifiable rules.','public/observable/wiel.webp',(232,196,139))
