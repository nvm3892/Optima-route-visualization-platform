/**
 * One color per loaded route (not per stop) — this is what lets multiple
 * truckers' routes, each from a separate CSV, coexist on the same map and
 * stay visually distinguishable at a glance.
 */
export const ROUTE_COLORS = [
  "#2c8034", // brand green — default/first route
  "#1d4ed8", // blue
  "#b45309", // amber-brown
  "#be123c", // rose
  "#7c3aed", // violet
  "#0f766e", // teal
  "#c2410c", // burnt orange
  "#0369a1", // sky blue
];

export function colorForRouteIndex(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}
