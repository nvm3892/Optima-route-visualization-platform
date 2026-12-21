"use client";

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { mockRoute } from "@/data/mockRoute";
import { parseRouteCsv } from "@/lib/csv";
import { geocodeAddress } from "@/lib/geocoding";
import { optimizeStops, type OptimizationInfo } from "@/lib/optimize";
import type { Route, Stop, Coordinate } from "@/types/route";

export interface ResolvedRouteInfo {
  distanceKm: number;
  durationMin: number;
  coordinates: Coordinate[];
}

export interface ManualStopInput {
  label: string;
  address: string;
  city: string;
  region: string;
  country: string;
  contactName?: string;
  contactPhone?: string;
  etaISO?: string;
  notes?: string;
}

export interface AddStopResult {
  success: boolean;
  warning?: string;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

interface RoutesContextValue {
  routes: Route[];
  activeRouteId: string;
  setActiveRouteId: (id: string) => void;
  importCsvFiles: (files: FileList) => void;
  isImporting: boolean;
  removeRoute: (id: string) => void;
  reorderStops: (routeId: string, stops: Stop[]) => void;
  removeStop: (routeId: string, stopId: string) => void;
  /** Saves a note on one cargo line of a stop (or on the single mock order with index "order"). Empty string clears it. */
  setCargoNote: (routeId: string, stopId: string, target: number | "order", note: string) => void;
  /** Re-runs the fastest-sequence search on a route (first stop stays fixed). */
  reoptimizeRoute: (routeId: string) => Promise<void>;
  isOptimizing: boolean;
  optimizationByRoute: Record<string, OptimizationInfo>;
  addManualStop: (routeId: string, input: ManualStopInput) => Promise<AddStopResult>;
  isAddingStop: boolean;
  resolvedByRoute: Record<string, ResolvedRouteInfo>;
  setResolvedForRoute: (routeId: string, info: ResolvedRouteInfo) => void;
  csvWarnings: string[];
  clearCsvWarnings: () => void;
}

const RoutesContext = createContext<RoutesContextValue | null>(null);

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

export function RoutesProvider({ children }: { children: ReactNode }) {
  const [routes, setRoutes] = useState<Route[]>([mockRoute]);
  const [activeRouteId, setActiveRouteId] = useState(mockRoute.id);
  const [resolvedByRoute, setResolvedByRoute] = useState<Record<string, ResolvedRouteInfo>>({});
  const [csvWarnings, setCsvWarnings] = useState<string[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isAddingStop, setIsAddingStop] = useState(false);
  // Start "optimizing" when a token exists so the very first paint (server and client alike)
  // shows the loading screen instead of an unoptimized route that then jumps.
  const [isOptimizing, setIsOptimizing] = useState(MAPBOX_TOKEN !== "");
  const [optimizationByRoute, setOptimizationByRoute] = useState<Record<string, OptimizationInfo>>({});
  const didInitialOptimize = useRef(false);

  // Optimize the built-in demo route once, before anything is shown.
  useEffect(() => {
    if (didInitialOptimize.current) return;
    didInitialOptimize.current = true;
    if (!MAPBOX_TOKEN) return;
    (async () => {
      try {
        const { stops, info } = await optimizeStops(mockRoute.stops, MAPBOX_TOKEN);
        setRoutes((prev) => prev.map((r) => (r.id === mockRoute.id ? { ...r, stops } : r)));
        setOptimizationByRoute((prev) => ({ ...prev, [mockRoute.id]: info }));
      } finally {
        setIsOptimizing(false);
      }
    })();
  }, []);

  async function importCsvFiles(files: FileList) {
    setIsImporting(true);
    const fileArray = Array.from(files);
    try {
      // Sequential, not parallel — geocoding is rate-limited per token, and
      // route indices (for color assignment) need to increment predictably.
      for (let i = 0; i < fileArray.length; i++) {
        const file = fileArray[i];
        const text = await readFileAsText(file);
        const { route, warnings } = await parseRouteCsv(text, file.name, routes.length + i, MAPBOX_TOKEN);
        if (warnings.length > 0) setCsvWarnings((prev) => [...prev, ...warnings]);
        if (route) {
          // Find the fastest order BEFORE the route is shown (first stop stays the start).
          setIsOptimizing(true);
          let finalRoute = route;
          try {
            const { stops, info } = await optimizeStops(route.stops, MAPBOX_TOKEN);
            finalRoute = { ...route, stops };
            setOptimizationByRoute((prev) => ({ ...prev, [route.id]: info }));
          } finally {
            setIsOptimizing(false);
          }
          setRoutes((prev) => [...prev, finalRoute]);
          setActiveRouteId(route.id);
        }
      }
    } finally {
      setIsImporting(false);
    }
  }

  function removeRoute(id: string) {
    const remaining = routes.filter((r) => r.id !== id);
    setRoutes(remaining);
    if (activeRouteId === id) setActiveRouteId(remaining[0]?.id ?? "");
  }

  /** Deletes one stop and renumbers the remaining delivery stops 1..N. */
  function removeStop(routeId: string, stopId: string) {
    setRoutes((prev) =>
      prev.map((r) => {
        if (r.id !== routeId) return r;
        const kept = r.stops.filter((s) => s.id !== stopId);
        const depot = kept.filter((s) => s.isDepot);
        const deliveries = kept
          .filter((s) => !s.isDepot)
          .sort((a, b) => a.sequence - b.sequence)
          .map((s, i) => ({ ...s, sequence: i + 1 }));
        return { ...r, stops: [...depot, ...deliveries] };
      })
    );
  }

  function reorderStops(routeId: string, stops: Stop[]) {
    setRoutes((prev) => prev.map((r) => (r.id === routeId ? { ...r, stops } : r)));
  }

  /**
   * Adds one stop by hand — for exactly the case of "I forgot this one in
   * the CSV and don't want to touch the file/re-import." Geocodes the typed
   * address the same way a CSV import does, so it lands on the map in the
   * right place, then appends it at the end of the sequence (drag it into
   * position afterward if it doesn't belong last).
   */
  async function addManualStop(routeId: string, input: ManualStopInput): Promise<AddStopResult> {
    setIsAddingStop(true);
    try {
      const query = [input.address, input.city, input.region, input.country].filter(Boolean).join(", ");
      const location = await geocodeAddress(query, MAPBOX_TOKEN);
      if (!location) {
        return { success: false, warning: `Couldn't locate "${query}" on the map — check the address and try again.` };
      }

      let added = false;
      setRoutes((prev) =>
        prev.map((r) => {
          if (r.id !== routeId) return r;
          const maxSequence = Math.max(0, ...r.stops.filter((s) => !s.isDepot).map((s) => s.sequence));
          const newStop: Stop = {
            id: `manual-${Date.now()}`,
            sequence: maxSequence + 1,
            isDepot: false,
            label: input.label || input.address,
            address: input.address,
            city: input.city,
            region: input.region,
            country: input.country,
            lat: location.lat,
            lng: location.lng,
            etaISO: input.etaISO || new Date().toISOString(),
            status: "pending",
            contactName: input.contactName,
            contactPhone: input.contactPhone,
            lineItems: input.notes
              ? [{ description: input.notes, quantity: 1 }]
              : undefined,
          };
          added = true;
          return { ...r, stops: [...r.stops, newStop] };
        })
      );

      return { success: added };
    } finally {
      setIsAddingStop(false);
    }
  }

  function setCargoNote(routeId: string, stopId: string, target: number | "order", note: string) {
    const cleaned = note.trim() === "" ? undefined : note.trim();
    setRoutes((prev) =>
      prev.map((r) => {
        if (r.id !== routeId) return r;
        return {
          ...r,
          stops: r.stops.map((s) => {
            if (s.id !== stopId) return s;
            if (target === "order") return s.order ? { ...s, order: { ...s.order, note: cleaned } } : s;
            if (!s.lineItems) return s;
            return { ...s, lineItems: s.lineItems.map((item, i) => (i === target ? { ...item, note: cleaned } : item)) };
          }),
        };
      })
    );
  }

  async function reoptimizeRoute(routeId: string) {
    const route = routes.find((r) => r.id === routeId);
    if (!route) return;
    setIsOptimizing(true);
    try {
      const { stops, info } = await optimizeStops(route.stops, MAPBOX_TOKEN);
      setRoutes((prev) => prev.map((r) => (r.id === routeId ? { ...r, stops } : r)));
      setOptimizationByRoute((prev) => ({ ...prev, [routeId]: info }));
    } finally {
      setIsOptimizing(false);
    }
  }

  function setResolvedForRoute(routeId: string, info: ResolvedRouteInfo) {
    setResolvedByRoute((prev) => ({ ...prev, [routeId]: info }));
  }

  return (
    <RoutesContext.Provider
      value={{
        routes,
        activeRouteId,
        setActiveRouteId,
        importCsvFiles,
        isImporting,
        removeRoute,
        reorderStops,
        removeStop,
        setCargoNote,
        reoptimizeRoute,
        isOptimizing,
        optimizationByRoute,
        addManualStop,
        isAddingStop,
        resolvedByRoute,
        setResolvedForRoute,
        csvWarnings,
        clearCsvWarnings: () => setCsvWarnings([]),
      }}
    >
      {children}
    </RoutesContext.Provider>
  );
}

export function useRoutes(): RoutesContextValue {
  const ctx = useContext(RoutesContext);
  if (!ctx) throw new Error("useRoutes must be used within a RoutesProvider");
  return ctx;
}
