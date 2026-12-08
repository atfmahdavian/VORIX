import { branding } from "@gitmanager/design-tokens";
import { cn } from "@gitmanager/ui";

type BrandLogoProps = {
  /** mark = icon crop, lockup = full brand board, word = text-only fallback */
  variant?: "mark" | "lockup" | "arrow";
  className?: string;
  imgClassName?: string;
  title?: string;
};

/**
 * VORIX brand imagery from the official logo boards.
 */
export function BrandLogo({
  variant = "mark",
  className,
  imgClassName,
  title = branding.displayName,
}: BrandLogoProps) {
  const src =
    variant === "lockup"
      ? branding.logos.lockup
      : variant === "arrow"
        ? branding.logos.arrow
        : branding.logos.mark;

  return (
    <span className={cn("gm-brand-logo inline-flex overflow-hidden", className)}>
      <img
        src={src}
        alt={title}
        draggable={false}
        className={cn(
          "gm-brand-logo-img block h-full w-full select-none object-cover",
          variant === "mark" && "object-[center_28%]",
          variant === "lockup" && "object-contain object-center",
          variant === "arrow" && "object-[center_32%]",
          imgClassName,
        )}
      />
    </span>
  );
}
