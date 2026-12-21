"use client";

import { Loader2 } from "lucide-react";
import { useRoutes } from "@/context/RoutesContext";

/**
 * Full-screen cover shown while the app is working out the fastest stop order.
 * It sits on top of everything so nobody ever sees an unoptimized route flash by.
 */
export default function OptimizingOverlay() {
  const { isOptimizing } = useRoutes();
  if (!isOptimizing) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-white">
      <Loader2 size={26} className="animate-spin text-brand-600" />
      <p className="text-sm font-medium text-surface-900">Finding the fastest sequence…</p>
      <p className="max-w-xs text-center text-xs text-surface-900/45">
        Comparing every possible stop order. The first stop stays the starting point.
      </p>
    </div>
  );
}
