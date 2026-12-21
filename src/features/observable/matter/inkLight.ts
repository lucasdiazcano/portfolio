/**
 * One directional optical-depth sweep per density snapshot. RGB shadow is
 * not stored: B/A encode per-dye tau. Interpolate tau before exp(-tau).
 * Upwind transverse interpolation uses a constant directional key light.
 */
export const INK_OPTICAL_RANGE=7;
const LIGHT_Y=.72;
// Polar direction is in the renderer's object-space box, not unit grid space.
const SHIFT_X=.35/LIGHT_Y*1.19/1.23,SHIFT_Z=.60/LIGHT_Y*1.19/.98;
export function makeInkLight(n:number){
  if(!Number.isInteger(n)||n<2||n>64)throw RangeError('Optical depth grid must be 2–64');
  const vox=n*n*n, slice=n*n;
  const warm=new Float32Array(vox),cool=new Float32Array(vox);
  const xInt=Math.floor(SHIFT_X),zInt=Math.floor(SHIFT_Z);
  const xFrac=SHIFT_X-xInt,zFrac=SHIFT_Z-zInt;
  const w00=(1-xFrac)*(1-zFrac),w10=xFrac*(1-zFrac),w01=(1-xFrac)*zFrac,w11=xFrac*zFrac;
  const ds=2*1.19/(n*LIGHT_Y);
  const art=.63; // Compensates for missing diffuse multiple scattering.
  const warmStep=ds*24*art/255,coolStep=ds*10.5*art/255;
  const encode=255/INK_OPTICAL_RANGE;
  return (rgba:Uint8Array,bounds?:Float32Array)=>{
    let xmin=n,ymin=n,zmin=n,xmax=-1,ymax=-1,zmax=-1;
    if(rgba.length!==vox*4)throw RangeError('Optical depth texture size mismatch');
    for(let y=n-1;y>=0;y--)for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const i=x+n*y+slice*z,j=i*4;
      let r=0,g=0;
      if(y+1<n){
        const xx=x+xInt,zz=z+zInt,src=xx+n*(y+1)+slice*zz;
        if(xx<n&&zz<n){r+=w00*warm[src];g+=w00*cool[src];}
        if(xx+1<n&&zz<n){r+=w10*warm[src+1];g+=w10*cool[src+1];}
        if(xx<n&&zz+1<n){r+=w01*warm[src+slice];g+=w01*cool[src+slice];}
        if(xx+1<n&&zz+1<n){r+=w11*warm[src+slice+1];g+=w11*cool[src+slice+1];}
      }
      const a=rgba[j],b=rgba[j+1];
      if(bounds&&(a>0||b>0)){
        xmin=Math.min(xmin,x);ymin=Math.min(ymin,y);zmin=Math.min(zmin,z);
        xmax=Math.max(xmax,x);ymax=Math.max(ymax,y);zmax=Math.max(zmax,z);
      }
      r+=warmStep*a;g+=coolStep*b;
      warm[i]=r;cool[i]=g;
      rgba[j+2]=Math.round(Math.min(255,r*encode));
      rgba[j+3]=Math.round(Math.min(255,g*encode));
    }
    if(bounds){
      // One full neighbouring voxel covers the support of linear filtering.
      const unit=(i:number)=>2*i/n-1;
      if(xmax<0){bounds.set([-1,-1,-1,1,1,1]);return;}
      bounds[0]=unit(xmin-1);bounds[1]=unit(ymin-1);bounds[2]=unit(zmin-1);
      bounds[3]=unit(xmax+2);bounds[4]=unit(ymax+2);bounds[5]=unit(zmax+2);
    }
  };
}
