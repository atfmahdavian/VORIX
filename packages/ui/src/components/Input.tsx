import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "../lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, hint, error, id, ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <label className="flex flex-col gap-1.5 text-sm">
        {label ? (
          <span className="font-medium text-[var(--color-text)]">{label}</span>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "gm-field text-sm disabled:opacity-50",
            error && "border-[var(--color-danger)]",
            className,
          )}
          aria-invalid={Boolean(error)}
          {...props}
        />
        {error ? (
          <span className="text-xs text-[var(--color-danger)]">{error}</span>
        ) : hint ? (
          <span className="text-xs text-[var(--color-text-subtle)]">{hint}</span>
        ) : null}
      </label>
    );
  },
);

Input.displayName = "Input";
