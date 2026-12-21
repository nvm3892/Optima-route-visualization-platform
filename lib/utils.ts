import { clsx, type ClassValue } from "clsx";
import { StopStatus } from "@/types/route";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDistance(km: number): string {
  return `${km.toLocaleString()} km`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export function formatETA(iso: string): string {
  // Deliberately not using toLocaleTimeString(): its output depends on the
  // ICU/locale data available in the runtime, which differs between Node
  // (SSR) and the browser (e.g. "7:09 p.m." vs "7:09 PM") and causes a React
  // hydration mismatch. Formatting manually guarantees identical SSR/CSR output.
  const date = new Date(iso);
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const period = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const paddedMinutes = minutes.toString().padStart(2, "0");
  return `${hours12}:${paddedMinutes} ${period}`;
}

export const STATUS_LABEL: Record<StopStatus, string> = {
  completed: "Completed",
  "en-route": "En Route",
  pending: "Pending",
};

export const STATUS_COLOR: Record<StopStatus, { text: string; bg: string; dot: string }> = {
  completed: { text: "text-brand-700", bg: "bg-brand-50", dot: "bg-brand-500" },
  "en-route": { text: "text-amber-700", bg: "bg-amber-50", dot: "bg-amber-500" },
  pending: { text: "text-surface-900/50", bg: "bg-surface-100", dot: "bg-surface-900/30" },
};
