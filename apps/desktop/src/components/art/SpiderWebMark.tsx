/**
 * Geometric spider-web marks — radial threads + concentric rings.
 * Professional, low-noise; brand colors via CSS variables.
 */

type SpiderWebMarkProps = {
  className?: string;
  /** Unique id prefix for gradients */
  uid?: string;
  size?: number;
  /** Number of radial threads */
  rays?: number;
  /** Concentric ring count */
  rings?: number;
  /** Soft ambient backdrop */
  ambient?: boolean;
  /** Animate outer orbit dash */
  orbit?: boolean;
  title?: string;
};

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function ringPath(cx: number, cy: number, r: number, rays: number, twist = 0) {
  const pts = Array.from({ length: rays }, (_, i) => {
    const p = polar(cx, cy, r, (360 / rays) * i + twist);
    return `${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  });
  return `M ${pts[0]} L ${pts.slice(1).join(" L ")} Z`;
}

export function SpiderWebMark({
  className,
  uid = "web",
  size = 640,
  rays = 10,
  rings = 5,
  ambient = true,
  orbit = true,
  title,
}: SpiderWebMarkProps) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.42;
  const ringRadii = Array.from({ length: rings }, (_, i) => maxR * ((i + 1) / rings));
  const g = `${uid}-stroke`;
  const soft = `${uid}-soft`;

  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={g} x1="12%" y1="88%" x2="88%" y2="12%">
          <stop offset="0%" stopColor="var(--color-accent)" />
          <stop offset="100%" stopColor="var(--color-neon)" />
        </linearGradient>
        <radialGradient id={soft} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.16" />
          <stop offset="55%" stopColor="var(--color-neon)" stopOpacity="0.06" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>

      {ambient ? <circle cx={cx} cy={cy} r={maxR * 1.15} fill={`url(#${soft})`} className="gm-home-ring" /> : null}

      {/* Concentric web rings (slight polygonal twist) */}
      <g className="gm-web-rings" stroke={`url(#${g})`} strokeLinejoin="round">
        {ringRadii.map((r, i) => (
          <path
            key={r}
            d={ringPath(cx, cy, r, rays, i % 2 === 0 ? 0 : 180 / rays)}
            strokeWidth={i === rings - 1 ? 1.6 : 1}
            strokeOpacity={0.22 + i * 0.1}
            className={i === rings - 1 ? "gm-home-arc" : undefined}
          />
        ))}
      </g>

      {/* Radial threads */}
      <g stroke={`url(#${g})`} strokeLinecap="round">
        {Array.from({ length: rays }, (_, i) => {
          const tip = polar(cx, cy, maxR, (360 / rays) * i);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={tip.x}
              y2={tip.y}
              strokeWidth={i % 2 === 0 ? 1.35 : 1}
              strokeOpacity={0.35 + (i % 3) * 0.08}
              className="gm-web-ray"
              style={{ animationDelay: `${i * 40}ms` }}
            />
          );
        })}
      </g>

      {/* Intersection dew nodes */}
      <g>
        {ringRadii.map((r, ri) =>
          Array.from({ length: rays }, (_, i) => {
            if ((ri + i) % 3 !== 0) return null;
            const p = polar(cx, cy, r, (360 / rays) * i + (ri % 2 === 0 ? 0 : 180 / rays));
            const neon = (ri + i) % 2 === 0;
            return (
              <circle
                key={`${ri}-${i}`}
                cx={p.x}
                cy={p.y}
                r={ri === rings - 1 ? 3.2 : 2.1}
                fill={neon ? "var(--color-neon)" : "var(--color-accent)"}
                opacity={0.55 + ri * 0.06}
                className={ri === rings - 1 ? "gm-home-node" : undefined}
              />
            );
          }),
        )}
      </g>

      {/* Hub */}
      <circle cx={cx} cy={cy} r={7} fill={`url(#${g})`} opacity="0.9" className="gm-home-node" />
      <circle cx={cx} cy={cy} r={3} fill="var(--color-bg-elevated)" opacity="0.85" />

      {orbit ? (
        <circle
          cx={cx}
          cy={cy}
          r={maxR * 1.08}
          stroke={`url(#${g})`}
          strokeWidth="1.4"
          strokeDasharray="10 34"
          strokeLinecap="round"
          strokeOpacity="0.55"
          className="gm-home-ring-orbit"
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />
      ) : null}
    </svg>
  );
}

/** Compact web emblem for badges / empty states */
export function SpiderWebEmblem({
  className,
  uid = "emblem",
  title,
}: {
  className?: string;
  uid?: string;
  title?: string;
}) {
  return (
    <SpiderWebMark
      className={className}
      uid={uid}
      size={120}
      rays={8}
      rings={4}
      ambient={false}
      orbit
      title={title}
    />
  );
}

/** Wide ambient web field for backgrounds */
export function SpiderWebField({
  className,
  uid = "field",
  title,
}: {
  className?: string;
  uid?: string;
  title?: string;
}) {
  const g = `${uid}-fg`;
  return (
    <svg
      className={className}
      viewBox="0 0 800 600"
      fill="none"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={g} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.45" />
        </linearGradient>
        <radialGradient id={`${uid}-wash`} cx="72%" cy="28%" r="55%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.14" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>
      <rect width="800" height="600" fill={`url(#${uid}-wash)`} className="gm-art-breathe" />

      {/* Off-center web */}
      <g opacity="0.55" transform="translate(520 120)">
        <WebCore strokeId={g} rays={12} rings={6} maxR={210} />
      </g>
      <g opacity="0.28" transform="translate(90 380) scale(0.7)">
        <WebCore strokeId={g} rays={9} rings={4} maxR={160} />
      </g>
    </svg>
  );
}

function WebCore({
  strokeId,
  rays,
  rings,
  maxR,
}: {
  strokeId: string;
  rays: number;
  rings: number;
  maxR: number;
}) {
  const cx = 0;
  const cy = 0;
  return (
    <>
      {Array.from({ length: rings }, (_, i) => {
        const r = maxR * ((i + 1) / rings);
        return (
          <path
            key={r}
            d={ringPath(cx, cy, r, rays, i % 2 === 0 ? 0 : 180 / rays)}
            stroke={`url(#${strokeId})`}
            strokeWidth={1}
            strokeOpacity={0.25 + i * 0.08}
            strokeLinejoin="round"
          />
        );
      })}
      {Array.from({ length: rays }, (_, i) => {
        const tip = polar(cx, cy, maxR, (360 / rays) * i);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={tip.x}
            y2={tip.y}
            stroke={`url(#${strokeId})`}
            strokeWidth="1"
            strokeOpacity="0.4"
          />
        );
      })}
      <circle cx={0} cy={0} r={4} fill="var(--color-neon)" opacity="0.7" />
    </>
  );
}
