"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import Sidebar from "@/components/sidebar/Sidebar";
import { useRoutes } from "@/context/RoutesContext";

// Mapbox GL touches `window`/WebGL directly, so the map must be client-only
// and excluded from SSR — otherwise `next build` fails trying to prerender it.
const MapView = dynamic(() => import("@/components/map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-surface-100 text-sm text-surface-900/40">
      Initializing map…
    </div>
  ),
});

export default function RoutePage() {
  const {
    routes,
    activeRouteId,
    setActiveRouteId,
    importCsvFiles,
    isImporting,
    removeRoute,
    reorderStops,
    removeStop,
    resolvedByRoute,
    setResolvedForRoute,
    csvWarnings,
    clearCsvWarnings,
  } = useRoutes();

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);

  const activeResolved = resolvedByRoute[activeRouteId];

  return (
    <main className="flex h-screen w-screen overflow-hidden bg-surface-100">
      <Sidebar
        routes={routes}
        activeRouteId={activeRouteId}
        onSetActiveRoute={setActiveRouteId}
        onRemoveRoute={removeRoute}
        onImportCsv={importCsvFiles}
        isImporting={isImporting}
        isOpen={sidebarOpen}
        onToggleOpen={() => setSidebarOpen((v) => !v)}
        selectedStopId={selectedStopId}
        onSelectStop={setSelectedStopId}
        onReorderStops={reorderStops}
        onRemoveStop={removeStop}
        liveDistanceKm={activeResolved?.distanceKm}
        liveDurationMin={activeResolved?.durationMin}
        liveCoordinates={activeResolved?.coordinates}
      />
      <div className="relative flex-1">
        <MapView
          routes={routes}
          activeRouteId={activeRouteId}
          selectedStopId={selectedStopId}
          onSelectStop={(routeId, stopId) => {
            setActiveRouteId(routeId);
            setSelectedStopId(stopId);
          }}
          onRouteResolved={setResolvedForRoute}
        />

        {csvWarnings.length > 0 && (
          <div className="absolute right-4 top-4 z-20 w-80 rounded-xl border border-amber-300 bg-amber-50 p-3 shadow-panel">
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-xs font-semibold text-amber-800">CSV import notes</p>
              <button onClick={clearCsvWarnings} className="text-amber-700/60 hover:text-amber-900">
                <X size={13} />
              </button>
            </div>
            <ul className="space-y-1 text-xs text-amber-800">
              {csvWarnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}
