import type { Stop } from "@/types/route";
import { pathCost, solveOpenPath } from "@/lib/tsp";

/**
 * Sequence optimization for one route.
 *
 * The FIRST stop (the depot, or the first delivery when a CSV has no depot row)
 * is the truck's starting position and never moves. Every other stop is
 * re-ordered so the total driving time is as small as possible.
 *
 * Travel times come from the Mapbox Matrix API (real road times between every
 * pair of stops in ONE request, up to 25 stops). If the Matrix API can't be
 * used (no token, more than 25 stops, network error) we fall back to straight-
 * line estimates and say so in the result, so the UI can be honest about it.
 */

const MATRIX_BASE_URL = "https://api.mapbox.com/directions-matrix/v1/mapbox/driving";
const MATRIX_MAX_COORDS = 25;

export interface OptimizationInfo {
  /** Driving time of the order before optimizing, in minutes. */
  originalMin: number;
  /** Driving time of the order after optimizing, in minutes. */
  optimizedMin: number;
  /** True if the sequence actually changed. */
  changed: boolean;
  /** True if road times were estimated from straight-line distance instead of the Matrix API. */
  estimated: boolean;
  /** True if every possible order was compared; false if the large-route heuristic was used. */
  exact: boolean;
}

export interface OptimizeOutput {
  stops: Stop[];
  info: OptimizationInfo;
}

function haversineKm(a: Stop, b: Stop): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Rough road-time estimate: straight line x 1.3 detour factor at ~70 km/h average. Returns seconds. */
function estimateSeconds(a: Stop, b: Stop): number {
  return ((haversineKm(a, b) * 1.3) / 70) * 3600;
}

async function fetchMatrixSeconds(stops: Stop[], token: string): Promise<number[][] | null> {
  if (!token || stops.length < 2 || stops.length > MATRIX_MAX_COORDS) return null;
  try {
    const coords = stops.map((s) => `${s.lng},${s.lat}`).join(";");
    const response = await fetch(`${MATRIX_BASE_URL}/${coords}?annotations=duration&access_token=${token}`);
    if (!response.ok) return null;
    const data = await response.json();
    const durations = data.durations as (number | null)[][] | undefined;
    if (!durations || durations.length !== stops.length) return null;

    // A null means "no road connection found" — patch just that pair with an estimate.
    return durations.map((row, i) => row.map((value, j) => (value == null ? estimateSeconds(stops[i], stops[j]) : value)));
  } catch {
    return null;
  }
}

export async function optimizeStops(stops: Stop[], token: string): Promise<OptimizeOutput> {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence);
  const unchanged = (info: Partial<OptimizationInfo> = {}): OptimizeOutput => ({
    stops: ordered,
    info: { originalMin: 0, optimizedMin: 0, changed: false, estimated: false, exact: true, ...info },
  });

  // Need a fixed start plus at least two stops that can swap places.
  if (ordered.length < 3) return unchanged();

  let matrix = await fetchMatrixSeconds(ordered, token);
  const estimated = matrix === null;
  if (!matrix) matrix = ordered.map((a) => ordered.map((b) => (a === b ? 0 : estimateSeconds(a, b))));

  const currentOrder = ordered.map((_, i) => i);
  const originalSec = pathCost(matrix, currentOrder);
  const { order: bestOrder, exact } = solveOpenPath(matrix);
  const bestSec = pathCost(matrix, bestOrder);

  const info: OptimizationInfo = {
    originalMin: originalSec / 60,
    optimizedMin: Math.min(originalSec, bestSec) / 60,
    changed: false,
    estimated,
    exact,
  };

  // Only touch the route if the new order is genuinely faster (avoids pointless reshuffles on ties).
  if (bestSec >= originalSec - 1) return { stops: ordered, info };

  const newOrdered = bestOrder.map((i) => ordered[i]);

  // Recompute ETAs from the fixed start using real leg times.
  const startTime = new Date(newOrdered[0].etaISO).getTime();
  let elapsedSec = 0;
  const hasDepot = newOrdered[0].isDepot;
  const restamped = newOrdered.map((stop, idx) => {
    if (idx > 0) elapsedSec += matrix![bestOrder[idx - 1]][bestOrder[idx]];
    const etaISO = Number.isFinite(startTime) ? new Date(startTime + elapsedSec * 1000).toISOString() : stop.etaISO;
    return { ...stop, sequence: hasDepot ? idx : idx + 1, etaISO };
  });

  return { stops: restamped, info: { ...info, changed: true } };
}
