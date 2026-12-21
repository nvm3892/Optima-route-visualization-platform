import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import polyline from "@mapbox/polyline";
import type { Route, Coordinate } from "@/types/route";
import { formatDistance, formatDuration, formatETA } from "@/lib/utils";
import { lineReference, glassSize } from "@/lib/glass";

/**
 * Builds a printable delivery report for one route: the actual road-following
 * path resolved by the Mapbox Directions API (not the raw stop list), a
 * static map snapshot of that path, and a table of every stop with its
 * cargo/contact details. Meant to be handed to a dispatcher or kept as a
 * paper backup for the driver.
 */

async function urlToDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function buildStaticMapUrl(coordinates: Coordinate[], color: string, accessToken: string): string {
  // Mapbox's polyline encoder (like Google's) expects [lat, lng] pairs —
  // the reverse of how we store coordinates ([lng, lat]) everywhere else.
  const latLngPairs: [number, number][] = coordinates.map(([lng, lat]) => [lat, lng]);
  const encoded = polyline.encode(latLngPairs);
  const strokeColor = color.replace("#", "");
  const overlay = `path-4+${strokeColor}-0.9(${encodeURIComponent(encoded)})`;
  return `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${overlay}/auto/900x500@2x?padding=30&access_token=${accessToken}`;
}

type PdfStop = Route["stops"][number];

interface OrderEntry {
  /** Document # and Item # joined by "-", e.g. "104532-20" (one order can span several lines/items). */
  ref: string;
  po?: string;
}

/** One entry per cargo line: its Doc#-Item# reference, with the PO number to print beneath it. */
function orderEntries(stop: PdfStop): OrderEntry[] {
  if (stop.lineItems && stop.lineItems.length > 0) {
    const seen = new Set<string>();
    const entries: OrderEntry[] = [];
    for (const item of stop.lineItems) {
      const ref = lineReference(item) || "—";
      const key = `${ref}|${item.poNumber ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({ ref, po: item.poNumber?.trim() || undefined });
    }
    return entries;
  }
  return [{ ref: stop.order?.orderId ?? "—" }];
}

/** Total quantity of glass pieces delivered at a stop. */
function totalQuantity(stop: PdfStop): string {
  if (stop.lineItems && stop.lineItems.length > 0) {
    const total = stop.lineItems.reduce((sum, i) => sum + (i.quantity || 0), 0);
    return String(total);
  }
  return stop.order ? String(stop.order.panelCount) : "—";
}

/** Short, small-print cargo description. */
function cargoSummary(stop: PdfStop): string {
  if (stop.lineItems && stop.lineItems.length > 0) {
    return stop.lineItems
      .map((item) => {
        const size = glassSize(item);
        return `${item.description} x${item.quantity}${size ? ` (${size.label.replace(/"/g, "")}${size.ratio ? `, ratio ${size.ratio}` : ""})` : ""}`;
      })
      .join("; ");
  }
  if (stop.order) return stop.order.glassType;
  return "—";
}

/** All notes written on this stop's cargo, one per line, tagged with the line they belong to. */
function notesSummary(stop: PdfStop): string {
  const notes: string[] = [];
  stop.lineItems?.forEach((item) => {
    if (item.note) {
      const tag = lineReference(item);
      notes.push(tag ? `${tag}: ${item.note}` : item.note);
    }
  });
  if (stop.order?.note) notes.push(`${stop.order.orderId}: ${stop.order.note}`);
  return notes.join("\n");
}

export interface RoutePdfInput {
  route: Route;
  /** Real road-following coordinates from the Directions API (falls back to straight stop line if unresolved). */
  routeCoordinates: Coordinate[];
  distanceKm: number;
  durationMin: number;
  mapboxToken: string;
}

export async function generateRoutePdf({
  route,
  routeCoordinates,
  distanceKm,
  durationMin,
  mapboxToken,
}: RoutePdfInput): Promise<void> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  // --- Header: logo + title ---------------------------------------------
  try {
    const logoDataUrl = await urlToDataUrl("/optima-logo.png");
    doc.addImage(logoDataUrl, "PNG", margin, 32, 70, 48);
  } catch {
    // Logo is a nice-to-have; a missing/unreachable asset shouldn't block the report.
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(28, 28, 26);
  doc.text(route.name, margin + 84, 55);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(120, 113, 108);
  doc.text(`${route.driverName} · ${route.truckId}`, margin + 84, 71);
  doc.text(`Generated ${new Date().toLocaleDateString()}`, pageWidth - margin, 40, { align: "right" });

  // --- Summary stats -------------------------------------------------------
  const statsY = 100;
  doc.setDrawColor(229, 229, 226);
  doc.line(margin, statsY, pageWidth - margin, statsY);

  const stats: [string, string][] = [
    ["Distance", formatDistance(Math.round(distanceKm))],
    ["Duration", formatDuration(durationMin)],
    ["Stops", `${route.stops.filter((s) => !s.isDepot).length}`],
  ];
  const colWidth = (pageWidth - margin * 2) / stats.length;
  stats.forEach(([label, value], i) => {
    const x = margin + i * colWidth;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(160, 152, 144);
    doc.text(label.toUpperCase(), x, statsY + 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(28, 28, 26);
    doc.text(value, x, statsY + 38);
  });

  // --- Static map snapshot of the real resolved route -----------------------
  let mapBottomY = statsY + 56;
  if (routeCoordinates.length >= 2 && mapboxToken) {
    try {
      const mapUrl = buildStaticMapUrl(routeCoordinates, route.color, mapboxToken);
      const mapDataUrl = await urlToDataUrl(mapUrl);
      const mapWidth = pageWidth - margin * 2;
      const mapHeight = mapWidth * (500 / 900);
      doc.addImage(mapDataUrl, "PNG", margin, mapBottomY, mapWidth, mapHeight);
      mapBottomY += mapHeight + 20;
    } catch {
      // If the static map request fails (bad token, offline), the report still ships without it.
    }
  }

  // --- Stop-by-stop table ----------------------------------------------------
  addStopTable(doc, mapBottomY, route, margin);

  doc.save(`${route.name.replace(/\s+/g, "-")}-report.pdf`);
}

/** Draws the stop-by-stop table. Exported separately so it can be tested without a browser. */
export function addStopTable(doc: jsPDF, startY: number, route: Route, margin: number): void {
  const sortedStops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
  const ORDER_COL = 3;
  const REF_SIZE = 9;
  const PO_SIZE = 6.5;

  autoTable(doc, {
    startY,
    head: [["#", "Stop / Address", "ETA", "Order # / PO", "Total qty", "Cargo", "Notes"]],
    body: sortedStops.map((stop) => [
      stop.isDepot ? "D" : String(stop.sequence),
      `${stop.label || `${stop.city}, ${stop.region}`}\n${stop.address}`,
      formatETA(stop.etaISO),
      "",
      totalQuantity(stop),
      cargoSummary(stop),
      notesSummary(stop),
    ]),
    headStyles: { fillColor: [44, 128, 52], textColor: 255, fontStyle: "bold" },
    styles: { fontSize: 8, cellPadding: 5, textColor: [40, 40, 38], valign: "top" },
    alternateRowStyles: { fillColor: [247, 247, 245] },
    columnStyles: {
      0: { cellWidth: 18 },
      1: { cellWidth: 112 },
      2: { cellWidth: 44 },
      3: { cellWidth: 84, fontSize: REF_SIZE },
      4: { cellWidth: 34, fontStyle: "bold", halign: "center" },
      5: { cellWidth: 96, fontSize: 6, textColor: [140, 134, 128] }, // cargo: deliberately small print
      6: { cellWidth: "auto", fontSize: 7, textColor: [146, 64, 14] }, // notes: amber so problems stand out
    },
    // Order column: reserve one text line per reference (+1 per PO), then draw it ourselves so the
    // Doc#-Item# can be bold and the PO number sits small underneath it.
    didParseCell: (data) => {
      if (data.section !== "body" || data.column.index !== ORDER_COL) return;
      const entries = orderEntries(sortedStops[data.row.index]);
      (data.cell as unknown as { orderEntries: OrderEntry[] }).orderEntries = entries;
      data.cell.text = entries.flatMap((e) => (e.po ? ["", ""] : [""]));
    },
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== ORDER_COL) return;
      const entries = (data.cell as unknown as { orderEntries?: OrderEntry[] }).orderEntries;
      if (!entries) return;
      let y = data.cell.y + 5;
      const x = data.cell.x + 5;
      for (const entry of entries) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(REF_SIZE);
        doc.setTextColor(28, 28, 26);
        doc.text(entry.ref, x, y, { baseline: "top" });
        y += REF_SIZE * 1.15;
        if (entry.po) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(PO_SIZE);
          doc.setTextColor(120, 113, 108);
          doc.text(`PO ${entry.po}`, x, y + 1, { baseline: "top" });
          y += REF_SIZE * 1.15;
        }
      }
    },
    margin: { left: margin, right: margin },
  });
}
