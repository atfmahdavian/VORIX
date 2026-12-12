import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  /** A small coloured dot before the label, for status. */
  dot?: boolean;
}

const toneClass: Record<BadgeTone, string> = {
  neutral: "bg-[var(--color-bg-muted)] text-[var(--color-text-muted)]",
  accent: "bg-[var(--color-accent-muted)] text-[var(--color-accent)]",
  success: "bg-[var(--color-success-muted)] text-[var(--color-success)]",
  warning: "bg-[var(--color-warning-muted)] text-[var(--color-warning)]",
  danger: "bg-[var(--color-danger-muted)] text-[var(--color-danger)]",
  info: "bg-[var(--color-info-muted)] text-[var(--color-info)]",
};

export function Badge({ tone = "neutral", dot = false, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-[var(--radius-full)] px-2 text-caption font-medium whitespace-nowrap",
        toneClass[tone],
        className,
      )}
      {...props}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}
