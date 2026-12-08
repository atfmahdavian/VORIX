import { useId } from "react";
import { cn } from "@gitmanager/ui";
import { SpiderWebEmblem, SpiderWebField, SpiderWebMark } from "./SpiderWebMark";

/**
 * Ambient marks for VORIX — spider-web geometry (threads + rings).
 * Motion stays slow and low-contrast.
 */
export type ArtVariant =
  | "cosmos"
  | "field"
  | "galaxy"
  | "emblem"
  | "constellation"
  | "system"
  | "orbit"
  | "comet"
  | "tide"
  | "eclipse";

export interface VorixMotionArtProps {
  variant?: ArtVariant;
  className?: string;
  title?: string;
}

export function VorixMotionArt({
  variant = "cosmos",
  className,
  title,
}: VorixMotionArtProps) {
  const id = useId().replace(/:/g, "");
  switch (variant) {
    case "galaxy":
    case "emblem":
      return (
        <SpiderWebEmblem
          uid={`${id}-emblem`}
          className={cn("gm-art pointer-events-none", className)}
          title={title}
        />
      );
    case "constellation":
      return <WebSpan uid={id} className={className} title={title} />;
    case "system":
    case "orbit":
      return (
        <SpiderWebMark
          uid={`${id}-orbit`}
          className={cn("gm-art pointer-events-none", className)}
          size={120}
          rays={8}
          rings={4}
          ambient={false}
          orbit
          title={title}
        />
      );
    case "comet":
      return <WebTrail uid={id} className={className} title={title} />;
    case "tide":
      return <WebBands uid={id} className={className} title={title} />;
    case "eclipse":
      return (
        <SpiderWebMark
          uid={`${id}-lens`}
          className={cn("gm-art pointer-events-none", className)}
          size={120}
          rays={10}
          rings={5}
          ambient
          orbit
          title={title}
        />
      );
    case "cosmos":
    case "field":
    default:
      return (
        <SpiderWebField
          uid={`${id}-field`}
          className={cn("gm-art pointer-events-none absolute inset-0 h-full w-full", className)}
          title={title}
        />
      );
  }
}

type ArtBase = { uid: string; className?: string; title?: string };

/** Horizontal fragment of web — library constellation */
function WebSpan({ uid, className, title }: ArtBase) {
  const g = `${uid}-span`;
  return (
    <svg
      className={cn("gm-art pointer-events-none", className)}
      viewBox="0 0 220 72"
      fill="none"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.2" />
          <stop offset="45%" stopColor="var(--color-accent)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      {/* Radial spokes from a hub, clipped to a strip */}
      <g stroke={`url(#${g})`} strokeLinecap="round">
        {[
          [40, 36, 8, 12],
          [40, 36, 70, 8],
          [40, 36, 110, 20],
          [40, 36, 150, 40],
          [40, 36, 190, 28],
          [40, 36, 70, 58],
          [40, 36, 130, 60],
        ].map(([x1, y1, x2, y2], i) => (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            strokeWidth={i === 0 ? 1.4 : 1.1}
            strokeOpacity={0.45 + (i % 3) * 0.12}
            className="gm-art-draw"
          />
        ))}
      </g>
      <path
        d="M70 18 Q110 36 150 22 Q170 36 190 28"
        stroke={`url(#${g})`}
        strokeWidth="1.1"
        strokeOpacity="0.55"
        fill="none"
      />
      <path
        d="M70 54 Q120 40 160 52"
        stroke={`url(#${g})`}
        strokeWidth="1"
        strokeOpacity="0.4"
        fill="none"
      />
      {[
        [40, 36, 3.2, true],
        [70, 18, 2.2, false],
        [110, 36, 2.4, true],
        [150, 22, 2.2, false],
        [190, 28, 2.6, true],
        [130, 60, 2, false],
      ].map(([x, y, r, accent], i) => (
        <circle
          key={i}
          cx={x as number}
          cy={y as number}
          r={r as number}
          fill={accent ? "var(--color-accent)" : "var(--color-neon)"}
          opacity="0.85"
          className="gm-art-breathe"
        />
      ))}
    </svg>
  );
}

/** Scanning thread across nodes */
function WebTrail({ uid, className, title }: ArtBase) {
  const g = `${uid}-trail`;
  return (
    <svg
      className={cn("gm-art pointer-events-none", className)}
      viewBox="0 0 220 48"
      fill="none"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0" />
          <stop offset="40%" stopColor="var(--color-accent)" stopOpacity="0.5" />
          <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path
        d="M12 28 L48 16 L88 32 L128 14 L168 30 L204 20"
        stroke="var(--color-border-strong)"
        strokeOpacity="0.4"
        strokeWidth="1"
        fill="none"
      />
      <path
        d="M12 28 L48 16 L88 32 L128 14 L168 30 L204 20"
        stroke={`url(#${g})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray="14 200"
        className="gm-art-scan"
      />
      {[12, 48, 88, 128, 168, 204].map((x, i) => {
        const ys = [28, 16, 32, 14, 30, 20];
        return (
          <circle
            key={x}
            cx={x}
            cy={ys[i]}
            r={i === 5 ? 4 : 2.2}
            fill={i % 2 === 0 ? "var(--color-accent)" : "var(--color-neon)"}
            opacity="0.85"
          />
        );
      })}
      {/* short radial whiskers at nodes — web DNA */}
      <g stroke="var(--color-accent)" strokeOpacity="0.35" strokeWidth="0.9">
        <line x1="88" y1="32" x2="88" y2="42" />
        <line x1="128" y1="14" x2="136" y2="8" />
        <line x1="168" y1="30" x2="176" y2="38" />
      </g>
    </svg>
  );
}

/** Layered arc bands like web segments */
function WebBands({ uid, className, title }: ArtBase) {
  const g = `${uid}-bands`;
  return (
    <svg
      className={cn("gm-art pointer-events-none", className)}
      viewBox="0 0 240 64"
      fill="none"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      aria-label={title}
    >
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0" />
          <stop offset="30%" stopColor="var(--color-accent)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M20 32 Q70 8 120 32 T220 32"
        stroke={`url(#${g})`}
        strokeWidth="1.4"
        className="gm-art-sheen"
        fill="none"
      />
      <path
        d="M28 40 Q80 18 130 40 T212 40"
        stroke={`url(#${g})`}
        strokeWidth="1.15"
        opacity="0.7"
        className="gm-art-sheen-delay"
        fill="none"
      />
      <path
        d="M36 48 Q90 28 140 48 T204 48"
        stroke={`url(#${g})`}
        strokeWidth="1"
        opacity="0.45"
        className="gm-art-sheen"
        fill="none"
      />
      {/* radial stubs from center — web suggestion */}
      <g stroke="var(--color-accent)" strokeOpacity="0.4" strokeWidth="1">
        <line x1="120" y1="32" x2="120" y2="12" />
        <line x1="120" y1="32" x2="148" y2="20" />
        <line x1="120" y1="32" x2="92" y2="20" />
      </g>
      <circle cx="120" cy="32" r="3" fill="var(--color-neon)" className="gm-art-breathe" />
    </svg>
  );
}
