import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

/** A keyboard shortcut key, for menus, tooltips and the palette. */
export function Kbd({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-xs)] border border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] px-1 font-mono text-micro font-medium text-[var(--color-text-muted)]",
        className,
      )}
      {...props}
    >
      {children}
    </kbd>
  );
}
