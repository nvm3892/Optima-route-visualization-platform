import type { Coordinate } from "@/types/route";

/**
 * Wraps the Mapbox Directions API to turn a straight sequence of stop
 * coordinates into a real, road-following route geometry — the same class of
 * API Kraken Technologies uses for field-service routing. This replaces the
 * naive "connect the dots" polyline (which cuts through buildings, lakes,
 * and anything else in a straight line) with an actual driving path.
 *
 * Docs: https://docs.mapbox.com/api/navigation/directions/
 */

export interface DirectionsResult {
  /** [lng, lat][] geometry following actual roads, ready for a GeoJSON LineString. */
  coordinates: Coordinate[];
  distanceKm: number;
  durationMin: number;
}

const DIRECTIONS_BASE_URL = "https://api.mapbox.com/directions/v5/mapbox/driving";

/**
 * Mapbox's public Directions API accepts up to 25 waypoints per request for
 * the driving profile — comfortably above what a single delivery run needs.
 * If you ever exceed that, chunk the coordinates and stitch legs together.
 */
export async function fetchDrivingRoute(
  coordinates: Coordinate[],
  accessToken: string
): Promise<DirectionsResult | null> {
  if (coordinates.length < 2 || !accessToken) return null;

  const coordString = coordinates.map(([lng, lat]) => `${lng},${lat}`).join(";");
  const url = `${DIRECTIONS_BASE_URL}/${coordString}?geometries=geojson&overview=full&access_token=${accessToken}`;

  const response = await fetch(url);
  if (!response.ok) {
    console.error("Mapbox Directions request failed:", response.status, await response.text());
    return null;
  }

  const data = await response.json();
  const route = data.routes?.[0];
  if (!route) return null;

  return {
    coordinates: route.geometry.coordinates as Coordinate[],
    distanceKm: route.distance / 1000,
    durationMin: route.duration / 60,
  };
}
