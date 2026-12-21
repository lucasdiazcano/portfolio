import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Sphere, Vector3 } from 'three';
import { createVeilMotion, VEIL_POOL_Y, type VeilJet } from './veilMotion';

type Jet = VeilJet & { spread: number; web: number; bearing: number };

// Rear and near veins start in separate parts of the oval, each with its
// own width and cap. First twelve are the complete compact composition.
const plan: ReadonlyArray<readonly [number,number,number,number,number,number,number,number]> = [
  [-.49,-.24,.41,.097,.112,-.55,.09,  .14],
  [-.22,-.29,.73,.098,.107, .32,.23,  .72],
  [.12,-.27,.66,.139,.154,-.39,-.06,  .33],
  [.42,-.21,.52,.114,.124, .51,-.12,  .89],
  [-.69,-.01,.28,.085,.107,-.42,.27,  .42],
  [-.44,.03,.53,.111,.158, .35,.23,  .77],
  [-.25,.03,1.10,.182,.105,-.24,.07,  .31],
  [-.04,.08,.63,.098,.122, .44,-.08,  .94],
  [.20,.10,.77,.129,.152,-.12,-.19,  .24],
  [.42,.14,.56,.107,.114, .40,-.29,  .65],
  [.61,.11,.43,.101,.089,-.31,-.21,  .05],
  [.07,.32,.37,.078,.146, .61,.12,  .52],
  [-.61,.19,.33,.078,.104,-.18,.32,  .38],
  [-.31,.24,.51,.084,.098, .22,.27,  .83],
  [.32,-.06,.64,.087,.107, .63,-.23,  .98],
  [.55,-.10,.44,.066,.087, .43,-.20,  .45],
  [-.05,-.11,.82,.098,.098,-.31,-.15,  .16],
  [.25,.30,.43,.070,.120, .44,-.04,  .59],
];

function clamp(x:number,min:number,max:number){return Math.min(max,Math.max(min,x));}
function smooth(a:number,b:number,x:number){const z=clamp((x-a)/(b-a),0,1);return z*z*(3-2*z);}
const TAU=2*Math.PI;
function sheetHole(s:number,v:number,j:number) {
  // A few narrow pierced windows appear between adjacent folds, rather than
  // closing every sheet into the silhouette of a dome.
  if(j%5!==1 && j%5!==3) return false;
  const x=(s-(j%5===1 ? .58 : .38))/.124;
  const y=(v-(j%5===1 ? .64 : .49))/.135;
  return x*x+y*y<1;
}

export function createVeilSurface(quality:0|1) {
  const jets:Jet[]=plan.slice(0,quality ? 18 : 12).map(
    ([x,z,height,spread,web,bearing,twist,seed])=>({x,z,height,spread,web,bearing,twist,phase:TAU*seed})
  ).sort((a,b)=>a.z-b.z);
  const rows=quality ? 29 : 20, cols=quality ? 10 : 7;
  const capRows=quality ? 9 : 7, capCols=quality ? 18 : 14;
  const stripN=rows*cols, capN=capRows*capCols, jetN=stripN+capN;
  const vertexCount=jets.length*jetN;
  const pos=new Float32Array(vertexCount*3), uv=new Float32Array(vertexCount*2);
  const weight=new Float32Array(vertexCount), kind=new Float32Array(vertexCount), seed=new Float32Array(vertexCount);
  const indices:number[]=[];
  for(let j=0;j<jets.length;j++){
    const base=j*jetN, code=jets[j].phase/TAU;
    for(let r=0;r<rows;r++){
      for(let c=0;c<cols;c++){
        const a=base+r*cols+c;
        uv[a*2]=c/(cols-1);uv[a*2+1]=r/(rows-1);seed[a]=code;
        if(r+1<rows&&c+1<cols&&!sheetHole((c+.5)/(cols-1),(r+.5)/(rows-1),j)){
          indices.push(a,a+cols,a+1,a+1,a+cols,a+cols+1);
        }
      }
    }
    for(let r=0;r<capRows;r++){
      for(let c=0;c<capCols;c++){
        const a=base+stripN+r*capCols+c;
        const s=c/(capCols-1);
        uv[a*2]=s;uv[a*2+1]=r/(capRows-1);
        kind[a]=1;seed[a]=code;
        // Slit at one scalloped lip of selected caps; the collar stays joined.
        const rimSlit=r>=capRows-2&&j%4===1&&c===Math.floor(capCols*.58);
        if(r+1<capRows&&c+1<capCols&&!rimSlit){
          indices.push(a,a+1,a+capCols,a+1,a+capCols+1,a+capCols);
        }
      }
    }
  }
  const geometry=new BufferGeometry();
  const pAttr=new BufferAttribute(pos,3).setUsage(DynamicDrawUsage);
  const wAttr=new BufferAttribute(weight,1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position',pAttr);
  const normals=new Float32Array(vertexCount*3);
  const normalAttr=new BufferAttribute(normals,3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('normal',normalAttr);
  geometry.setAttribute('uv',new BufferAttribute(uv,2));
  geometry.setAttribute('aWeight',wAttr);
  geometry.setAttribute('aKind',new BufferAttribute(kind,1));
  geometry.setAttribute('aSeed',new BufferAttribute(seed,1));
  const tris=new Uint16Array(indices.map(i=>3*i));
  geometry.setIndex(new BufferAttribute(new Uint16Array(indices),1));
  geometry.boundingSphere=new Sphere(new Vector3(0,.10,0),2.15);
  const motion=createVeilMotion(jets,rows);
  let disposed=false;
  function write(i:number,x:number,y:number,z:number,w:number){
    const q=i*3;pos[q]=x;pos[q+1]=y;pos[q+2]=z;weight[i]=clamp(w,0,1);
  }

  function update(t:number){
    if(disposed)return;
    const now=Number.isFinite(t)?t:0;
    const p=motion.sample(now);
    for(let j=0;j<jets.length;j++){
      const f=jets[j], base=j*jetN, offset=j*rows*4;
      const outside=Math.abs(f.x);
      const lead=smooth(.94,1.10,f.height);
      const attach=smooth(.36,.66,outside);
      const skirtSide=smooth(.19,.61,f.x);
      for(let r=0;r<rows;r++){
        const v=r/(rows-1), a=offset+r*4;
        const prev=offset+Math.max(0,r-1)*4,next=offset+Math.min(rows-1,r+1)*4;
        const dx=p[next]-p[prev],dy=p[next+1]-p[prev+1],dz=p[next+2]-p[prev+2];
        const tLen=Math.max(.0001,Math.hypot(dx,dy,dz));
        const tx=dx/tLen,ty=dy/tLen,tz=dz/tLen;
        const phi=f.bearing+(f.twist*1.3+.18*Math.sin(4.1*v+f.phase-now*.52))*v;
        const sx=Math.cos(phi),sz=Math.sin(phi);
        const dot=sx*tx+sz*tz;
        let bx=sx-dot*tx,by=-dot*ty,bz=sz-dot*tz;
        const blen=Math.max(.0001,Math.hypot(bx,by,bz));bx/=blen;by/=blen;bz/=blen;
        const nx=ty*bz-tz*by,ny=tz*bx-tx*bz,nz=tx*by-ty*bx;
        const skirt=Math.sin(Math.PI*smooth(0,.65,v));
        const thin=(1-.76*smooth(.48,.98,v));
        const stretch=clamp(.065/Math.max(.024,tLen),.51,1.38);
        const web=(.027+f.web*skirt)*thin*(.78+.22*stretch);
        const lowerVeil=smooth(.04,.25,v)*(1-smooth(.40,.75,v));
        const nearRoots=(1-smooth(0,.60,v));
        const top=smooth(.56,1,v);
        const spread=web*(1+.23*lowerVeil+.38*skirtSide*lowerVeil+
          .19*Math.sin(f.phase+v*12-now*.65)*skirt);
        const verticalLift=lowerVeil*(.35+.12*(1-attach));
        const centerX=p[a]-.21*f.x*nearRoots-(p[a]-f.x)*(.29*attach*top+verticalLift);
        const centerY=p[a+1]+.176*lead*top-.085*attach*top;
        const centerZ=p[a+2]-.18*f.z*nearRoots-(p[a+2]-f.z)*(.22*attach*top+.64*verticalLift);
        for(let c=0;c<cols;c++){
          const u=c/(cols-1), s=2*u-1;
          const drift=.13*Math.sin(v*8-f.phase+now*.34)*s*s;
          const across=spread*(s+drift);
          const fold=(.010+.041*skirt)*Math.sin(s*8.7+v*8.2+f.phase-now*.53)*
                     Math.sin(Math.PI*v)*(.82+.18*Math.cos(14*s+v*11));
          const skirtFlare=.020*s*s*Math.sin(4.4*v+f.phase)*skirt;
          const y=r===0 ? VEIL_POOL_Y : Math.max(VEIL_POOL_Y,centerY+by*across+ny*fold+skirtFlare);
          const edgeDensity=1-.31*s*s;
          write(base+r*cols+c,centerX+bx*across+nx*fold,y,centerZ+bz*across+nz*fold,
            p[a+3]*edgeDensity*(.72+.28*thin+.08*lowerVeil+.08*skirtSide*lowerVeil));
        }
      }

      const last=offset+(rows-1)*4, prior=offset+(rows-3)*4;
      const endX=p[last]-.29*(p[last]-f.x)*attach;
      const endY=p[last+1]+.176*lead-.085*attach;
      const endZ=p[last+2]-.22*(p[last+2]-f.z)*attach;
      const w=p[last+3];
      const tiltX=clamp((endX-p[prior])*.58,-.13,.13);
      const tiltZ=clamp((endZ-p[prior+2])*.62,-.12,.12);
      const yaw=f.bearing+.24*Math.sin(now*.57+f.phase);
      const ca=Math.cos(yaw),sa=Math.sin(yaw);
      // Collar → growing bell → rolled edge. Two angular scales break the rim
      // into unequal scallops. A slower wave opens and relaxes each cap in place.
      const opening=.90+.20*lead-.13*attach+
        .17*Math.sin(now*.87+f.phase)+.13*Math.sin(now*1.23+f.phase*.71);
      for(let r=0;r<capRows;r++){
        const k=r/(capRows-1);
        const radius=f.spread*(.026+.974*Math.sin(1.54*k))*opening;
        const roll=smooth(.65,1,k), lift=Math.sin(Math.PI*k);
        for(let c=0;c<capCols;c++){
          const theta=TAU*c/(capCols-1);
          const ct=Math.cos(theta),st=Math.sin(theta);
          const scallop=1+.22*Math.sin(3*theta+f.phase)*k+
                        .096*Math.sin(5*theta-f.phase*.87+now*.52)*roll;
          const fork=1-.28*smooth(.43,.93,Math.cos(2*theta+f.phase*.71))*roll;
          const x=ct*radius*scallop*fork+.21*k*f.spread;
          const z=st*radius*(.78+.16*Math.cos(theta+f.phase))*scallop;
          const y=endY+f.spread*(.23*lift-.34*roll+.18*roll*Math.sin(3*theta-f.phase+now*.59))
                      +tiltX*ct*k+tiltZ*st*k;
          write(base+stripN+r*capCols+c,endX+ca*x-sa*z,y,endZ+sa*x+ca*z,
            w*(.66+.24*lift-.11*roll));
        }
      }
    }
    // Area-weighted indexed vertex normals (same construction as
    // BufferGeometry.computeVertexNormals), without BufferAttribute dispatch.
    normals.fill(0);
    for(let i=0;i<tris.length;i+=3){
      const a=tris[i],b=tris[i+1],c=tris[i+2];
      const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2];
      const vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      normals[a]+=nx;normals[a+1]+=ny;normals[a+2]+=nz;
      normals[b]+=nx;normals[b+1]+=ny;normals[b+2]+=nz;
      normals[c]+=nx;normals[c+1]+=ny;normals[c+2]+=nz;
    }
    for(let i=0;i<normals.length;i+=3){
      const x=normals[i],y=normals[i+1],z=normals[i+2];
      const n=x*x+y*y+z*z;
      if(n>1e-24){
        const k=1/Math.sqrt(n);normals[i]=x*k;normals[i+1]=y*k;normals[i+2]=z*k;
      }else{
        // A vertex at an open cut can have no adjacent faces. Its value is
        // not submitted visibly, but must remain finite and unit length.
        normals[i]=0;normals[i+1]=1;normals[i+2]=0;
      }
    }
    normalAttr.needsUpdate=true;
    pAttr.needsUpdate=true;wAttr.needsUpdate=true;
  }

  update(0);
  return {geometry,update,dispose(){if(!disposed){disposed=true;motion.dispose();geometry.dispose();}}};
}
