"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { Route, Coordinate } from "@/types/route";
import { stopsToCoordinates } from "@/types/route";
import type { ResolvedRouteInfo } from "@/context/RoutesContext";
import {
  MAPBOX_LIGHT_STYLE,
  DEFAULT_CENTER,
  DEFAULT_ZOOM,
  DEFAULT_PITCH,
  DEFAULT_BEARING,
  LAYER_ROUTE_ARROWS,
  SOURCE_TERRAIN,
  LAYER_3D_BUILDINGS,
} from "@/lib/mapConfig";
import { fetchDrivingRoute } from "@/lib/directions";
import { useTruckSimulation } from "@/hooks/useTruckSimulation";
import MapControls from "./MapControls";
import TruckMarkerLayer from "./TruckMarker";
import SimulationPanel from "./SimulationPanel";

interface MapViewProps {
  routes: Route[];
  activeRouteId: string;
  selectedStopId: string | null;
  onSelectStop: (routeId: string, stopId: string | null) => void;
  onRouteResolved?: (routeId: string, info: ResolvedRouteInfo) => void;
}

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? "";

function sourceId(routeId: string) {
  return `route-line-${routeId}`;
}
function casingLayerId(routeId: string) {
  return `route-line-casing-${routeId}`;
}
function coreLayerId(routeId: string) {
  return `route-line-core-${routeId}`;
}
function arrowLayerId(routeId: string) {
  return `${LAYER_ROUTE_ARROWS}-${routeId}`;
}
function markerKey(routeId: string, stopId: string) {
  return `${routeId}:${stopId}`;
}

export default function MapView({ routes, activeRouteId, selectedStopId, onSelectStop, onRouteResolved }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Record<string, mapboxgl.Marker>>({});
  const resolvedKeyRef = useRef<Record<string, string>>({}); // routeId -> last-fetched coordinate signature

  const [isStyleLoaded, setIsStyleLoaded] = useState(false);
  const [terrainEnabled, setTerrainEnabled] = useState(false);
  const [buildingsEnabled, setBuildingsEnabled] = useState(true);
  const [tokenMissing, setTokenMissing] = useState(false);
  const [resolvedCoords, setResolvedCoords] = useState<Record<string, Coordinate[]>>({});
  const [routeErrors, setRouteErrors] = useState<Record<string, boolean>>({});

  // --- Resolve real road-following geometry for every loaded route ----------
  // Each route is fetched independently and keyed by its own id, so N routes
  // from N different CSV uploads each get their own accurate driving path.
  useEffect(() => {
    if (!MAPBOX_TOKEN) return;
    let cancelled = false;

    routes.forEach((route) => {
      const coords = stopsToCoordinates(route.stops);
      const signature = JSON.stringify(coords);
      if (coords.length < 2 || resolvedKeyRef.current[route.id] === signature) return;
      resolvedKeyRef.current[route.id] = signature;

      fetchDrivingRoute(coords, MAPBOX_TOKEN)
        .then((result) => {
          if (cancelled) return;
          if (result) {
            setResolvedCoords((prev) => ({ ...prev, [route.id]: result.coordinates }));
            setRouteErrors((prev) => ({ ...prev, [route.id]: false }));
            onRouteResolved?.(route.id, {
              distanceKm: result.distanceKm,
              durationMin: result.durationMin,
              coordinates: result.coordinates,
            });
          } else {
            setResolvedCoords((prev) => ({ ...prev, [route.id]: coords }));
            setRouteErrors((prev) => ({ ...prev, [route.id]: true }));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResolvedCoords((prev) => ({ ...prev, [route.id]: coords }));
            setRouteErrors((prev) => ({ ...prev, [route.id]: true }));
          }
        });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(routes.map((r) => ({ id: r.id, coords: stopsToCoordinates(r.stops) })))]);

  const activeRoute = routes.find((r) => r.id === activeRouteId) ?? routes[0];
  const activeCoords = activeRoute ? resolvedCoords[activeRoute.id] ?? [] : [];
  const simulation = useTruckSimulation({ coordinates: activeCoords });

  // --- Map initialization (runs once) ---------------------------------------
  useEffect(() => {
    if (!containerRef.current) return;

    if (!MAPBOX_TOKEN) {
      setTokenMissing(true);
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAPBOX_LIGHT_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch: DEFAULT_PITCH,
      bearing: DEFAULT_BEARING,
      antialias: true,
      projection: "mercator",
    });

    mapRef.current = map;

    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), "top-right");
    map.addControl(new mapboxgl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("style.load", () => {
      setIsStyleLoaded(true);
    });

    // Mapbox GL renders into a fixed-size internal canvas buffer that it does
    // NOT automatically keep in sync with its container's actual size. When
    // the sidebar collapses/expands (a CSS width transition on a sibling
    // element), the container resizes but Mapbox has no idea — leaving a
    // stale, blank canvas area until something explicitly calls map.resize().
    // Deferring to the next animation frame avoids the browser's
    // "ResizeObserver loop completed with undelivered notifications" error,
    // which Next.js's dev overlay otherwise surfaces as a full-screen crash.
    let resizeFrame: number | null = null;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeFrame != null) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        mapRef.current?.resize();
      });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      if (resizeFrame != null) cancelAnimationFrame(resizeFrame);
      resizeObserver.disconnect();
      Object.values(markersRef.current).forEach((m) => m.remove());
      markersRef.current = {};
      map.remove();
      mapRef.current = null;
      setIsStyleLoaded(false);
    };
  }, []);

  // --- Terrain + 3D buildings setup (once style is ready) -------------------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;

    if (!map.getSource(SOURCE_TERRAIN)) {
      map.addSource(SOURCE_TERRAIN, {
        type: "raster-dem",
        url: "mapbox://mapbox.mapbox-terrain-dem-v1",
        tileSize: 512,
        maxzoom: 14,
      });
    }

    if (!map.getLayer(LAYER_3D_BUILDINGS)) {
      const layers = map.getStyle()?.layers ?? [];
      const labelLayerId = layers.find(
        (l) => l.type === "symbol" && (l.layout as any)?.["text-field"]
      )?.id;

      map.addLayer(
        {
          id: LAYER_3D_BUILDINGS,
          source: "composite",
          "source-layer": "building",
          filter: ["==", "extrude", "true"],
          type: "fill-extrusion",
          minzoom: 12,
          paint: {
            "fill-extrusion-color": "#e7e5e2",
            "fill-extrusion-height": ["get", "height"],
            "fill-extrusion-base": ["get", "min_height"],
            "fill-extrusion-opacity": 0.7,
          },
        },
        labelLayerId
      );
    }
  }, [isStyleLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;
    map.setTerrain(terrainEnabled ? { source: SOURCE_TERRAIN, exaggeration: 1.3 } : null);
  }, [terrainEnabled, isStyleLoaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded || !map.getLayer(LAYER_3D_BUILDINGS)) return;
    map.setLayoutProperty(LAYER_3D_BUILDINGS, "visibility", buildingsEnabled ? "visible" : "none");
  }, [buildingsEnabled, isStyleLoaded]);

  // Shared neutral direction-arrow icon (one image reused across every
  // route's line, regardless of that route's color) — drawn on a canvas at
  // runtime so no extra image asset is required.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded || map.hasImage("arrow-head")) return;

    const size = 24;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#57534e";
    ctx.beginPath();
    ctx.moveTo(size * 0.15, size * 0.25);
    ctx.lineTo(size * 0.85, size * 0.5);
    ctx.lineTo(size * 0.15, size * 0.75);
    ctx.closePath();
    ctx.fill();

    const imageData = ctx.getImageData(0, 0, size, size);
    map.addImage("arrow-head", { width: size, height: size, data: imageData.data }, { sdf: false });
  }, [isStyleLoaded]);

  // --- One line (casing + core) per loaded route, each in its own color -----
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;

    const activeIds = new Set(routes.map((r) => r.id));

    Object.keys(resolvedKeyRef.current).forEach((routeId) => {
      if (activeIds.has(routeId)) return;
      [arrowLayerId(routeId), coreLayerId(routeId), casingLayerId(routeId)].forEach((id) => {
        if (map.getLayer(id)) map.removeLayer(id);
      });
      if (map.getSource(sourceId(routeId))) map.removeSource(sourceId(routeId));
      delete resolvedKeyRef.current[routeId];
    });

    routes.forEach((route) => {
      const coords = resolvedCoords[route.id] ?? stopsToCoordinates(route.stops);
      if (coords.length < 2) return;

      const geojson: GeoJSON.Feature<GeoJSON.LineString> = {
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: coords },
      };

      const existing = map.getSource(sourceId(route.id)) as mapboxgl.GeoJSONSource | undefined;
      if (existing) {
        existing.setData(geojson);
        return;
      }

      map.addSource(sourceId(route.id), { type: "geojson", data: geojson });

      map.addLayer({
        id: casingLayerId(route.id),
        type: "line",
        source: sourceId(route.id),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#ffffff", "line-width": 7, "line-opacity": 0.9 },
      });

      map.addLayer({
        id: coreLayerId(route.id),
        type: "line",
        source: sourceId(route.id),
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": route.color, "line-width": 3.5, "line-opacity": 0.95 },
      });

      map.addLayer({
        id: arrowLayerId(route.id),
        type: "symbol",
        source: sourceId(route.id),
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 90,
          "icon-image": "arrow-head",
          "icon-size": 0.65,
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
        },
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStyleLoaded, JSON.stringify(routes.map((r) => r.id)), JSON.stringify(resolvedCoords)]);

  // --- Numbered stop markers, one set per route, colored per-route ----------
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded) return;

    const validKeys = new Set(
      routes.flatMap((route) => route.stops.map((stop) => markerKey(route.id, stop.id)))
    );
    Object.keys(markersRef.current).forEach((key) => {
      if (!validKeys.has(key)) {
        markersRef.current[key].remove();
        delete markersRef.current[key];
      }
    });

    routes.forEach((route) => {
      route.stops.forEach((stop) => {
        const key = markerKey(route.id, stop.id);
        const isSelected = stop.id === selectedStopId && route.id === activeRouteId;
        const el = document.createElement("div");
        el.className = "map-marker";
        el.innerHTML = `
          <div class="map-marker-pulse" style="background:${route.color}"></div>
          <div class="map-marker-pin ${isSelected ? "map-marker-pin--selected" : ""}" style="background:${route.color}">
            ${stop.isDepot ? "D" : stop.sequence}
          </div>
        `;

        if (markersRef.current[key]) {
          const marker = markersRef.current[key];
          marker.setLngLat([stop.lng, stop.lat]);
          marker.getElement().innerHTML = el.innerHTML;
          marker.getElement().onclick = (e) => {
            e.stopPropagation();
            onSelectStop(route.id, stop.id);
          };
        } else {
          el.addEventListener("click", (e) => {
            e.stopPropagation();
            onSelectStop(route.id, stop.id);
          });
          markersRef.current[key] = new mapboxgl.Marker({ element: el })
            .setLngLat([stop.lng, stop.lat])
            .addTo(map);
        }
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStyleLoaded, JSON.stringify(routes.map((r) => ({ id: r.id, color: r.color, stops: r.stops.map((s) => s.id) }))), selectedStopId, activeRouteId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isStyleLoaded || !selectedStopId || !activeRoute) return;
    const stop = activeRoute.stops.find((s) => s.id === selectedStopId);
    if (!stop) return;
    map.flyTo({
      center: [stop.lng, stop.lat],
      zoom: Math.max(map.getZoom(), 9),
      pitch: 50,
      duration: 1200,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStopId, isStyleLoaded]);

  const resetView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch: DEFAULT_PITCH,
      bearing: DEFAULT_BEARING,
      duration: 1400,
    });
  }, []);

  if (tokenMissing) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-surface-100 p-8 text-center">
        <div className="max-w-md space-y-3 rounded-xl border border-panel-border bg-white p-6 shadow-panel">
          <p className="text-sm font-medium text-surface-900">Mapbox access token missing</p>
          <p className="text-sm text-surface-900/60">
            Add <code className="rounded bg-surface-100 px-1.5 py-0.5 text-brand-700">NEXT_PUBLIC_MAPBOX_TOKEN</code>{" "}
            to <code className="rounded bg-surface-100 px-1.5 py-0.5 text-brand-700">.env.local</code> and restart
            the dev server. See the README for setup steps.
          </p>
        </div>
      </div>
    );
  }

  const anyRouteError = Object.values(routeErrors).some(Boolean);

  return (
    <div className="relative h-full w-full">
      {/* Outer wrapper stays absolutely positioned and full-size regardless of
          what mapbox-gl.css does to the inner element. Mapbox GL JS adds its
          own `.mapboxgl-map` class (position: relative) to whatever container
          we pass it, which would otherwise collapse a Tailwind `absolute
          inset-0` element's height to 0. */}
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      <MapControls
        terrainEnabled={terrainEnabled}
        buildingsEnabled={buildingsEnabled}
        onToggleTerrain={() => setTerrainEnabled((v) => !v)}
        onToggleBuildings={() => setBuildingsEnabled((v) => !v)}
        onResetView={resetView}
      />

      {mapRef.current && simulation.position && isStyleLoaded && activeRoute && (
        <TruckMarkerLayer map={mapRef.current} position={simulation.position} visible color={activeRoute.color} />
      )}

      {activeCoords.length >= 2 && (
        <SimulationPanel
          isPlaying={simulation.isPlaying}
          onToggle={simulation.toggle}
          onReset={simulation.reset}
          position={simulation.position}
          totalDistanceKm={simulation.totalDistanceKm}
          speedMultiplier={simulation.speedMultiplier}
          availableSpeeds={simulation.availableSpeeds}
          onChangeSpeed={simulation.setSpeedMultiplier}
        />
      )}

      {anyRouteError && (
        <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 shadow-panel">
          Couldn't reach the Directions API for one or more routes — showing a straight-line fallback.
        </div>
      )}

      {!isStyleLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-surface-100">
          <div className="flex items-center gap-3 text-sm text-surface-900/50">
            <span className="h-2 w-2 animate-ping rounded-full bg-brand-500" />
            Loading map…
          </div>
        </div>
      )}
    </div>
  );
}
