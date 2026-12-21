/**
 * Optima's real delivery export has no latitude/longitude columns — only
 * street address, city, state, and postal code. This wraps the Mapbox
 * Geocoding API to resolve those into coordinates the map can actually plot.
 *
 * Docs: https://docs.mapbox.com/api/search/geocoding/
 */

export interface GeocodeResult {
  lat: number;
  lng: number;
}

const GEOCODING_BASE_URL = "https://api.mapbox.com/geocoding/v5/mapbox.places";

export async function geocodeAddress(query: string, accessToken: string): Promise<GeocodeResult | null> {
  if (!query.trim() || !accessToken) return null;

  const url = `${GEOCODING_BASE_URL}/${encodeURIComponent(query)}.json?limit=1&access_token=${accessToken}`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();
    const feature = data.features?.[0];
    if (!feature) return null;
    const [lng, lat] = feature.center;
    return { lat, lng };
  } catch {
    return null;
  }
}

/**
 * Geocodes several addresses in parallel. Returns results in the same order
 * as the input, with `null` for any address that failed to resolve — callers
 * decide whether to skip or warn on those rather than this throwing.
 */
export async function geocodeAddresses(queries: string[], accessToken: string): Promise<(GeocodeResult | null)[]> {
  return Promise.all(queries.map((q) => geocodeAddress(q, accessToken)));
}
