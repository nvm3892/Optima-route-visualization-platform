"use client";

import { useRef, useState } from "react";
import { ChevronRight, Warehouse, MapPin, GripVertical, Plus, Trash2 } from "lucide-react";
import { Stop } from "@/types/route";
import { cn, formatETA } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/Badge";

interface StopListProps {
  stops: Stop[];
  routeColor: string;
  selectedStopId: string | null;
  onSelectStop: (stopId: string) => void;
  /** Called with the full stop list (depot included if present, sequence numbers recomputed) after a manual drag reorder. */
  onReorderStops: (stops: Stop[]) => void;
  onAddStop?: () => void;
  onRemoveStop?: (stopId: string) => void;
}

/**
 * Reordering is built on the Pointer Events API rather than native HTML5
 * drag-and-drop. Native DnD's drop event is notoriously easy to lose
 * silently — a React re-render during `dragover` (which we need, for the
 * hover highlight) can cancel the browser's internal drag session, so
 * `dragover` keeps firing (highlight updates) but `drop` never does. Pointer
 * events stay entirely inside React's own event loop, so there's no
 * competing native drag session to get interrupted, and the same code path
 * works for touchscreens.
 */
export default function StopList({ stops, routeColor, selectedStopId, onSelectStop, onReorderStops, onAddStop, onRemoveStop }: StopListProps) {
  const depot = stops.find((s) => s.isDepot) ?? null;
  const deliveryStops = [...stops.filter((s) => !s.isDepot)].sort((a, b) => a.sequence - b.sequence);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const overIdRef = useRef<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  function commitReorder(fromId: string, toId: string) {
    if (fromId === toId) return;
    const ids = deliveryStops.map((s) => s.id);
    const fromIdx = ids.indexOf(fromId);
    const toIdx = ids.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;

    const reordered = [...deliveryStops];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const withNewSequence = reordered.map((stop, i) => ({ ...stop, sequence: i + 1 }));
    onReorderStops(depot ? [depot, ...withNewSequence] : withNewSequence);
  }

  function handlePointerDown(e: React.PointerEvent, stopId: string) {
    e.preventDefault();
    draggingIdRef.current = stopId;
    setDraggingId(stopId);
    document.body.style.cursor = "grabbing";

    function handlePointerMove(ev: PointerEvent) {
      let hoveredId: string | null = null;
      for (const [id, el] of Object.entries(rowRefs.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
          hoveredId = id;
          break;
        }
      }
      if (hoveredId && hoveredId !== overIdRef.current) {
        overIdRef.current = hoveredId;
        setOverId(hoveredId);
      }
    }

    function handlePointerUp() {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";

      const from = draggingIdRef.current;
      const to = overIdRef.current;
      if (from && to) commitReorder(from, to);

      draggingIdRef.current = null;
      overIdRef.current = null;
      setDraggingId(null);
      setOverId(null);
    }

    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  }

  const displayList = depot ? [depot, ...deliveryStops] : deliveryStops;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-surface-900/40">Stop Sequence</h3>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-surface-900/30">Drag to reorder</span>
          {onAddStop && (
            <button
              onClick={onAddStop}
              title="Add a stop manually"
              className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100"
            >
              <Plus size={12} />
            </button>
          )}
        </div>
      </div>
      <ul className="px-2 pb-3">
        {displayList.map((stop, displayIdx) => {
          const isSelected = stop.id === selectedStopId;
          const isLast = displayIdx === displayList.length - 1;
          const isDraggable = !stop.isDepot;
          const isDragging = draggingId === stop.id;
          const isDragOver = overId === stop.id && draggingId !== stop.id;

          return (
            <li key={stop.id}>
              <div
                ref={(el) => {
                  rowRefs.current[stop.id] = el;
                }}
                className={cn(
                  "group flex w-full items-start gap-1.5 rounded-lg px-1 py-2.5 text-left transition-colors",
                  isSelected ? "bg-panel-light" : "hover:bg-panel-light/70",
                  isDragging && "opacity-40",
                  isDragOver && "ring-2 ring-brand-300"
                )}
              >
                {isDraggable ? (
                  <span
                    onPointerDown={(e) => handlePointerDown(e, stop.id)}
                    style={{ touchAction: "none" }}
                    className="mt-1.5 shrink-0 cursor-grab touch-none select-none text-surface-900/20 active:cursor-grabbing"
                  >
                    <GripVertical size={14} />
                  </span>
                ) : (
                  <span className="w-[14px] shrink-0" />
                )}

                <button onClick={() => onSelectStop(stop.id)} className="flex flex-1 items-start gap-3 text-left">
                  <div className="flex flex-col items-center">
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ backgroundColor: routeColor }}
                    >
                      {stop.isDepot ? <Warehouse size={13} /> : stop.sequence}
                    </div>
                    {!isLast && <div className="my-1 h-full w-px flex-1 bg-panel-border" />}
                  </div>

                  <div className="min-w-0 flex-1 pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-surface-900">
                        {stop.city ? `${stop.city}, ${stop.region}` : stop.label}
                      </p>
                      <ChevronRight
                        size={14}
                        className={cn(
                          "shrink-0 text-surface-900/25 transition-transform",
                          isSelected && "translate-x-0.5 text-brand-600"
                        )}
                      />
                    </div>
                    <p className="flex items-center gap-1 truncate text-xs text-surface-900/45">
                      <MapPin size={11} className="shrink-0" />
                      {stop.address || stop.label}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <StatusBadge status={stop.status} />
                      <span className="text-[11px] text-surface-900/40">ETA {formatETA(stop.etaISO)}</span>
                    </div>
                  </div>
                </button>

                {onRemoveStop && !stop.isDepot && (
                  <button
                    onClick={() => {
                      const name = stop.label || stop.address || `stop ${stop.sequence}`;
                      if (window.confirm(`Remove "${name}" from this route?`)) onRemoveStop(stop.id);
                    }}
                    title="Remove this stop"
                    className="mt-1 shrink-0 rounded-md p-1 text-surface-900/25 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
