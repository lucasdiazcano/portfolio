export const fragmentRoutes = ['/projects', '/projects/documentary-engine', '/projects/matter-engine', '/projects/spatial-asset-engine', '/projects/wiel'] as const;
export type FragmentRoute = (typeof fragmentRoutes)[number];
export const isFragmentRoute = (route: string): route is FragmentRoute => fragmentRoutes.some((candidate) => candidate === route);
