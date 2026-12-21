"use client";

import { Mountain, Building2, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface MapControlsProps {
  terrainEnabled: boolean;
  buildingsEnabled: boolean;
  onToggleTerrain: () => void;
  onToggleBuildings: () => void;
  onResetView: () => void;
}

function ControlButton({
  active,
  onClick,
  label,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-pressed={active}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-lg border transition-colors",
        active
          ? "border-brand-300 bg-brand-50 text-brand-700"
          : "border-panel-border bg-white text-surface-900/60 hover:bg-surface-100 hover:text-surface-900"
      )}
    >
      {children}
    </button>
  );
}

export default function MapControls({
  terrainEnabled,
  buildingsEnabled,
  onToggleTerrain,
  onToggleBuildings,
  onResetView,
}: MapControlsProps) {
  return (
    <div className="pointer-events-none absolute left-4 top-4 z-10 flex flex-col gap-2">
      <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border border-panel-border bg-white/95 p-1.5 shadow-panel backdrop-blur">
        <ControlButton active={terrainEnabled} onClick={onToggleTerrain} label="Toggle 3D terrain">
          <Mountain size={16} />
        </ControlButton>
        <ControlButton active={buildingsEnabled} onClick={onToggleBuildings} label="Toggle 3D buildings">
          <Building2 size={16} />
        </ControlButton>
        <ControlButton onClick={onResetView} label="Reset camera">
          <RotateCcw size={16} />
        </ControlButton>
      </div>
    </div>
  );
}
