"use client";

import { Play, Pause, RotateCcw, Gauge } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TruckPosition } from "@/hooks/useTruckSimulation";

interface SimulationPanelProps {
  isPlaying: boolean;
  onToggle: () => void;
  onReset: () => void;
  position: TruckPosition | null;
  totalDistanceKm: number;
  speedMultiplier: number;
  availableSpeeds: readonly number[];
  onChangeSpeed: (speed: number) => void;
}

export default function SimulationPanel({
  isPlaying,
  onToggle,
  onReset,
  position,
  totalDistanceKm,
  speedMultiplier,
  availableSpeeds,
  onChangeSpeed,
}: SimulationPanelProps) {
  const progressPct = position ? Math.round(position.progress * 100) : 0;
  const covered = position?.distanceCoveredKm ?? 0;
  const remaining = position?.distanceRemainingKm ?? totalDistanceKm;

  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 z-10 w-[300px] rounded-xl border border-panel-border bg-white/95 p-3.5 shadow-panel backdrop-blur">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-xs font-semibold text-surface-900">Live Simulation</span>
        <span className="text-xs font-medium text-brand-600">{progressPct}%</span>
      </div>

      <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-200">
        <div
          className="h-full rounded-full bg-brand-500 transition-[width] duration-150 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
        <div>
          <p className="text-surface-900/45">Covered</p>
          <p className="font-semibold text-surface-900">{covered.toFixed(0)} km</p>
        </div>
        <div>
          <p className="text-surface-900/45">Remaining</p>
          <p className="font-semibold text-surface-900">{remaining.toFixed(0)} km</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onToggle}
          className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-600 text-xs font-medium text-white transition-colors hover:bg-brand-700"
        >
          {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          {isPlaying ? "Pause" : "Simulate"}
        </button>
        <button
          onClick={onReset}
          title="Reset"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-panel-border text-surface-900/60 hover:bg-surface-100"
        >
          <RotateCcw size={13} />
        </button>
        <div className="flex items-center gap-1 rounded-lg border border-panel-border p-0.5">
          <Gauge size={12} className="ml-1 text-surface-900/40" />
          {availableSpeeds.map((speed) => (
            <button
              key={speed}
              onClick={() => onChangeSpeed(speed)}
              className={cn(
                "rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors",
                speed === speedMultiplier
                  ? "bg-brand-100 text-brand-700"
                  : "text-surface-900/50 hover:bg-surface-100"
              )}
            >
              {speed}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
