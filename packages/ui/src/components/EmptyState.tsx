import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg-subtle)]/60 px-6 py-8",
        className,
      )}
    >
      {icon ? (
        <div className="text-[var(--color-accent)]" aria-hidden>
          {icon}
        </div>
      ) : null}
      <div className="max-w-md">
        <h3 className="text-base font-semibold text-[var(--color-text)]">
          {title}
        </h3>
        {description ? (
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
