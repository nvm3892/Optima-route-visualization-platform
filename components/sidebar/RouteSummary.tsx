"use client";

import { useState } from "react";
import { Route as RouteIcon, Clock, MapPinned, FileDown, Loader2, Sparkles } from "lucide-react";
import { Route, Coordinate } from "@/types/route";
import { formatDistance, formatDuration } from "@/lib/utils";
import { generateRoutePdf } from "@/lib/pdfReport";
import { useRoutes } from "@/context/RoutesContext";

interface RouteSummaryProps {
  route: Route;
  /** Live totals from the Directions API, once resolved — falls back to route's own values. */
  liveDistanceKm?: number;
  liveDurationMin?: number;
  liveCoordinates?: Coordinate[];
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

export default function RouteSummary({ route, liveDistanceKm, liveDurationMin, liveCoordinates }: RouteSummaryProps) {
  const [isExporting, setIsExporting] = useState(false);
  const { optimizationByRoute, reoptimizeRoute, isOptimizing } = useRoutes();
  const optimization = optimizationByRoute[route.id];
  const stopCount = route.stops.filter((s) => !s.isDepot).length;
  const distanceKm = liveDistanceKm ?? route.totalDistanceKm;
  const durationMin = liveDurationMin ?? route.totalDurationMin;

  async function handleExportPdf() {
    setIsExporting(true);
    try {
      await generateRoutePdf({
        route,
        routeCoordinates: liveCoordinates ?? [],
        distanceKm,
        durationMin,
        mapboxToken: MAPBOX_TOKEN,
      });
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="border-b border-panel-border p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-surface-900">{route.name}</h2>
          <p className="truncate text-xs text-surface-900/50">
            {route.driverName} &middot; {route.truckId}
          </p>
        </div>
        <button
          onClick={handleExportPdf}
          disabled={isExporting}
          title="Export PDF report"
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-panel-border px-2.5 py-1.5 text-xs font-medium text-surface-900/60 transition-colors hover:bg-panel-light hover:text-surface-900 disabled:opacity-50"
        >
          {isExporting ? <Loader2 size={13} className="animate-spin" /> : <FileDown size={13} />}
          PDF
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <SummaryStat icon={<RouteIcon size={13} />} label="Distance" value={formatDistance(Math.round(distanceKm))} />
        <SummaryStat icon={<Clock size={13} />} label="Duration" value={formatDuration(durationMin)} />
        <SummaryStat icon={<MapPinned size={13} />} label="Stops" value={`${stopCount}`} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="min-w-0 text-[11px] leading-snug text-surface-900/45">
          {optimization
            ? optimization.changed
              ? `Fastest order found — saves about ${Math.max(1, Math.round(optimization.originalMin - optimization.optimizedMin))} min of driving.${optimization.estimated ? " (Estimated times)" : ""}`
              : `Already the fastest order.${optimization.estimated ? " (Estimated times)" : ""}`
            : "Sequence not optimized yet."}
        </p>
        <button
          onClick={() => reoptimizeRoute(route.id)}
          disabled={isOptimizing}
          title="Find the fastest stop order again (first stop stays the start)"
          className="flex shrink-0 items-center gap-1 rounded-lg border border-panel-border px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-50 disabled:opacity-50"
        >
          <Sparkles size={11} />
          Optimize
        </button>
      </div>
    </div>
  );
}

function SummaryStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-lg border border-panel-border bg-panel-light px-2.5 py-2">
      <div className="mb-1 flex items-center gap-1 text-surface-900/35">
        {icon}
        <span className="text-[10px] uppercase tracking-wide">{label}</span>
      </div>
      <p className="text-sm font-semibold text-surface-900">{value}</p>
    </div>
  );
}
