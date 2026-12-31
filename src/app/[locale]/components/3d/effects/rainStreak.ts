// Shutter-projected rain streaks in the existing real scene, no texture.
// Scene-unit drop diameter is illustrative (not physical millimetres).
// Project the actual falling particle's previous location during shutter time.
export const RAIN_STREAK = { shutter: .014, diameter: .017, maxCssPixels: 44, exposure: 2.4 } as const;
export const rainVertex = `
attribute float aVelocity;
uniform vec2 uResolution;
uniform float uDpr,uShutter,uDiameter,uMaxCssPixels,uMaxDevicePixels,uIntensity;
varying vec2 vAxis;
varying float vLength,vRadius,vPointSize,vEnergy;
void main(){
 vec4 headView=modelViewMatrix*vec4(position,1.);
 vec4 tailView=modelViewMatrix*vec4(position+vec3(0.,aVelocity*uShutter*uIntensity,0.),1.);
 vec4 head=projectionMatrix*headView,tail=projectionMatrix*tailView;
 vec2 delta=vec2(0.);
 if(head.w>0.05&&tail.w>0.05) delta=(tail.xy/tail.w-head.xy/head.w)*uResolution*.5;
 float fullLength=length(delta);
 vAxis=fullLength>1e-4?delta/fullLength:vec2(0.,1.);
 float limit=max(1.,floor(min(uMaxCssPixels*uDpr,uMaxDevicePixels)));
 float diamPx=uDiameter*abs(projectionMatrix[1][1])*uResolution.y/(2.*max(head.w,.05));
 float width=min(clamp(diamPx,.85*uDpr,2.2*uDpr),max(.5,limit-2.));
 vRadius=width*.5;
 vLength=min(fullLength,max(0.,limit-width-2.));
 vPointSize=ceil(min(limit,vLength+width+2.));
 // Center the sprite between actual head and projected shutter tail.
 head.xy+=vAxis*vLength/uResolution*head.w;
 gl_Position=head;
 gl_PointSize=max(1.,vPointSize);
 // Preserve integrated area through minimum-width antialiasing and streak length;
 // exposure gain is an explicit artistic light-response approximation.
 vEnergy=min(1.,diamPx/max(width,1e-4))*min(1.,diamPx/max(vLength+width,1e-4));
}
`;
export const rainFragment = `
uniform vec3 uColor;
uniform float uOpacity,uExposure;
varying vec2 vAxis;
varying float vLength,vRadius,vPointSize,vEnergy;
void main(){
 vec2 p=(vec2(gl_PointCoord.x,1.-gl_PointCoord.y)-.5)*vPointSize;
 float along=dot(p,vAxis),across=dot(p,vec2(-vAxis.y,vAxis.x));
 float distanceToSegment=length(vec2(across,max(abs(along)-vLength*.5,0.)));
 float coverage=1.-smoothstep(max(0.,vRadius-.45),vRadius+.55,distanceToSegment);
 float taper=mix(1.,.5,smoothstep(-vLength*.5,vLength*.5+1e-4,along));
 float alpha=uOpacity*coverage*taper*min(.85,uExposure*vEnergy);
 if(alpha<.002)discard;
 gl_FragColor=vec4(uColor,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
