import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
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
  const menuId = useId();

  const updatePosition = () => {
    const triggerEl = triggerRef.current;
    const menuEl = menuRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const menuWidth = menuEl?.offsetWidth ?? 220;
    const menuHeight = menuEl?.offsetHeight ?? 0;
    const gap = 6;
    const pad = 8;

    let left =
      align === "end" ? rect.right - menuWidth : rect.left;
    left = Math.min(Math.max(pad, left), window.innerWidth - menuWidth - pad);

    let top = rect.bottom + gap;
    if (top + menuHeight > window.innerHeight - pad && rect.top > menuHeight + gap) {
      top = rect.top - menuHeight - gap;
    }
    top = Math.max(pad, top);

    setCoords({ top, left, width: menuWidth });
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    // measure again after paint for accurate height
    const id = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(id);
  }, [open, align, items, menuTitle]);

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
    const onReposition = () => updatePosition();
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, align]);

  const menuStyle: CSSProperties | undefined = coords
    ? {
        position: "fixed",
        top: coords.top,
        left: coords.left,
        minWidth: Math.max(200, coords.width),
      }
    : { position: "fixed", top: -9999, left: -9999, visibility: "hidden" };

  const useMoreTrigger = !trigger && (label === "⋯" || label === "…");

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
            event.preventDefault();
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

      {open ? (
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
        </ul>
      ) : null}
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
