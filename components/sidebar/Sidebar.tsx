"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen, ArrowLeft, Upload, X, Loader2 } from "lucide-react";
import { Route, Stop, Coordinate } from "@/types/route";
import { cn } from "@/lib/utils";
import RouteSummary from "./RouteSummary";
import StopList from "./StopList";
import OrderDetailsDrawer from "./OrderDetailsDrawer";
import AddStopModal from "./AddStopModal";

interface SidebarProps {
  routes: Route[];
  activeRouteId: string;
  onSetActiveRoute: (routeId: string) => void;
  onRemoveRoute: (routeId: string) => void;
  onImportCsv: (files: FileList) => void;
  isImporting: boolean;
  isOpen: boolean;
  onToggleOpen: () => void;
  selectedStopId: string | null;
  onSelectStop: (stopId: string | null) => void;
  onReorderStops: (routeId: string, stops: Stop[]) => void;
  onRemoveStop: (routeId: string, stopId: string) => void;
  liveDistanceKm?: number;
  liveDurationMin?: number;
  liveCoordinates?: Coordinate[];
}

export default function Sidebar({
  routes,
  activeRouteId,
  onSetActiveRoute,
  onRemoveRoute,
  onImportCsv,
  isImporting,
  isOpen,
  onToggleOpen,
  selectedStopId,
  onSelectStop,
  onReorderStops,
  onRemoveStop,
  liveDistanceKm,
  liveDurationMin,
  liveCoordinates,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isAddStopOpen, setIsAddStopOpen] = useState(false);
  const activeRoute = routes.find((r) => r.id === activeRouteId) ?? routes[0];
  const selectedStop = activeRoute?.stops.find((s) => s.id === selectedStopId) ?? null;

  return (
    <aside
      className={cn(
        "relative z-30 flex h-full flex-col border-r border-panel-border bg-white transition-[width] duration-300 ease-in-out",
        isOpen ? "w-[340px]" : "w-[64px]"
      )}
    >
      <div className="flex items-center justify-between border-b border-panel-border p-3">
        {isOpen && (
          <Link href="/" className="flex items-center px-1">
            <Image src="/optima-logo.png" alt="Optima" width={92} height={64} className="h-8 w-auto" />
          </Link>
        )}
        <button
          onClick={onToggleOpen}
          className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-surface-900/40 hover:bg-panel-light hover:text-surface-900"
          title={isOpen ? "Collapse sidebar" : "Expand sidebar"}
        >
          {isOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
        </button>
      </div>

      {isOpen ? (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <Link
            href="/"
            className="flex items-center gap-1.5 px-4 pt-3 text-xs font-medium text-surface-900/45 hover:text-brand-700"
          >
            <ArrowLeft size={12} />
            Back to orders
          </Link>

          {/* Route switcher — one chip per loaded route (mock + any CSV imports), each tinted with that route's color */}
          <div className="flex items-center gap-1.5 overflow-x-auto px-4 py-3">
            {routes.map((route) => (
              <button
                key={route.id}
                onClick={() => onSetActiveRoute(route.id)}
                className={cn(
                  "group flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  route.id === activeRouteId
                    ? "border-transparent text-white"
                    : "border-panel-border text-surface-900/60 hover:bg-panel-light"
                )}
                style={route.id === activeRouteId ? { backgroundColor: route.color } : undefined}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: route.id === activeRouteId ? "#ffffff" : route.color }}
                />
                <span className="max-w-[110px] truncate">{route.driverName.split(" ")[0]}</span>
                {(
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveRoute(route.id);
                    }}
                    className="ml-0.5 rounded-full p-0.5 opacity-60 hover:opacity-100"
                    title="Remove this route"
                  >
                    <X size={10} />
                  </span>
                )}
              </button>
            ))}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
              title="Import route(s) from CSV"
              className="flex shrink-0 items-center gap-1 rounded-full border border-dashed border-panel-border px-2.5 py-1 text-xs font-medium text-surface-900/50 hover:border-brand-300 hover:text-brand-700 disabled:opacity-50"
            >
              {isImporting ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
              CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) onImportCsv(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {isImporting && (
            <p className="px-4 pb-2 text-[11px] text-surface-900/40">Locating addresses on the map…</p>
          )}

          {activeRoute && (
            <>
              <RouteSummary
                route={activeRoute}
                liveDistanceKm={liveDistanceKm}
                liveDurationMin={liveDurationMin}
                liveCoordinates={liveCoordinates}
              />
              <StopList
                stops={activeRoute.stops}
                routeColor={activeRoute.color}
                selectedStopId={selectedStopId}
                onSelectStop={onSelectStop}
                onReorderStops={(stops) => onReorderStops(activeRoute.id, stops)}
                onAddStop={() => setIsAddStopOpen(true)}
                onRemoveStop={(stopId) => {
                  if (selectedStopId === stopId) onSelectStop(null);
                  onRemoveStop(activeRoute.id, stopId);
                }}
              />
              <OrderDetailsDrawer
                stop={selectedStop}
                routeId={activeRoute.id}
                onClose={() => onSelectStop(null)}
                onRemove={(stopId) => {
                  onSelectStop(null);
                  onRemoveStop(activeRoute.id, stopId);
                }}
              />
              {isAddStopOpen && (
                <AddStopModal routeId={activeRoute.id} onClose={() => setIsAddStopOpen(false)} />
              )}
            </>
          )}
        </div>
      ) : (
        <CollapsedRouteRail routes={routes} activeRouteId={activeRouteId} onSetActiveRoute={onSetActiveRoute} />
      )}
    </aside>
  );
}

function CollapsedRouteRail({
  routes,
  activeRouteId,
  onSetActiveRoute,
}: {
  routes: Route[];
  activeRouteId: string;
  onSetActiveRoute: (routeId: string) => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center gap-2 overflow-y-auto py-3">
      {routes.map((route) => (
        <button
          key={route.id}
          onClick={() => onSetActiveRoute(route.id)}
          title={route.name}
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ring-2 ring-transparent transition-all",
            route.id === activeRouteId && "ring-brand-400 ring-offset-1"
          )}
          style={{ backgroundColor: route.color }}
        >
          {route.driverName.charAt(0)}
        </button>
      ))}
    </div>
  );
}
