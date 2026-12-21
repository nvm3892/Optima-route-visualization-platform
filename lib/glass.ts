import type { GlassLineItem } from "@/types/route";

/**
 * Small helpers for presenting one glass line item the way the ERP identifies it.
 *
 * One ERP order (Document #) often spans several lines, each with a different
 * Item #. So the unique reference for a physical piece of cargo is the
 * Document # and the Item # joined with a dash, e.g. "104532-20".
 */

/** "104532-20" — Document # and Item # joined by "-"; falls back to whichever one exists. */
export function lineReference(item: Pick<GlassLineItem, "documentNumber" | "itemNumber">): string {
  return [item.documentNumber, item.itemNumber]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join("-");
}

/**
 * Tidies a raw ERP size into plain text: `22"3/4` -> `22 3/4`, `31"` -> `31`, `11  1/64` -> `11 1/64`.
 * (The export uses the inch mark as the separator between whole inches and the fraction.)
 */
export function cleanDimension(raw?: string): string {
  if (!raw) return "";
  return raw
    .replace(/["”″]\s*$/g, "") // trailing inch marks
    .replace(/["”″]+/g, " ") // inch mark used as separator
    .replace(/\s*in$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Reads "36", "36.5", "47 1/2", `22"3/4` or "1/2" into a number; returns null if it isn't a size (or is 0). */
export function parseDimension(raw?: string): number | null {
  const text = cleanDimension(raw);
  if (!text) return null;
  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export interface GlassSize {
  /** e.g. `36" × 48"` — or just `36" wide` when no height is known. */
  label: string;
  /** e.g. `1 : 1.33` (width : height) — only when both sides are known. */
  ratio?: string;
}

/** Width × height and the width : height ratio for a line item, or null if no size is known. */
export function glassSize(item: Pick<GlassLineItem, "width" | "length" | "height">): GlassSize | null {
  const height = item.height || item.length;
  const w = parseDimension(item.width);
  const h = parseDimension(height);

  if (w && h) {
    const ratio = h / w;
    return {
      label: `${cleanDimension(item.width)}" × ${cleanDimension(height)}"`,
      ratio: `1 : ${ratio.toFixed(2).replace(/\.?0+$/, "")}`,
    };
  }
  if (w) return { label: `${cleanDimension(item.width)}" wide` };
  if (h) return { label: `${cleanDimension(height)}" high` };
  return null;
}
