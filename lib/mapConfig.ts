/**
 * Centralized Mapbox configuration. Keeping style IDs, source/layer names, and
 * default camera settings here means MapView.tsx stays focused on lifecycle logic.
 */

export const MAPBOX_LIGHT_STYLE = "mapbox://styles/mapbox/light-v11";

export const DEFAULT_CENTER: [number, number] = [-83.5, 42.0]; // roughly mid-route
export const DEFAULT_ZOOM = 5.2;
export const DEFAULT_PITCH = 45;
export const DEFAULT_BEARING = -8;

export const SOURCE_ROUTE_LINE = "route-line-source";
export const LAYER_ROUTE_LINE_CASING = "route-line-casing";
export const LAYER_ROUTE_LINE_CORE = "route-line-core";
export const LAYER_ROUTE_ARROWS = "route-line-arrows";

export const SOURCE_TERRAIN = "mapbox-dem";
export const LAYER_3D_BUILDINGS = "3d-buildings";
