import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { cn } from "../lib/cn";
import type { DropdownItem } from "./Dropdown";

export type ContextMenuItem = DropdownItem;

export interface ContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  onClose: () => void;
  menuTitle?: string;
  menuSubtitle?: string;
}

type MenuCoords = { top: number; left: number; width: number };

export function ContextMenu({
  open,
  x,
  y,
  items,
  onClose,
  menuTitle,
  menuSubtitle,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLUListElement>(null);
  const menuId = useId();
  const coordsRef = useRef<MenuCoords | null>(null);

  const updatePosition = () => {
    const menuEl = menuRef.current;
    if (!menuEl) return;
    const pad = 8;
    const menuWidth = Math.max(220, menuEl.offsetWidth || 220);
    const maxMenuHeight = Math.min(360, window.innerHeight - pad * 2);
    const menuHeight = Math.min(menuEl.offsetHeight || maxMenuHeight, maxMenuHeight);

    let left = x;
    left = Math.min(Math.max(pad, left), window.innerWidth - menuWidth - pad);

    let top = y;
    if (top + menuHeight > window.innerHeight - pad) {
      top = Math.max(pad, y - menuHeight);
    }
    top = Math.min(Math.max(pad, top), window.innerHeight - pad - Math.min(menuHeight, maxMenuHeight));

    const next = {
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(menuWidth),
    };
    coordsRef.current = next;
    menuEl.style.top = `${next.top}px`;
    menuEl.style.left = `${next.left}px`;
    menuEl.style.minWidth = `${Math.max(200, next.width)}px`;
  };

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const id = requestAnimationFrame(() => updatePosition());
    return () => cancelAnimationFrame(id);
  }, [open, x, y, items]);

  useEffect(() => {
    if (!open) return;

    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onScroll = () => onClose();
    const onResize = () => onClose();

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
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <ul
      ref={menuRef}
      id={menuId}
      role="menu"
      style={{
        position: "fixed",
        top: y,
        left: x,
        visibility: coordsRef.current ? "visible" : "hidden",
      }}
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
              onClose();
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
