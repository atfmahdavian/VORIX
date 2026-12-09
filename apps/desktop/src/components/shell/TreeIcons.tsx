import { useId, type ReactNode } from "react";

/** Compact SVG marks for the repository library tree. */

type IconProps = {
  className?: string;
  title?: string;
};

export function FolderIcon({ open = false, className }: IconProps & { open?: boolean }) {
  const gid = useId().replace(/:/g, "");
  const face = `gm-folder-${gid}`;
  return (
    <svg
      className={className}
      width="16"
      height="14"
      viewBox="0 0 16 14"
      aria-hidden
      fill="none"
    >
      <defs>
        <linearGradient id={face} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      {open ? (
        <>
          <path
            d="M1.4 3.1A1.4 1.4 0 0 1 2.8 1.7h3.1l1.15 1.25H13.2A1.3 1.3 0 0 1 14.5 4.25V5.1H1.4V3.1Z"
            fill={`url(#${face})`}
            opacity="0.55"
          />
          <path
            d="M1.5 5.05h13c.55 0 1 .42 1.05.96l.35 5.1A1.35 1.35 0 0 1 14.55 12.5H1.45A1.35 1.35 0 0 1 .1 11.1l.35-5.1A1 1 0 0 1 1.5 5.05Z"
            fill={`url(#${face})`}
          />
          <path
            d="M2.2 6.2h11.6"
            stroke="var(--color-bg-elevated)"
            strokeOpacity="0.35"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </>
      ) : (
        <>
          <path
            d="M1.4 3.05A1.35 1.35 0 0 1 2.75 1.7h3.05L7 3H13.1A1.3 1.3 0 0 1 14.4 4.3v6.9A1.4 1.4 0 0 1 13 12.6H2.8A1.4 1.4 0 0 1 1.4 11.2V3.05Z"
            fill={`url(#${face})`}
          />
          <path
            d="M1.55 5.35H14.3"
            stroke="var(--color-bg-elevated)"
            strokeOpacity="0.28"
            strokeWidth="0.9"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export function RepoIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 15 15"
      aria-hidden
      fill="none"
    >
      <rect
        x="1.6"
        y="1.6"
        width="11.8"
        height="11.8"
        rx="3.2"
        stroke="currentColor"
        strokeWidth="1.35"
        opacity="0.9"
      />
      <circle cx="5.1" cy="5.2" r="1.15" fill="currentColor" />
      <circle cx="5.1" cy="9.7" r="1.15" fill="currentColor" />
      <path
        d="M5.1 6.35v2.2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M5.1 5.2h3.35c1.15 0 1.9.75 1.9 1.85V9.7"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10.35" cy="9.7" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function BranchIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden
      fill="none"
    >
      <circle cx="2.4" cy="2.3" r="1.15" fill="currentColor" />
      <circle cx="2.4" cy="7.7" r="1.15" fill="currentColor" />
      <circle cx="7.6" cy="5" r="1.15" fill="currentColor" />
      <path
        d="M2.4 3.45v2.9M2.4 5h2.55c1.05 0 1.75.55 1.75 1.45V7.7"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden
      fill="none"
    >
      <path
        d="M3.35 1.75 6.85 5 3.35 8.25"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function GripIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="10"
      height="14"
      viewBox="0 0 10 14"
      aria-hidden
      fill="currentColor"
    >
      <circle cx="3" cy="2.5" r="1.05" opacity="0.7" />
      <circle cx="7" cy="2.5" r="1.05" opacity="0.7" />
      <circle cx="3" cy="7" r="1.05" opacity="0.85" />
      <circle cx="7" cy="7" r="1.05" opacity="0.85" />
      <circle cx="3" cy="11.5" r="1.05" opacity="0.7" />
      <circle cx="7" cy="11.5" r="1.05" opacity="0.7" />
    </svg>
  );
}

export function TreeHeaderIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden
      fill="none"
    >
      <circle cx="3" cy="3" r="1.35" fill="currentColor" />
      <circle cx="3" cy="7" r="1.35" fill="currentColor" />
      <circle cx="3" cy="11" r="1.35" fill="currentColor" />
      <circle cx="10.5" cy="7" r="1.35" fill="currentColor" opacity="0.85" />
      <path
        d="M4.4 3H7.2c1.2 0 1.8.55 1.8 1.55V7M4.4 7h4.6M4.4 11H7.2c1.2 0 1.8-.55 1.8-1.55V7"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.75"
      />
    </svg>
  );
}

export function PlusFolderIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden
      fill="none"
    >
      <path
        d="M1.5 4.1A1.4 1.4 0 0 1 2.9 2.7h2.7L6.7 3.9H11.1A1.3 1.3 0 0 1 12.4 5.2v5.4A1.4 1.4 0 0 1 11 12H2.9A1.4 1.4 0 0 1 1.5 10.6V4.1Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M7 6.2v3.2M5.4 7.8h3.2"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SelectRowsIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden
      fill="none"
    >
      <rect
        x="1.75"
        y="2.25"
        width="3"
        height="3"
        rx="0.6"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M6.5 3.75h5.25M1.75 7.75h3M6.5 7.75h5.25M1.75 11.25h3M6.5 11.25h5.25"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M2.35 3.75 3.05 4.35 4.2 2.9"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowUpIcon({ className }: IconProps) {
  return (
    <svg className={className} width="8" height="8" viewBox="0 0 8 8" aria-hidden fill="none">
      <path
        d="M4 6.2V1.8M2.2 3.4 4 1.7l1.8 1.7"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ArrowDownIcon({ className }: IconProps) {
  return (
    <svg className={className} width="8" height="8" viewBox="0 0 8 8" aria-hidden fill="none">
      <path
        d="M4 1.8v4.4M2.2 4.6 4 6.3l1.8-1.7"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function OpenRepoActionIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none">
      <rect
        x="2"
        y="2"
        width="12"
        height="12"
        rx="3"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <circle cx="5.5" cy="5.6" r="1" fill="currentColor" />
      <circle cx="5.5" cy="10.4" r="1" fill="currentColor" />
      <path
        d="M5.5 6.6v2.6M5.5 5.6H8.7c.95 0 1.55.55 1.55 1.4v3.4"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <circle cx="10.25" cy="10.4" r="1" fill="currentColor" />
    </svg>
  );
}

export function ImportManyActionIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none">
      <path
        d="M1.8 4.2A1.3 1.3 0 0 1 3.1 2.9h2.5L6.7 4.1h6.1A1.2 1.2 0 0 1 14 5.3v6.2A1.3 1.3 0 0 1 12.7 12.8H3.1A1.3 1.3 0 0 1 1.8 11.5V4.2Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <circle cx="5.4" cy="8.6" r="0.9" fill="currentColor" />
      <circle cx="8" cy="8.6" r="0.9" fill="currentColor" />
      <circle cx="10.6" cy="8.6" r="0.9" fill="currentColor" />
    </svg>
  );
}

export function CloneActionIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none">
      <path
        d="M8 2.4v7.2"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M5.1 7.1 8 9.9l2.9-2.8"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.2 12.4h9.6"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InitActionIcon({ className }: IconProps) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none">
      <circle cx="8" cy="8" r="5.4" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M8 5.3v5.4M5.3 8h5.4"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Menu action glyphs — 14×14, stroke-based */
function menuSvg(className: string | undefined, children: ReactNode) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function MenuOpenIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M2.5 3.2h9M2.5 7h6.5M2.5 10.8h9"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M9.2 5.6 11.5 7l-2.3 1.4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  );
}

export function MenuMoveIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M2.2 4.2h6.2M8.4 2.6 10.2 4.2 8.4 5.8"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.8 9.8H5.6M5.6 8.2 3.8 9.8 5.6 11.4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  );
}

export function MenuRemoveIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <path
      d="M3.2 3.2 10.8 10.8M10.8 3.2 3.2 10.8"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
    />,
  );
}

export function MenuFetchIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M7 2.4v6.8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M4.2 6.4 7 9.2l2.8-2.8"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.8 11.6h8.4"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </>,
  );
}

export function MenuPullIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M7 2.2v7.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M4 6.6 7 9.6l3-3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="11.6" r="0.9" fill="currentColor" />
    </>,
  );
}

export function MenuPushIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M7 11.8V4.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M4 7.4 7 4.4l3 3"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="2.4" r="0.9" fill="currentColor" />
    </>,
  );
}

export function MenuRenameIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M2.4 11.2h9.2"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M8.6 2.6 11.4 5.4 5.2 11.6H2.4V8.8Z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </>,
  );
}

export function MenuSubfolderIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M1.8 4.1A1.1 1.1 0 0 1 2.9 3h2.2L6 4.1h5.1A1.1 1.1 0 0 1 12.2 5.2v5.1A1.2 1.2 0 0 1 11 11.5H2.9A1.1 1.1 0 0 1 1.8 10.4V4.1Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M7 6.4v3M5.5 7.9h3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </>,
  );
}

export function MenuMoveHereIcon({ className }: IconProps) {
  return menuSvg(
    className,
    <>
      <path
        d="M2 7h7.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M7.2 4.4 9.8 7l-2.6 2.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 3.2v7.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </>,
  );
}

function navSvg(className: string | undefined, children: ReactNode) {
  return (
    <svg
      className={className}
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Primary shell nav — home / overview */
export function NavHomeIcon({ className }: IconProps) {
  return navSvg(
    className,
    <>
      <path
        d="M3.2 8.1 9 3.4l5.8 4.7"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.7 7.6v6.2c0 .55.45 1 1 1h2.2v-3.1h2.2v3.1h2.2c.55 0 1-.45 1-1V7.6"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  );
}

/** Primary shell nav — changes / working tree */
export function NavChangesIcon({ className }: IconProps) {
  return navSvg(
    className,
    <>
      <path
        d="M5.2 3.2h5.4L14 6.6v8.2c0 .55-.45 1-1 1H5.2c-.55 0-1-.45-1-1V4.2c0-.55.45-1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M10.4 3.3V6.5h3.1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.6 10.2h4.8M6.6 12.6h3.2"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </>,
  );
}

/** Primary shell nav — settings */
export function NavSettingsIcon({ className }: IconProps) {
  return navSvg(
    className,
    <>
      <circle cx="9" cy="9" r="2.15" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M9 2.6v1.5M9 13.9v1.5M2.6 9h1.5M13.9 9h1.5M4.35 4.35l1.06 1.06M12.59 12.59l1.06 1.06M13.65 4.35l-1.06 1.06M5.41 12.59l-1.06 1.06"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </>,
  );
}

/** Collapse the sidebar into the rail */
export function SidebarCollapseIcon({ className }: IconProps) {
  return navSvg(
    className,
    <>
      <rect
        x="2.4"
        y="3.2"
        width="13.2"
        height="11.6"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M7.2 3.2v11.6" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M11.6 7.1 9.4 9l2.2 1.9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  );
}

/** Expand the rail back to the full sidebar */
export function SidebarExpandIcon({ className }: IconProps) {
  return navSvg(
    className,
    <>
      <rect
        x="2.4"
        y="3.2"
        width="13.2"
        height="11.6"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M7.2 3.2v11.6" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M9.2 7.1 11.4 9l-2.2 1.9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>,
  );
}
