import type { ReactNode, SVGProps } from "react";
import { cn } from "../lib/cn";

/** The only icon sizes in the app. Drawn on a 24px grid and scaled. */
export const iconSizes = { xs: 12, sm: 14, md: 16, lg: 20, xl: 32 } as const;
export type IconSize = keyof typeof iconSizes;

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  size?: IconSize;
  /** Glyph paths drawn on the 24×24 grid. */
  children: ReactNode;
  /** Set when the icon carries meaning on its own; otherwise it is decorative. */
  title?: string;
}

/**
 * Outline icon. Stroke weight shrinks with size so every glyph reads at the
 * same optical weight (about 1px rendered), and `currentColor` makes it follow
 * the text colour of its parent in both themes.
 */
export function Icon({ size = "md", title, className, children, ...props }: IconProps) {
  const px = iconSizes[size];
  const strokeWidth = size === "xs" || size === "sm" || size === "md" ? 1.75 : 1.5;
  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0", className)}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}
