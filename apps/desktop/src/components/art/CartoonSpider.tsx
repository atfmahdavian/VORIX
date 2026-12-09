import { cn } from "@gitmanager/ui";

type CartoonSpiderProps = {
  className?: string;
  uid?: string;
  size?: number;
  path?: "orbit" | "crawl" | "corner" | "perch";
  title?: string;
};

/**
 * VORIX mascot: a small friendly spider.
 * The character is drawn once here; personality comes from quiet CSS idle
 * motion (bob, blink, rare wink). Nothing here follows the pointer or the
 * cursor, so it stays out of the user's way.
 */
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
  const silk = `${uid}-silk`;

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
            <stop offset="0%" stopColor="var(--color-neon)" stopOpacity="0.32" />
            <stop offset="70%" stopColor="var(--color-accent)" stopOpacity="0.08" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={body} x1="20" y1="16" x2="46" y2="54">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-accent) 62%, white)" />
            <stop offset="52%" stopColor="var(--color-accent)" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 55%, #0a1628)" />
          </linearGradient>
          <linearGradient id={blush} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--color-neon)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id={silk} x1="20" y1="36" x2="44" y2="56">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--color-neon) 55%, var(--color-accent))" />
            <stop offset="100%" stopColor="color-mix(in srgb, var(--color-accent) 60%, #0a1628)" />
          </linearGradient>
        </defs>

        <ellipse cx="32" cy="48" rx="17" ry="6" fill={`url(#${glow})`} />

        {/* Eight legs — thin, jointed, drawn behind the body. */}
        <g
          className="gm-spider-legs"
          stroke="color-mix(in srgb, var(--color-accent) 68%, #16243a)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <g className="gm-spider-leg gm-spider-leg--l1">
            <path d="M23 29 C16 23 12 16 11 11" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l2">
            <path d="M22 34 C14 32 8 27 5 22" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l3">
            <path d="M22 39 C14 43 10 49 9 55" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--l4">
            <path d="M25 43 C19 49 18 55 18 60" />
          </g>
          <g className="gm-spider-feet" fill="color-mix(in srgb, var(--color-accent) 72%, #16243a)" stroke="none">
            <circle cx="11" cy="11" r="1.5" />
            <circle cx="5" cy="22" r="1.5" />
            <circle cx="9" cy="55" r="1.5" />
            <circle cx="18" cy="60" r="1.5" />
            <circle cx="53" cy="11" r="1.5" />
            <circle cx="59" cy="22" r="1.5" />
            <circle cx="55" cy="55" r="1.5" />
            <circle cx="46" cy="60" r="1.5" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r1">
            <path d="M41 29 C48 23 52 16 53 11" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r2">
            <path d="M42 34 C50 32 56 27 59 22" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r3">
            <path d="M42 39 C50 43 54 49 55 55" />
          </g>
          <g className="gm-spider-leg gm-spider-leg--r4">
            <path d="M39 43 C45 49 46 55 46 60" />
          </g>
        </g>

        <g className="gm-spider-body">
          {/* Abdomen — a warmer second segment with a quiet web mark. */}
          <ellipse
            cx="32"
            cy="45.5"
            rx="10.8"
            ry="8.6"
            fill={`url(#${silk})`}
            stroke="color-mix(in srgb, var(--color-neon) 45%, var(--color-accent))"
            strokeWidth="0.8"
          />
          <path
            d="M32 38.4 V49.6 M27.8 42 H36.2 M28.9 39.6 L35.1 46.8 M35.1 39.6 L28.9 46.8"
            stroke="var(--color-neon)"
            strokeWidth="0.7"
            strokeLinecap="round"
            opacity="0.4"
          />
          <ellipse cx="32" cy="37" rx="5.4" ry="3.2" fill="var(--color-neon)" opacity="0.18" />

          {/* Head — big and round, like the mascot the user likes. */}
          <circle
            cx="32"
            cy="25.5"
            r="12.2"
            fill={`url(#${body})`}
            stroke="color-mix(in srgb, var(--color-accent) 48%, white)"
            strokeWidth="0.9"
          />
          <path
            d="M22.4 18.6 C26 15.2 38 15.2 41.6 18.6"
            stroke="white"
            strokeOpacity="0.16"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Cheeks. */}
          <ellipse cx="22.4" cy="29.8" rx="3.6" ry="2.5" fill={`url(#${blush})`} opacity="0.85" />
          <ellipse cx="41.6" cy="29.8" rx="3.6" ry="2.5" fill={`url(#${blush})`} opacity="0.85" />

          {/* Eyes: white sclera, dark pupil, sparkle. Blink and wink are CSS. */}
          <g className="gm-spider-eye gm-spider-eye--l">
            <ellipse cx="27.4" cy="24.6" rx="4" ry="4.5" fill="#f4f7ff" opacity="0.94" />
            <ellipse cx="27.6" cy="25" rx="2.7" ry="3.1" fill="#0b1220" />
            <circle cx="28.5" cy="23.7" r="1" fill="white" />
            <circle cx="26.6" cy="26.6" r="0.45" fill="white" opacity="0.75" />
          </g>
          <g className="gm-spider-eye gm-spider-eye--r">
            <ellipse cx="36.6" cy="24.6" rx="4" ry="4.5" fill="#f4f7ff" opacity="0.94" />
            <ellipse cx="36.4" cy="25" rx="2.7" ry="3.1" fill="#0b1220" />
            <circle cx="37.3" cy="23.7" r="1" fill="white" />
            <circle cx="35.4" cy="26.6" r="0.45" fill="white" opacity="0.75" />
          </g>

          {/* Small smile with two tiny fangs. */}
          <g className="gm-spider-mouth">
            <path
              d="M29.3 31 Q32 33.6 34.7 31"
              stroke="color-mix(in srgb, var(--color-neon) 55%, #0b1220)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path d="M30.3 32.2 L31 33.8 L31.7 32.4 Z" fill="#f4f7ff" opacity="0.9" />
            <path d="M33.7 32.2 L33 33.8 L32.3 32.4 Z" fill="#f4f7ff" opacity="0.9" />
          </g>
        </g>
      </svg>
    </div>
  );
}

export function CartoonSpiderField({ className }: { className?: string }) {
  // Two characters only: one strolls with long pauses, one rests in a corner.
  return (
    <div className={cn("gm-spider-field pointer-events-none", className)} aria-hidden>
      <CartoonSpider uid="field-a" path="crawl" size={56} title="" />
      <CartoonSpider uid="field-c" path="corner" size={34} title="" />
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
