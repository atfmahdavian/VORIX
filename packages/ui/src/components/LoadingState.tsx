import { cn } from "../lib/cn";

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({
  label = "Loading…",
  className,
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center gap-3 text-sm text-[var(--color-text-muted)]",
        className,
      )}
    >
      <span
        className="size-4 animate-spin rounded-full border-2 border-[var(--color-border-strong)] border-t-[var(--color-accent)]"
        aria-hidden
      />
      <span>{label}</span>
    </div>
  );
}
