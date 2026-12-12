import { cn } from "@gitmanager/ui";
import type { SafeShipScore } from "@/lib/safe-ship";

export interface SafeShipBadgeProps {
  ship: SafeShipScore;
  className?: string;
}

/** Distinctive pre-push signal — not present in GitHub Desktop. */
export function SafeShipBadge({ ship, className }: SafeShipBadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-[var(--radius-md)] border px-2 py-1",
        ship.tone === "ready" &&
          "border-[color-mix(in_srgb,var(--color-success)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]",
        ship.tone === "caution" &&
          "border-[color-mix(in_srgb,var(--color-warning)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",
        ship.tone === "blocked" &&
          "border-[color-mix(in_srgb,var(--color-danger)_45%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",
        className,
      )}
      title={ship.reasons.join(" · ")}
    >
      <span
        className={cn(
          "forge-mono text-caption font-semibold tabular-nums",
          ship.tone === "ready" && "text-[var(--color-success)]",
          ship.tone === "caution" && "text-[var(--color-warning)]",
          ship.tone === "blocked" && "text-[var(--color-danger)]",
        )}
      >
        {ship.score}
      </span>
      <span className="min-w-0 truncate text-micro font-medium text-[var(--color-text)]">
        {ship.label}
      </span>
    </div>
  );
}
