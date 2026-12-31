// Shared actual local light directions for renderer and offline object visibility.
export const SCENIC_LIGHT_DIRS=[[-4,.9,-3],[3.4,3.2,-1.8],[4,.75,-5],[-4,3,-4]] as const;
export const SHADOW_MAP_SIZE=512;
export const SHADOW_MAP_BOUNDS={minX:-28,maxX:28,minZ:-48,maxZ:-2.8} as const;
