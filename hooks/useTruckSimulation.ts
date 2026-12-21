"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as turf from "@turf/turf";
import type { Coordinate } from "@/types/route";

export interface TruckPosition {
  lng: number;
  lat: number;
  bearing: number;
  progress: number; // 0..1
  distanceCoveredKm: number;
  distanceRemainingKm: number;
}

interface UseTruckSimulationOptions {
  /** Real road-following geometry (from the Directions API), not straight stop-to-stop lines. */
  coordinates: Coordinate[];
  /** Base km/h before the speed multiplier is applied. */
  baseSpeedKmh?: number;
}

const SPEED_MULTIPLIERS = [1, 4, 12] as const;
export type SpeedMultiplier = (typeof SPEED_MULTIPLIERS)[number];

function isValidSpeed(value: number): value is SpeedMultiplier {
  return (SPEED_MULTIPLIERS as readonly number[]).includes(value);
}

/**
 * Animates a point along a route LineString using requestAnimationFrame.
 * Exposes real progress (km covered/remaining) so the UI can show something
 * more useful than just a moving dot — trucker-facing dashboards need numbers,
 * not just motion.
 */
export function useTruckSimulation({
  coordinates,
  baseSpeedKmh = 220,
}: UseTruckSimulationOptions) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState<TruckPosition | null>(null);
  const [speedMultiplier, setSpeedMultiplierState] = useState<SpeedMultiplier>(4);
  const setSpeedMultiplier = useCallback((value: number) => {
    if (isValidSpeed(value)) setSpeedMultiplierState(value);
  }, []);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const distanceTraveledRef = useRef(0); // km
  const speedMultiplierRef = useRef(speedMultiplier);
  speedMultiplierRef.current = speedMultiplier;

  const line = coordinates.length >= 2 ? turf.lineString(coordinates) : null;
  const totalDistanceKm = line ? turf.length(line, { units: "kilometers" }) : 0;

  const computePosition = useCallback(
    (distanceKm: number): TruckPosition | null => {
      if (!line || totalDistanceKm === 0) return null;
      const clamped = Math.min(Math.max(distanceKm, 0), totalDistanceKm);
      const point = turf.along(line, clamped, { units: "kilometers" });
      const [lng, lat] = point.geometry.coordinates;

      const lookAheadKm = Math.min(clamped + 0.05, totalDistanceKm);
      const aheadPoint = turf.along(line, lookAheadKm, { units: "kilometers" });
      const bearing = turf.bearing(point, aheadPoint);

      return {
        lng,
        lat,
        bearing,
        progress: clamped / totalDistanceKm,
        distanceCoveredKm: clamped,
        distanceRemainingKm: totalDistanceKm - clamped,
      };
    },
    [line, totalDistanceKm]
  );

  useEffect(() => {
    distanceTraveledRef.current = 0;
    setPosition(computePosition(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coordinates.length, JSON.stringify(coordinates[0])]);

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }

    const tick = (ts: number) => {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const deltaSec = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;

      const kmPerSec = (baseSpeedKmh * speedMultiplierRef.current) / 3600;
      distanceTraveledRef.current += kmPerSec * deltaSec;

      if (distanceTraveledRef.current >= totalDistanceKm) {
        distanceTraveledRef.current = totalDistanceKm;
        setPosition(computePosition(totalDistanceKm));
        setIsPlaying(false);
        return;
      }

      setPosition(computePosition(distanceTraveledRef.current));
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, baseSpeedKmh, totalDistanceKm, computePosition]);

  const play = useCallback(() => {
    if (totalDistanceKm === 0) return;
    if (distanceTraveledRef.current >= totalDistanceKm) {
      distanceTraveledRef.current = 0;
    }
    setIsPlaying(true);
  }, [totalDistanceKm]);

  const pause = useCallback(() => setIsPlaying(false), []);

  const reset = useCallback(() => {
    distanceTraveledRef.current = 0;
    setIsPlaying(false);
    setPosition(computePosition(0));
  }, [computePosition]);

  const toggle = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, pause, play]);

  return {
    position,
    isPlaying,
    play,
    pause,
    reset,
    toggle,
    totalDistanceKm,
    speedMultiplier,
    setSpeedMultiplier,
    availableSpeeds: SPEED_MULTIPLIERS,
  };
}
