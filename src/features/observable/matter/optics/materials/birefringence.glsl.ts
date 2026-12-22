/** Illustrative ordinary index and birefringence by crystal habit. Requires uRegime. */
export const OPTICS_CRYSTAL_INDEX = /* glsl */ `// Index table is a design prescription: rock habits do not guarantee a material.
// Quartz uses the visible ordinary/extraordinary split reported by Ghosh (1999).
vec2 hgCrystalIndex(){
 if(uRegime.z==0)return vec2(1.544,.009);
 if(uRegime.z==1)return vec2(2.05,0.);
 if(uRegime.z==2)return vec2(1.77,0.);
 if(uRegime.z==3)return vec2(1.544,0.);
 return vec2(1.52,.010);
}
`;
