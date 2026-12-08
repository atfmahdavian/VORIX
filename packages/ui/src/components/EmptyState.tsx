import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 text-start",
        compact ? "px-3 py-4" : "px-4 py-6",
        className,
      )}
    >
      {icon ? (
        <div className="text-[var(--color-text-subtle)]" aria-hidden>
          {icon}
        </div>
      ) : null}
      <div className="max-w-md">
        <h3 className="text-sm font-medium text-[var(--color-text)]">{title}</h3>
        {description ? (
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
