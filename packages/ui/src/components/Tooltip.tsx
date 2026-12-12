import { useId, useState, type ReactNode } from "react";
import { cn } from "../lib/cn";

export interface TooltipProps {
  content: string;
  children: ReactNode;
  className?: string;
  /** Wrap long text on several lines instead of one wide line. */
  multiline?: boolean;
  /** Open under the trigger when the space above is tight. */
  placement?: "top" | "bottom";
}

export function Tooltip({
  content,
  children,
  className,
  multiline = false,
  placement = "top",
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const tipId = useId();

  return (
    <span
      className={cn("relative inline-flex", className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      <span aria-describedby={visible ? tipId : undefined}>{children}</span>
      {visible ? (
        <span
          id={tipId}
          role="tooltip"
          className={cn(
            "pointer-events-none absolute z-[var(--z-toast)] rounded-[var(--radius-sm)] bg-[var(--color-bg-muted)] px-2 py-1 text-xs text-[var(--color-text)] shadow-[var(--shadow-sm)]",
            placement === "top" ? "bottom-full mb-2" : "top-full mt-2",
            multiline
              ? "start-0 max-h-72 max-w-sm overflow-hidden whitespace-pre-wrap text-start leading-relaxed"
              : "start-1/2 -translate-x-1/2 whitespace-nowrap",
          )}
        >
          {content}
        </span>
      ) : null}
    </span>
  );
}
