/* eslint-disable @typescript-eslint/no-require-imports -- offline deterministic map bake */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),work=fs.mkdtempSync(path.join(root,'.mojave-bake-'));
try{
 const src=path.join(root,'src/app/[locale]/components/3d/scenery/mojaveShadow.ts');
 cp.execFileSync(path.join(root,'node_modules/.bin/tsc'),[src,'--module','commonjs','--target','es2022','--esModuleInterop','--skipLibCheck','--outDir',work],{stdio:'inherit'});
 const {bakeMojaveShadow,SHADOW_MAP_SIZE,SHADOW_MAP_BOUNDS}=require(path.join(work,'mojaveShadow.js'));
 const out=path.join(root,'public/pipboy/mojave-materials'),alpha=fs.readFileSync(path.join(out,'shrub-atlas-mips.rgba')).subarray(0,512*512*4),{bytes,summary}=bakeMojaveShadow(alpha),file='object-visibility-v10b.rgba';
 fs.writeFileSync(path.join(out,file),bytes);
 const {makeMojaveGeometry}=require(path.join(work,'mojaveGeometry.js'));const a=makeMojaveGeometry().architecture,h=crypto.createHash('sha256');for(const q of [...Object.values(a.attributes),a.index])h.update(Buffer.from(q.array.buffer,q.array.byteOffset,q.array.byteLength));
 const meta={file,architectureSHA256:h.digest('hex'),dimensions:[SHADOW_MAP_SIZE,SHADOW_MAP_SIZE],bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),format:'RGBA8 linear, row0=minZ, channels dawn/day/sunset/night',bounds:SHADOW_MAP_BOUNDS,summary,method:'Actual procedural architecture/props triangle rasterized orthographic light-space max depth; same actual transformed scanned instances, foliage mip0 bilinear alpha cutoff .45; actual ground interpolation; visibility 3x3 PCF, depth bias.035m; excludes far terrain cast shadows/diffuse indirect lighting.'};
 fs.writeFileSync(path.join(out,'shadow-manifest-v10b.json'),JSON.stringify(meta,null,2)+'\n');console.log(meta);
}finally{fs.rmSync(work,{recursive:true,force:true});}
