export const fragmentRoutes = ['/projects', '/projects/documentary-engine', '/projects/matter-engine', '/projects/spatial-asset-engine', '/projects/wiel', '/projects/matter-engine/explore', '/projects/matter-engine/fluids', '/projects/matter-engine/heat', '/projects/matter-engine/light', '/projects/matter-engine/materials', '/projects/matter-engine/motion'] as const;
export type FragmentRoute = (typeof fragmentRoutes)[number];
export const isFragmentRoute = (route: string): route is FragmentRoute => fragmentRoutes.some((candidate) => candidate === route);
