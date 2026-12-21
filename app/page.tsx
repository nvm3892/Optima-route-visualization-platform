"use client";

import { useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPinned, Clock, Route as RouteIcon, Upload, X, Loader2 } from "lucide-react";
import { useRoutes } from "@/context/RoutesContext";
import { formatDistance, formatDuration } from "@/lib/utils";

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { routes, setActiveRouteId, removeRoute, importCsvFiles, isImporting, resolvedByRoute } = useRoutes();

  function openRoute(routeId: string) {
    setActiveRouteId(routeId);
    router.push("/route");
  }

  return (
    <main className="flex h-screen w-screen flex-col overflow-y-auto bg-surface-50">
      <header className="flex items-center justify-between border-b border-panel-border bg-white px-6 py-3 sm:px-10">
        <Image src="/optima-logo.png" alt="Optima" width={92} height={64} className="h-10 w-auto" priority />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={isImporting}
          className="flex items-center gap-1.5 rounded-lg border border-panel-border px-3 py-1.5 text-xs font-medium text-surface-900/60 transition-colors hover:border-brand-300 hover:text-brand-700 disabled:opacity-50"
        >
          {isImporting ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
          Import CSV
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) importCsvFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </header>

      <div className="mx-auto w-full max-w-4xl flex-1 px-6 py-10 sm:px-10">
        <div className="flex items-baseline justify-between">
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight text-surface-900">Today's Routes</h1>
          <span className="text-sm text-surface-900/40">
            {routes.length} trucker{routes.length === 1 ? "" : "s"} on the road
          </span>
        </div>
        <p className="mt-1.5 text-sm text-surface-900/50">
          Every assigned route, one map. Drop in a CSV to add another trucker.
        </p>

        {isImporting && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-panel-border bg-panel-light px-3 py-2 text-xs text-surface-900/50">
            <Loader2 size={13} className="animate-spin" />
            Locating addresses and building the route…
          </div>
        )}

        <div className="mt-7 space-y-3">
          {routes.map((route) => {
            const resolved = resolvedByRoute[route.id];
            const distanceKm = resolved?.distanceKm ?? route.totalDistanceKm;
            const durationMin = resolved?.durationMin ?? route.totalDurationMin;
            const stopCount = route.stops.filter((s) => !s.isDepot).length;
            const completedCount = route.stops.filter((s) => !s.isDepot && s.status === "completed").length;

            return (
              <div
                key={route.id}
                role="button"
                tabIndex={0}
                onClick={() => openRoute(route.id)}
                onKeyDown={(e) => e.key === "Enter" && openRoute(route.id)}
                className="group flex cursor-pointer items-center gap-4 rounded-2xl border border-panel-border bg-white p-4 shadow-panel transition-colors hover:border-brand-300 sm:p-5"
              >
                <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: route.color }} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-surface-900">{route.driverName}</p>
                    <span className="shrink-0 text-xs text-surface-900/35">{route.truckId}</span>
                  </div>
                  <p className="truncate text-xs text-surface-900/50">{route.name}</p>
                </div>

                <div className="hidden shrink-0 items-center gap-5 sm:flex">
                  <MiniStat icon={<RouteIcon size={12} />} value={formatDistance(Math.round(distanceKm))} />
                  <MiniStat icon={<Clock size={12} />} value={formatDuration(durationMin)} />
                  <MiniStat icon={<MapPinned size={12} />} value={`${completedCount}/${stopCount}`} />
                </div>

                {(
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeRoute(route.id);
                    }}
                    title="Remove this route"
                    className="shrink-0 rounded-full p-1.5 text-surface-900/30 hover:bg-panel-light hover:text-surface-900/60"
                  >
                    <X size={14} />
                  </button>
                )}

                <ArrowRight
                  size={16}
                  className="shrink-0 text-surface-900/25 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                />
              </div>
            );
          })}
        </div>
      </div>

      <footer className="border-t border-panel-border px-6 py-4 text-center text-[11px] text-surface-900/35 sm:px-10">
        Built by Optima &middot; 30 years optimizing glass, now optimizing your route.
      </footer>
    </main>
  );
}

function MiniStat({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-surface-900/55">
      {icon}
      {value}
    </span>
  );
}
