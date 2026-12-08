import { branding } from "@gitmanager/design-tokens";
import { cn } from "@gitmanager/ui";

type BrandLogoProps = {
  /** mark / lockup / arrow all resolve to the same official emblem. */
  variant?: "mark" | "lockup" | "arrow";
  className?: string;
  imgClassName?: string;
  title?: string;
};

/**
 * VORIX brand emblem — borderless, object-contain.
 */
export function BrandLogo({
  className,
  imgClassName,
  title = branding.displayName,
}: BrandLogoProps) {
  return (
    <span className={cn("gm-brand-logo inline-flex overflow-hidden", className)}>
      <img
        src={branding.logos.mark}
        alt={title}
        draggable={false}
        className={cn(
          "gm-brand-logo-img block h-full w-full select-none object-contain object-center",
          imgClassName,
        )}
      />
    </span>
  );
}
