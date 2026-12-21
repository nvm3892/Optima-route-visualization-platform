"use client";

import { useState } from "react";
import { X, Package, Weight, Layers, Phone, User, StickyNote, FileText, Trash2 } from "lucide-react";
import { Stop } from "@/types/route";
import { StatusBadge } from "@/components/ui/Badge";
import { formatETA } from "@/lib/utils";
import { useRoutes } from "@/context/RoutesContext";
import { lineReference, glassSize } from "@/lib/glass";

interface OrderDetailsDrawerProps {
  stop: Stop | null;
  routeId: string;
  onClose: () => void;
  onRemove?: (stopId: string) => void;
}

export default function OrderDetailsDrawer({ stop, routeId, onClose, onRemove }: OrderDetailsDrawerProps) {
  const { setCargoNote } = useRoutes();
  if (!stop) return null;

  const contactName = stop.order?.contactName || stop.contactName;
  const contactPhone = stop.order?.contactPhone || stop.contactPhone;

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-white">
      <div className="flex items-center justify-between border-b border-panel-border p-4">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-surface-900/40">
            {stop.isDepot ? "Depot" : `Stop ${stop.sequence}`}
          </p>
          <h3 className="text-sm font-semibold text-surface-900">
            {stop.label || `${stop.city}, ${stop.region}`}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-surface-900/40 hover:bg-panel-light hover:text-surface-900"
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4 flex items-center justify-between">
          <StatusBadge status={stop.status} />
          <span className="text-xs text-surface-900/40">ETA {formatETA(stop.etaISO)}</span>
        </div>

        <div className="mb-4 rounded-lg border border-panel-border bg-panel-light p-3">
          <p className="text-xs text-surface-900/40">Delivery Address</p>
          <p className="text-sm text-surface-900">{stop.address}</p>
          <p className="text-sm text-surface-900">
            {[stop.city, stop.region, stop.country].filter(Boolean).join(", ")}
          </p>
        </div>

        {(contactName || contactPhone) && (
          <div className="mb-4 space-y-1">
            {contactName && <DetailRow icon={<User size={14} />} label="Contact" value={contactName} />}
            {contactPhone && <DetailRow icon={<Phone size={14} />} label="Phone" value={contactPhone} />}
          </div>
        )}

        {/* Real, multi-item cargo from a CSV import — one row per glass panel/line item. */}
        {stop.lineItems && stop.lineItems.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-surface-900/40">
              Cargo &middot; {stop.lineItems.length} item{stop.lineItems.length === 1 ? "" : "s"}
            </p>
            {stop.lineItems.map((item, i) => (
              <div key={`${stop.id}-${i}`} className="rounded-lg border border-panel-border p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-all text-base font-bold leading-tight text-surface-900">
                    {lineReference(item) ? `Doc #${lineReference(item)}` : "Cargo"}
                  </p>
                  <span className="shrink-0 text-sm font-bold text-brand-700">&times;{item.quantity}</span>
                </div>
                <p className="mt-1 text-[10px] leading-snug text-surface-900/50">{item.description}</p>
                {(() => {
                  const size = glassSize(item);
                  return size ? (
                    <p className="mt-1 text-xs font-semibold text-surface-900/75">
                      {size.label}
                      {size.ratio && <span className="ml-2 font-medium text-surface-900/45">ratio {size.ratio}</span>}
                    </p>
                  ) : null;
                })()}
                {item.poNumber && <p className="mt-0.5 text-[10px] text-surface-900/40">PO {item.poNumber}</p>}
                <NoteField
                  key={`note-${stop.id}-${i}`}
                  value={item.note}
                  onSave={(note) => setCargoNote(routeId, stop.id, i, note)}
                />
              </div>
            ))}
          </div>
        )}

        {/* Single mock order — used by the built-in demo route. */}
        {stop.order && (
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-surface-900/40">
              Cargo Details &middot; {stop.order.orderId}
            </p>

            <DetailRow icon={<Package size={14} />} label="Glass Type" value={stop.order.glassType} />
            <DetailRow icon={<Layers size={14} />} label="Dimensions" value={stop.order.dimensions} />
            <DetailRow icon={<Weight size={14} />} label="Weight" value={`${stop.order.weightLbs} lbs`} />
            <DetailRow icon={<Package size={14} />} label="Panel Count" value={`${stop.order.panelCount}`} />

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <StickyNote size={14} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="text-xs text-amber-800">{stop.order.packagingNotes}</p>
            </div>
            <NoteField
              key={`note-${stop.id}-order`}
              value={stop.order.note}
              onSave={(note) => setCargoNote(routeId, stop.id, "order", note)}
            />
          </div>
        )}

        {!stop.order && !stop.lineItems && (
          <p className="flex items-center gap-2 text-sm text-surface-900/40">
            <FileText size={14} />
            No cargo details for this location.
          </p>
        )}
      </div>

      {onRemove && !stop.isDepot && (
        <div className="border-t border-panel-border p-3">
          <button
            onClick={() => {
              if (window.confirm("Remove this stop from the route?")) onRemove(stop.id);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
          >
            <Trash2 size={13} />
            Remove this stop
          </button>
        </div>
      )}
    </div>
  );
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-lg px-1 py-1.5">
      <span className="flex items-center gap-2 text-xs text-surface-900/45">
        {icon}
        {label}
      </span>
      <span className="text-xs font-medium text-surface-900">{value}</span>
    </div>
  );
}

const NOTE_PRESETS = ["Broken", "Wrong glass type", "Wrong size", "Damaged edge", "Missing"];

/** Small inline note editor for one cargo line. Saves when you click Save; shows the saved note in amber. */
function NoteField({ value, onSave }: { value?: string; onSave: (note: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");

  if (!editing) {
    return value ? (
      <button
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className="mt-2 flex w-full items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-left"
        title="Edit note"
      >
        <StickyNote size={12} className="mt-0.5 shrink-0 text-amber-600" />
        <span className="text-[11px] font-medium text-amber-800">{value}</span>
      </button>
    ) : (
      <button
        onClick={() => {
          setDraft("");
          setEditing(true);
        }}
        className="mt-2 flex items-center gap-1 text-[11px] font-medium text-surface-900/40 hover:text-brand-700"
      >
        <StickyNote size={11} />
        Add note
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {NOTE_PRESETS.map((preset) => (
          <button
            key={preset}
            onClick={() => setDraft((d) => (d ? `${d}; ${preset}` : preset))}
            className="rounded-full border border-panel-border px-2 py-0.5 text-[10px] text-surface-900/55 hover:bg-panel-light"
          >
            {preset}
          </button>
        ))}
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={2}
        autoFocus
        placeholder="e.g. 1 panel broken during loading"
        className="w-full resize-none rounded-md border border-panel-border px-2 py-1.5 text-xs text-surface-900 outline-none focus:border-brand-400"
      />
      <div className="flex justify-end gap-2">
        <button onClick={() => setEditing(false)} className="text-[11px] text-surface-900/45 hover:text-surface-900">
          Cancel
        </button>
        <button
          onClick={() => {
            onSave(draft);
            setEditing(false);
          }}
          className="rounded-md bg-brand-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-brand-700"
        >
          Save
        </button>
      </div>
    </div>
  );
}
