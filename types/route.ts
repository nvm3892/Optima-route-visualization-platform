/**
 * Core domain types for the Glass Route Dashboard.
 *
 * These types are intentionally decoupled from any specific routing/optimization
 * backend. When a real optimization engine is wired in, it only needs to produce
 * data shaped like `Route` / `Stop` below — nothing in the UI layer needs to change.
 */

export type StopStatus = "completed" | "en-route" | "pending";

/** Kept loose (not a strict union) since imported CSVs may include any region/country text. */
export type CountryCode = string;

/** A single hand-entered mock order — used by the demo route. */
export interface GlassOrderDetails {
  orderId: string;
  glassType: string;
  /** Human readable dimensions, e.g. "84in x 46in x 0.25in" */
  dimensions: string;
  weightLbs: number;
  panelCount: number;
  packagingNotes: string;
  contactName: string;
  contactPhone: string;
  /** Dispatcher/driver note on this cargo (e.g. "1 panel broken"). Shown in the PDF. */
  note?: string;
}

/**
 * One glass panel / line item within a real delivery order. A single stop
 * (one physical address) commonly has several of these — that's exactly how
 * Optima's own ERP export is shaped: one row per line item, several rows per
 * customer/address.
 */
export interface GlassLineItem {
  documentNumber?: string;
  poNumber?: string;
  itemNumber?: string;
  /** Free-text glass spec, e.g. "3/8 CLEAR+Tempering+Polished Edges" */
  description: string;
  quantity: number;
  width?: string;
  /** Second side of the pane, from the "Unit Length" column. */
  length?: string;
  /** Pane height, from a "Unit Height" column when the export has one (otherwise length is used). */
  height?: string;
  /** Dispatcher/driver note on this line (e.g. "broken", "wrong glass type"). Shown in the PDF. */
  note?: string;
}

export interface Stop {
  id: string;
  /** 0 = depot/origin, 1..N = delivery sequence order */
  sequence: number;
  isDepot: boolean;
  label: string;
  address: string;
  city: string;
  region: string; // Province or State
  country: CountryCode;
  lat: number;
  lng: number;
  etaISO: string;
  status: StopStatus;
  /** Single mock order (used by the demo route). */
  order?: GlassOrderDetails;
  /** Multiple real line items (used by CSV-imported stops — a stop may have several). */
  lineItems?: GlassLineItem[];
  contactName?: string;
  contactPhone?: string;
}

export interface Route {
  id: string;
  name: string;
  driverName: string;
  truckId: string;
  stops: Stop[];
  totalDistanceKm: number;
  totalDurationMin: number;
  /** Assigned display color (hex) — lets multiple imported routes coexist on one map. */
  color: string;
  /** Present when this route came from an uploaded CSV, for display/removal in the UI. */
  sourceFileName?: string;
}

/** Convenience shape for feeding coordinates straight into a future routing API. */
export type Coordinate = [lng: number, lat: number];

export function stopsToCoordinates(stops: Stop[]): Coordinate[] {
  return stops
    .slice()
    .sort((a, b) => a.sequence - b.sequence)
    .map((s) => [s.lng, s.lat]);
}
