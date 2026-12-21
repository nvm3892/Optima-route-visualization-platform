"use client";

import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import type { TruckPosition } from "@/hooks/useTruckSimulation";

interface TruckMarkerLayerProps {
  map: mapboxgl.Map;
  position: TruckPosition;
  visible: boolean;
  /** Matches the owning route's color, so the truck is visually tied to its line. */
  color?: string;
}

function truckSvg(color: string): string {
  // Top-down truck silhouette — cab at the top (the direction of travel),
  // cargo box behind it. Replaces the old plain arrow/circle marker.
  return `
    <svg width="32" height="32" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="11" fill="#ffffff" stroke="${color}" stroke-width="2" />
      <rect x="8.5" y="10" width="7" height="7" rx="0.8" fill="${color}" />
      <rect x="9.3" y="5.8" width="5.4" height="4.6" rx="0.9" fill="${color}" />
      <rect x="10" y="6.6" width="4" height="2" rx="0.4" fill="#ffffff" opacity="0.85" />
      <rect x="7.1" y="10.4" width="1.4" height="2.2" rx="0.4" fill="#1c1c1a" />
      <rect x="15.5" y="10.4" width="1.4" height="2.2" rx="0.4" fill="#1c1c1a" />
      <rect x="7.1" y="14.6" width="1.4" height="2.2" rx="0.4" fill="#1c1c1a" />
      <rect x="15.5" y="14.6" width="1.4" height="2.2" rx="0.4" fill="#1c1c1a" />
    </svg>
  `;
}

/**
 * Imperatively manages a single mapboxgl.Marker representing the truck.
 * Kept as its own component so MapView doesn't need to juggle marker refs
 * for a fundamentally different kind of marker (rotating, continuously moving).
 */
export default function TruckMarkerLayer({ map, position, visible, color = "#2c8034" }: TruckMarkerLayerProps) {
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const colorRef = useRef(color);

  useEffect(() => {
    if (!markerRef.current) {
      const el = document.createElement("div");
      el.className = "truck-marker";
      el.innerHTML = truckSvg(color);
      markerRef.current = new mapboxgl.Marker({ element: el, rotationAlignment: "map" }).setLngLat([
        position.lng,
        position.lat,
      ]);
    }

    if (colorRef.current !== color) {
      colorRef.current = color;
      markerRef.current.getElement().innerHTML = truckSvg(color);
    }

    const marker = markerRef.current;
    marker.setLngLat([position.lng, position.lat]);
    marker.setRotation(position.bearing);

    if (visible) {
      marker.addTo(map);
    } else {
      marker.remove();
    }
  }, [map, position, visible, color]);

  useEffect(() => {
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
    };
  }, []);

  return null;
}
