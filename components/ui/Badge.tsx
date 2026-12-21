import { cn } from "@/lib/utils";
import { StopStatus } from "@/types/route";
import { STATUS_LABEL, STATUS_COLOR } from "@/lib/utils";

export function StatusBadge({ status }: { status: StopStatus }) {
  const colors = STATUS_COLOR[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
        colors.text,
        colors.bg
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", colors.dot)} />
      {STATUS_LABEL[status]}
    </span>
  );
}
