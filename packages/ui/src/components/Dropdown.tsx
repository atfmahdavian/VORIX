import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";
import { Button } from "./Button";

export interface DropdownItem {
  id: string;
  label: string;
  /** Secondary line under the label */
  hint?: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
}

export interface DropdownProps {
  label: string;
  items: DropdownItem[];
  className?: string;
  trigger?: ReactNode;
  /** Optional heading inside the menu panel */
  menuTitle?: string;
  menuSubtitle?: string;
  align?: "start" | "end";
  /** Accessible name when using the default more-trigger */
  ariaLabel?: string;
}

type MenuCoords = { top: number; left: number; width: number };

function sameCoords(a: MenuCoords | null, b: MenuCoords): boolean {
  return (
    a !== null &&
    a.top === b.top &&
    a.left === b.left &&
    a.width === b.width
  );
}

export function Dropdown({
  label,
  items,
  className,
  trigger,
  menuTitle,
  menuSubtitle,
  align = "end",
  ariaLabel,
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const alignRef = useRef(align);
  alignRef.current = align;
  const menuId = useId();

  const updatePosition = () => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const menuEl = menuRef.current;
    const menuWidth = Math.max(220, menuEl?.offsetWidth ?? 220);
    const gap = 6;
    const pad = 8;
    const currentAlign = alignRef.current;
    const maxMenuHeight = Math.min(320, window.innerHeight - pad * 2);
    const menuHeight = Math.min(menuEl?.offsetHeight ?? maxMenuHeight, maxMenuHeight);

    let left = currentAlign === "end" ? rect.right - menuWidth : rect.left;
    left = Math.min(Math.max(pad, left), window.innerWidth - menuWidth - pad);

    const spaceBelow = window.innerHeight - pad - (rect.bottom + gap);
    const spaceAbove = rect.top - gap - pad;
    let top = rect.bottom + gap;
    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
      top = Math.max(pad, rect.top - gap - menuHeight);
    }
    top = Math.min(top, window.innerHeight - pad - Math.min(menuHeight, maxMenuHeight));
    top = Math.max(pad, top);

    const next: MenuCoords = {
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(menuWidth),
    };
    setCoords((prev) => (sameCoords(prev, next) ? prev : next));
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const id = requestAnimationFrame(() => updatePosition());
    return () => cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    // Close when the page/sidebar scrolls, but allow scrolling inside the menu
    // itself (tall folder menus need an internal scroll to reach Rename/Delete).
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current?.contains(target)) return;
      if (target === menuRef.current) return;
      setOpen(false);
    };
    const onResize = () => updatePosition();

    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setCoords(null);
  }, [open]);

  const menuStyle: CSSProperties | undefined = coords
    ? {
        position: "fixed",
        top: coords.top,
        left: coords.left,
        minWidth: Math.max(200, coords.width),
      }
    : { position: "fixed", top: -9999, left: -9999, visibility: "hidden" };

  const useMoreTrigger = !trigger && (label === "⋯" || label === "…");

  const menu =
    open && typeof document !== "undefined"
      ? createPortal(
          <ul
            ref={menuRef}
            id={menuId}
            role="menu"
            style={menuStyle}
            className="gm-menu"
          >
            {menuTitle ? (
              <li className="gm-menu-header" role="presentation">
                <span className="gm-menu-header-title">{menuTitle}</span>
                {menuSubtitle ? (
                  <span className="gm-menu-header-sub">{menuSubtitle}</span>
                ) : null}
              </li>
            ) : null}
            {items.map((item) => (
              <li key={item.id} role="none">
                {item.separatorBefore ? (
                  <div className="gm-menu-sep" role="separator" />
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  className={cn(
                    "gm-menu-item",
                    item.danger && "gm-menu-item--danger",
                    item.disabled && "gm-menu-item--disabled",
                  )}
                  onClick={(event) => {
                    event.stopPropagation();
                    if (item.disabled) return;
                    item.onSelect();
                    setOpen(false);
                  }}
                >
                  <span className="gm-menu-item-icon" aria-hidden>
                    {item.icon ?? <BulletGlyph danger={item.danger} />}
                  </span>
                  <span className="gm-menu-item-text">
                    <span className="gm-menu-item-label">{item.label}</span>
                    {item.hint ? (
                      <span className="gm-menu-item-hint">{item.hint}</span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )
      : null;

  return (
    <div ref={rootRef} className={cn("relative inline-flex", className)}>
      {trigger ? (
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={ariaLabel ?? label}
          className="inline-flex"
          onClick={(event) => {
            event.stopPropagation();
            setOpen((value) => !value);
          }}
        >
          {trigger}
        </button>
      ) : useMoreTrigger ? (
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={ariaLabel ?? "Open menu"}
          data-open={open}
          className="gm-menu-trigger"
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((value) => !value);
          }}
        >
          <MoreGlyph />
        </button>
      ) : (
        <Button
          ref={triggerRef}
          variant="secondary"
          size="sm"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          className={cn(className?.includes("w-full") && "w-full")}
          onClick={() => setOpen((value) => !value)}
        >
          {label}
        </Button>
      )}
      {menu}
    </div>
  );
}

function MoreGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
      <circle cx="7" cy="3" r="1.15" />
      <circle cx="7" cy="7" r="1.15" />
      <circle cx="7" cy="11" r="1.15" />
    </svg>
  );
}

function BulletGlyph({ danger }: { danger?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <circle
        cx="7"
        cy="7"
        r="2.2"
        fill={danger ? "var(--color-danger)" : "var(--color-accent)"}
        opacity="0.85"
      />
    </svg>
  );
}
