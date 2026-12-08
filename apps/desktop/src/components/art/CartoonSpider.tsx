import { cn } from "@gitmanager/ui";

type CartoonSpiderProps = {
  className?: string;
  uid?: string;
  size?: number;
  path?: "orbit" | "crawl" | "corner" | "perch";
  title?: string;
};

export function CartoonSpider({
  className,
  uid = "spider",
  size = 56,
  path = "crawl",
  title = "VORIX spider",
}: CartoonSpiderProps) {
  const body = `${uid}-body`;
  const blush = `${uid}-blush`;
  const glow = `${uid}-glow`;

  return (
    <div
      className={cn(
        "gm-spider pointer-events-none select-none",
        path === "orbit" && "gm-spider--orbit",
        path === "crawl" && "gm-spider--crawl",
        path === "corner" && "gm-spider--corner",
        path === "perch" && "gm-spider--perch",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden={title ? undefined : true}
      role="img"
      aria-label={title}
    >
      <svg
        className="gm-spider-svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <title>{title}</title>
        <defs>
          <radialGradient id={glow} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="var(--color-neon)" stopOpacity="0.35" />
            <stop offset="70%" stopColor="var(--color-accent)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={body} x1="18" y1="22" x2="46" y2="48">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 72%, white)" />
            <stop offset="55%" stopColor="var(--color-accent)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 55%, #0a1628)" />
          </linearGradient>
          <linearGradient id={blush} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-neon)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        <ellipse cx="32" cy="48" rx="16" ry="6" fill={`url(#${glow})`} />

        <g
          className="gm-spider-legs"
          stroke="color-mix(in srgb, var(--color-accent) 70%, #1a2a44)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <g className="gm-spider-leg gm-spider-leg--l1">
            <path d="M26 30 C14 24 8 16 6 10" />
            <path d="M6 10 C4 8 5 6 7 7" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l2">
            <path d="M24 34 C12 34 6 30 3 24" />
            <path d="M3 24 C1 22 2 20 4 21" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l3">
            <path d="M24 38 C12 42 7 48 5 54" />
            <path d="M5 54 C4 56 6 57 7 55" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l4">
            <path d="M26 40 C16 48 14 54 14 58" />
            <path d="M14 58 C13 60 15 61 16 59" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r1">
            <path d="M38 30 C50 24 56 16 58 10" />
            <path d="M58 10 C60 8 59 6 57 7" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r2">
            <path d="M40 34 C52 34 58 30 61 24" />
            <path d="M61 24 C63 22 62 20 60 21" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r3">
            <path d="M40 38 C52 42 57 48 59 54" />
            <path d="M59 54 C60 56 58 57 57 55" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r4">
            <path d="M38 40 C48 48 50 54 50 58" />
            <path d="M50 58 C51 60 49 61 48 59" />
          </g>
        </g>

        <ellipse
          cx="32"
          cy="40"
          rx="11"
          ry="10"
          fill={`url(#${body})`}
          stroke="color-mix(in srgb, var(--color-accent) 40%, white)"
          strokeWidth="0.8"
          opacity="0.95"
        />
        <ellipse cx="32" cy="41" rx="4.5" ry="3.2" fill="var(--color-neon)" opacity="0.35" />
        <path
          d="M32 34.5 V47.5 M28 38.5 H36"
          stroke="var(--color-neon)"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.55"
        />

        <ellipse
          cx="32"
          cy="28"
          rx="8.5"
          ry="7.5"
          fill={`url(#${body})`}
          stroke="color-mix(in srgb, var(--color-accent) 45%, white)"
          strokeWidth="0.85"
        />

        <circle cx="25.5" cy="29.5" r="2.1" fill={`url(#${blush})`} />
        <circle cx="38.5" cy="29.5" r="2.1" fill={`url(#${blush})`} />

        <ellipse cx="28.2" cy="26.5" rx="3.2" ry="3.6" fill="#0b1220" />
        <ellipse cx="35.8" cy="26.5" rx="3.2" ry="3.6" fill="#0b1220" />
        <circle cx="29.2" cy="25.4" r="1.15" fill="white" />
        <circle cx="36.8" cy="25.4" r="1.15" fill="white" />
        <circle cx="27.4" cy="27.6" r="0.45" fill="white" opacity="0.7" />
        <circle cx="35" cy="27.6" r="0.45" fill="white" opacity="0.7" />
        <circle cx="24.2" cy="25.2" r="1.1" fill="#0b1220" />
        <circle cx="39.8" cy="25.2" r="1.1" fill="#0b1220" />
        <circle cx="24.5" cy="24.8" r="0.35" fill="white" />
        <circle cx="40.1" cy="24.8" r="0.35" fill="white" />

        <path
          d="M29.5 31.2 Q32 33.2 34.5 31.2"
          stroke="color-mix(in srgb, var(--color-neon) 55%, #0b1220)"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        <path d="M30.2 32.6 L30.8 34.2" stroke="var(--color-neon)" strokeWidth="1" strokeLinecap="round" />
        <path d="M33.8 32.6 L33.2 34.2" stroke="var(--color-neon)" strokeWidth="1" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export function CartoonSpiderField({ className }: { className?: string }) {
  return (
    <div className={cn("gm-spider-field pointer-events-none", className)} aria-hidden>
      <CartoonSpider uid="field-a" path="crawl" size={58} title="" />
      <CartoonSpider uid="field-b" path="orbit" size={42} title="" />
      <CartoonSpider uid="field-c" path="corner" size={36} title="" />
    </div>
  );
}

/**
 * Quiet corner accents — small, low-opacity, no roaming across the UI.
 * Use sparingly so they flavor the shell without stealing focus.
 */
export function CartoonSpiderCorners({
  className,
  uid = "perch",
  density = "pair",
}: {
  className?: string;
  uid?: string;
  density?: "single" | "pair";
}) {
  return (
    <div className={cn("gm-spider-corners pointer-events-none", className)} aria-hidden>
      <CartoonSpider
        uid={`${uid}-tr`}
        path="perch"
        size={30}
        title=""
        className="gm-spider-perch gm-spider-perch--tr"
      />
      {density === "pair" ? (
        <CartoonSpider
          uid={`${uid}-bl`}
          path="perch"
          size={26}
          title=""
          className="gm-spider-perch gm-spider-perch--bl"
        />
      ) : null}
    </div>
  );
}
