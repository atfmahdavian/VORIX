import type { HTMLAttributes } from "react";
import { cn } from "../lib/cn";

/** Placeholder block shown while a list or card loads. Shimmer is the only looping motion. */
export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden className={cn("gm-skeleton rounded-[var(--radius-sm)]", className)} {...props} />;
}
