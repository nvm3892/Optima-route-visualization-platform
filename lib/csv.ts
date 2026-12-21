import Papa from "papaparse";
import type { Route, Stop, GlassLineItem, StopStatus } from "@/types/route";
import { colorForRouteIndex } from "@/lib/routeColors";
import { geocodeAddress } from "@/lib/geocoding";

function normalize(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export interface CsvParseResult {
  route: Route | null;
  warnings: string[];
}

// ---------------------------------------------------------------------------
// Format A: Optima's real ERP delivery export.
// One ROW = one glass line item, not one stop — several rows share the same
// customer/address and need to be grouped into a single stop. There is no
// lat/lng column at all, only a street address, so every stop is geocoded.
// ---------------------------------------------------------------------------

const ERP_ALIASES: Record<string, string> = {
  truckname: "truckId",
  deliveryroute: "routeName",
  deliveryrouteseq: "sequence",
  document: "documentNumber", // "Document #" -> "document" after stripping #
  customername: "customerName",
  deliveryaddraddress1: "address",
  deliveryaddraddress3: "city",
  deliveryaddraddress4: "region",
  deliveryaddrpostalcode: "postalCode",
  deliveryaddrname: "contactName",
  deliveryaddrphone: "contactPhone", // "Delivery Addr/Phone #"
  deliverydate: "eta",
  po: "poNumber", // "PO #"
  item: "itemNumber", // "Item #"
  itemqty: "itemQty",
  itemtext: "description",
  openqtyfordelivery: "openQty",
  unitwidth: "width",
  unitlength: "length",
  unitheight: "height",
};

function looksLikeErpFormat(normalizedHeaders: string[]): boolean {
  return normalizedHeaders.includes("customername") && normalizedHeaders.includes("deliveryaddraddress1");
}

async function parseErpFormat(
  rows: Record<string, string>[],
  headerMap: Record<string, string>,
  fileName: string,
  routeIndex: number,
  mapboxToken: string
): Promise<CsvParseResult> {
  const warnings: string[] = [];

  function remap(row: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [header, value] of Object.entries(row)) {
      const field = headerMap[header];
      if (field) out[field] = (value ?? "").trim();
    }
    return out;
  }

  // Group line-item rows into one stop per unique customer + address.
  const groups = new Map<string, { fields: Record<string, string>; items: GlassLineItem[] }>();
  const groupOrder: string[] = [];

  rows.forEach((rawRow) => {
    const row = remap(rawRow);
    if (!row.address && !row.customerName) return;

    const key = normalize(`${row.customerName}|${row.address}|${row.city}|${row.region}`);
    if (!groups.has(key)) {
      groups.set(key, { fields: row, items: [] });
      groupOrder.push(key);
    }

    const group = groups.get(key)!;
    const quantity = parseFloat(row.openQty) || parseFloat(row.itemQty) || 0;
    if (row.description || row.itemNumber) {
      group.items.push({
        documentNumber: row.documentNumber,
        poNumber: row.poNumber,
        itemNumber: row.itemNumber,
        description: row.description || "Glass panel",
        quantity,
        width: row.width,
        length: row.length,
        height: row.height,
      });
    }
  });

  if (groups.size === 0) {
    warnings.push(`${fileName}: no rows with a customer name and address were found.`);
    return { route: null, warnings };
  }

  const routeId = `csv-${fileName.replace(/\W+/g, "-")}-${Date.now()}`;
  const firstFields = groups.get(groupOrder[0])!.fields;
  const routeName = firstFields.routeName || fileName.replace(/\.csv$/i, "");
  const truckId = firstFields.truckId || "—";

  // Geocode every stop in parallel — this is the slow part of importing this format.
  const geocodeTargets = groupOrder.map((key) => {
    const f = groups.get(key)!.fields;
    return [f.address, f.city, f.region, f.postalCode].filter(Boolean).join(", ");
  });
  const geocoded = await Promise.all(geocodeTargets.map((q) => geocodeAddress(q, mapboxToken)));

  const stops: Stop[] = [];
  groupOrder.forEach((key, i) => {
    const { fields, items } = groups.get(key)!;
    const location = geocoded[i];
    if (!location) {
      warnings.push(`${fileName}: couldn't locate "${fields.customerName || fields.address}" — stop skipped.`);
      return;
    }

    const rawSeq = parseInt(fields.sequence, 10);
    const sequence = Number.isFinite(rawSeq) && rawSeq > 0 ? rawSeq : stops.length + 1;

    stops.push({
      id: `${routeId}-stop-${i}`,
      sequence,
      isDepot: false, // this export format has no originating depot row
      label: fields.customerName || fields.address || `Stop ${i + 1}`,
      address: fields.address || "",
      city: fields.city || "",
      region: fields.region || "",
      country: "US",
      lat: location.lat,
      lng: location.lng,
      etaISO: fields.eta ? safeIsoDate(fields.eta) : new Date().toISOString(),
      status: "pending",
      contactName: fields.contactName || fields.customerName,
      contactPhone: fields.contactPhone,
      lineItems: items.length > 0 ? items : undefined,
    });
  });

  if (stops.length < 1) {
    warnings.push(`${fileName}: no stops could be geocoded.`);
    return { route: null, warnings };
  }

  return {
    route: {
      id: routeId,
      name: routeName,
      driverName: truckId,
      truckId,
      stops,
      totalDistanceKm: 0,
      totalDurationMin: 0,
      color: colorForRouteIndex(routeIndex),
      sourceFileName: fileName,
    },
    warnings,
  };
}

function safeIsoDate(raw: string): string {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

// ---------------------------------------------------------------------------
// Format B: a simpler one-row-per-stop CSV that already has lat/lng — for
// companies whose systems export ready-made coordinates.
// ---------------------------------------------------------------------------

const SIMPLE_ALIASES: Record<string, string> = {
  sequence: "sequence",
  order: "sequence",
  label: "label",
  name: "label",
  stopname: "label",
  isdepot: "isDepot",
  depot: "isDepot",
  address: "address",
  street: "address",
  city: "city",
  region: "region",
  state: "region",
  province: "region",
  country: "country",
  lat: "lat",
  latitude: "lat",
  lng: "lng",
  lon: "lng",
  long: "lng",
  longitude: "lng",
  eta: "eta",
  status: "status",
  glasstype: "glassType",
  dimensions: "dimensions",
  weightlbs: "weightLbs",
  weight: "weightLbs",
  panelcount: "panelCount",
  panels: "panelCount",
  packagingnotes: "packagingNotes",
  notes: "packagingNotes",
  contactname: "contactName",
  contact: "contactName",
  contactphone: "contactPhone",
  phone: "contactPhone",
  drivername: "driverName",
  driver: "driverName",
  truckid: "truckId",
  truck: "truckId",
  routename: "routeName",
  route: "routeName",
};

function parseStatus(raw: string | undefined): StopStatus {
  const v = (raw ?? "").toLowerCase().trim();
  if (v === "completed" || v === "done") return "completed";
  if (v === "en-route" || v === "enroute" || v === "en route") return "en-route";
  return "pending";
}

function parseBool(raw: string | undefined): boolean {
  const v = (raw ?? "").toLowerCase().trim();
  return v === "true" || v === "1" || v === "yes" || v === "depot";
}

function parseSimpleFormat(
  rows: Record<string, string>[],
  headerMap: Record<string, string>,
  fileName: string,
  routeIndex: number
): CsvParseResult {
  const warnings: string[] = [];

  function remap(row: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [header, value] of Object.entries(row)) {
      const field = headerMap[header];
      if (field) out[field] = (value ?? "").trim();
    }
    return out;
  }

  const routeId = `csv-${fileName.replace(/\W+/g, "-")}-${Date.now()}`;
  const stops: Stop[] = [];
  let routeName = fileName.replace(/\.csv$/i, "");
  let driverName = "Unassigned Driver";
  let truckId = "—";

  rows.forEach((rawRow, i) => {
    const row = remap(rawRow);
    const lat = parseFloat(row.lat);
    const lng = parseFloat(row.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      warnings.push(`${fileName}, row ${i + 2}: invalid or missing lat/lng — skipped.`);
      return;
    }

    if (i === 0) {
      routeName = row.routeName || routeName;
      driverName = row.driverName || driverName;
      truckId = row.truckId || truckId;
    }

    const isDepot = parseBool(row.isDepot) || i === 0;
    const rawSeq = parseInt(row.sequence, 10);
    const sequence = Number.isFinite(rawSeq) ? rawSeq : isDepot ? 0 : i;
    const hasCargoInfo = row.glassType || row.dimensions || row.weightLbs || row.panelCount;

    stops.push({
      id: `${routeId}-stop-${i}`,
      sequence,
      isDepot,
      label: row.label || (isDepot ? "Depot" : `Stop ${i}`),
      address: row.address || "",
      city: row.city || "",
      region: row.region || "",
      country: row.country || "",
      lat,
      lng,
      etaISO: row.eta ? safeIsoDate(row.eta) : new Date().toISOString(),
      status: parseStatus(row.status),
      order: hasCargoInfo
        ? {
            orderId: `${routeId}-${i}`,
            glassType: row.glassType || "",
            dimensions: row.dimensions || "",
            weightLbs: parseFloat(row.weightLbs) || 0,
            panelCount: parseInt(row.panelCount, 10) || 0,
            packagingNotes: row.packagingNotes || "",
            contactName: row.contactName || "",
            contactPhone: row.contactPhone || "",
          }
        : undefined,
    });
  });

  if (stops.length < 2) {
    warnings.push(`${fileName}: needs at least two stops with valid coordinates.`);
    return { route: null, warnings };
  }

  return {
    route: {
      id: routeId,
      name: routeName,
      driverName,
      truckId,
      stops,
      totalDistanceKm: 0,
      totalDurationMin: 0,
      color: colorForRouteIndex(routeIndex),
      sourceFileName: fileName,
    },
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Entry point — detects which of the two formats a file matches.
// ---------------------------------------------------------------------------

export async function parseRouteCsv(
  csvText: string,
  fileName: string,
  routeIndex: number,
  mapboxToken: string
): Promise<CsvParseResult> {
  const parsed = Papa.parse<Record<string, string>>(csvText, { header: true, skipEmptyLines: true });
  const headers = parsed.meta.fields ?? [];

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return { route: null, warnings: [`${fileName}: ${parsed.errors[0].message}`] };
  }

  const normalizedHeaders = headers.map(normalize);
  const hasLatLng =
    (normalizedHeaders.includes("lat") || normalizedHeaders.includes("latitude")) &&
    (normalizedHeaders.includes("lng") ||
      normalizedHeaders.includes("lon") ||
      normalizedHeaders.includes("long") ||
      normalizedHeaders.includes("longitude"));

  if (hasLatLng) {
    const headerMap: Record<string, string> = {};
    headers.forEach((h) => {
      const field = SIMPLE_ALIASES[normalize(h)];
      if (field) headerMap[h] = field;
    });
    return parseSimpleFormat(parsed.data, headerMap, fileName, routeIndex);
  }

  if (looksLikeErpFormat(normalizedHeaders)) {
    const headerMap: Record<string, string> = {};
    headers.forEach((h) => {
      const field = ERP_ALIASES[normalize(h)];
      if (field) headerMap[h] = field;
    });
    return parseErpFormat(parsed.data, headerMap, fileName, routeIndex, mapboxToken);
  }

  return {
    route: null,
    warnings: [
      `${fileName}: unrecognized format — expected either lat/lng columns, or Customer Name + Delivery Addr/Address1 columns.`,
    ],
  };
}
