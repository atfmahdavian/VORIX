import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name. Required: an icon-only button has no other text. */
  label: string;
  size?: "sm" | "md";
  /** Shows the selected state of a toggle. Pair with aria-pressed from the caller. */
  active?: boolean;
}

const sizeClass = {
  sm: "size-7",
  md: "size-8",
} as const;

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, size = "md", active = false, className, type = "button", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        aria-label={label}
        title={label}
        data-active={active || undefined}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-subtle)] transition-colors duration-[var(--motion-fast)] ease-[var(--motion-ease)] hover:bg-[var(--color-bg-subtle)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)] disabled:pointer-events-none disabled:opacity-50",
          active && "bg-[var(--color-accent-muted)] text-[var(--color-accent)] hover:bg-[var(--color-accent-muted)] hover:text-[var(--color-accent)]",
          sizeClass[size],
          className,
        )}
        {...props}
      >
        {children}
      </button>
    );
  },
);

IconButton.displayName = "IconButton";
