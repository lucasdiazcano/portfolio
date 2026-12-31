/** Physical CRT text rhythm in orthographic units. Preserve device scale,
 * local font, glyph sizes and actual input geometry. */
export const CRT_TYPE = {
  left: -2.76,
  right: 2.76,
  bodyLeading: 1.30,
  titleLeading: 1.25,
  labelLeading: 1.22,
  sectionGap: .075,
  paragraphGap: .055,
  minimumClearance: .045,
  statusY: -1.93,
  statusSize: .12,
} as const;
export const textBottom=(y:number,size:number)=>y-size*.5;
export const textTop=(y:number,size:number)=>y+size*.5;
export function baselineAdvance(size:number, nextSize:number, leading:number=CRT_TYPE.bodyLeading) {
  return (size+nextSize)*.5*leading;
}
