"use client";

import { useState } from "react";
import { X, Loader2, MapPin } from "lucide-react";
import { useRoutes } from "@/context/RoutesContext";

interface AddStopModalProps {
  routeId: string;
  onClose: () => void;
}

const emptyForm = {
  label: "",
  address: "",
  city: "",
  region: "",
  country: "",
  contactName: "",
  contactPhone: "",
  notes: "",
};

export default function AddStopModal({ routeId, onClose }: AddStopModalProps) {
  const { addManualStop, isAddingStop } = useRoutes();
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState<string | null>(null);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.address.trim()) {
      setError("Address is required so the stop can be placed on the map.");
      return;
    }

    const result = await addManualStop(routeId, {
      label: form.label || form.address,
      address: form.address,
      city: form.city,
      region: form.region,
      country: form.country,
      contactName: form.contactName || undefined,
      contactPhone: form.contactPhone || undefined,
      notes: form.notes || undefined,
    });

    if (result.success) {
      onClose();
    } else {
      setError(result.warning || "Couldn't add that stop — try again.");
    }
  }

  return (
    <div className="absolute inset-0 z-30 flex items-start justify-center bg-black/20 pt-16" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[340px] rounded-2xl border border-panel-border bg-white shadow-panel"
      >
        <div className="flex items-center justify-between border-b border-panel-border p-4">
          <div>
            <p className="text-sm font-semibold text-surface-900">Add a stop</p>
            <p className="text-xs text-surface-900/45">Added at the end — drag it into place after.</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-surface-900/40 hover:bg-panel-light hover:text-surface-900"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          <Field label="Customer / label" value={form.label} onChange={(v) => set("label", v)} placeholder="Acme Glass Co." />
          <Field
            label="Address"
            required
            value={form.address}
            onChange={(v) => set("address", v)}
            placeholder="123 Main St"
          />
          <div className="grid grid-cols-2 gap-2">
            <Field label="City" value={form.city} onChange={(v) => set("city", v)} />
            <Field label="State/Region" value={form.region} onChange={(v) => set("region", v)} />
          </div>
          <Field label="Country" value={form.country} onChange={(v) => set("country", v)} placeholder="US" />
          <div className="grid grid-cols-2 gap-2">
            <Field label="Contact name" value={form.contactName} onChange={(v) => set("contactName", v)} />
            <Field label="Contact phone" value={form.contactPhone} onChange={(v) => set("contactPhone", v)} />
          </div>
          <Field
            label="Notes / cargo"
            value={form.notes}
            onChange={(v) => set("notes", v)}
            placeholder="e.g. 2 tempered panels, 48x36"
          />

          {error && (
            <p className="flex items-start gap-1.5 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">
              <MapPin size={13} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isAddingStop}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-600 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
          >
            {isAddingStop ? <Loader2 size={14} className="animate-spin" /> : null}
            {isAddingStop ? "Locating address…" : "Add stop"}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-surface-900/50">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-panel-border px-2.5 py-1.5 text-sm text-surface-900 outline-none focus:border-brand-400"
      />
    </label>
  );
}
