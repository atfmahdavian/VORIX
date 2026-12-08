import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@gitmanager/ui";
import { readLayoutSizes, writeLayoutSizes } from "@/lib/layout-storage";

export type ResizablePane = {
  id: string;
  /** Initial width in px when not flex. */
  defaultSize: number;
  minSize?: number;
  maxSize?: number;
  /** Fills remaining space (only one flex pane is typical). */
  flex?: boolean;
  className?: string;
  children: ReactNode;
};

export type ResizableColumnsProps = {
  panes: ResizablePane[];
  storageKey?: string;
  className?: string;
  /** Hide gutters / stack vertically below this width (default 900). */
  stackBelow?: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function rtlFactor() {
  return document.documentElement.dir === "rtl" ? -1 : 1;
}

/**
 * Horizontal split panes with drag gutters. Widths persist in localStorage when storageKey is set.
 */
export function ResizableColumns({
  panes,
  storageKey,
  className,
  stackBelow = 900,
}: ResizableColumnsProps) {
  const defaults = useMemo(() => panes.map((pane) => pane.defaultSize), [panes]);
  const [sizes, setSizes] = useState<number[]>(() => {
    if (!storageKey) return defaults;
    const saved = readLayoutSizes(storageKey);
    if (!saved || saved.length !== panes.length) return defaults;
    return panes.map((pane, index) => {
      const min = pane.minSize ?? 160;
      const max = pane.maxSize ?? 720;
      return clamp(saved[index] ?? pane.defaultSize, min, max);
    });
  });
  const [stacked, setStacked] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    index: number;
    /** When true, dragging right shrinks the pane (gutter is on the left of a fixed pane). */
    invert: boolean;
    startX: number;
    startSize: number;
  } | null>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => setStacked(el.clientWidth < stackBelow);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [stackBelow]);

  useEffect(() => {
    if (!storageKey) return;
    writeLayoutSizes(storageKey, sizes);
  }, [sizes, storageKey]);

  const onPointerMove = useCallback(
    (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const pane = panes[drag.index];
      if (!pane || pane.flex) return;
      const raw = (event.clientX - drag.startX) * rtlFactor();
      const delta = drag.invert ? -raw : raw;
      const min = pane.minSize ?? 160;
      const max = pane.maxSize ?? 720;
      const next = clamp(drag.startSize + delta, min, max);
      setSizes((current) => {
        if (current[drag.index] === next) return current;
        const copy = [...current];
        copy[drag.index] = next;
        return copy;
      });
    },
    [panes],
  );

  const stopDrag = useCallback(() => {
    dragRef.current = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", stopDrag);
  }, [onPointerMove]);

  /** Gutter sits after `leftIndex`. Prefer resizing a fixed neighbor. */
  const startDrag = (leftIndex: number, event: ReactPointerEvent) => {
    if (stacked) return;
    const left = panes[leftIndex];
    const right = panes[leftIndex + 1];
    let index = leftIndex;
    let invert = false;
    if (left && !left.flex) {
      index = leftIndex;
      invert = false;
    } else if (right && !right.flex) {
      index = leftIndex + 1;
      invert = true;
    } else {
      return;
    }
    const pane = panes[index];
    if (!pane) return;
    event.preventDefault();
    dragRef.current = {
      index,
      invert,
      startX: event.clientX,
      startSize: sizes[index] ?? pane.defaultSize,
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", stopDrag);
  };

  useEffect(() => () => stopDrag(), [stopDrag]);

  return (
    <div
      ref={rootRef}
      className={cn(
        stacked ? "flex min-h-0 flex-1 flex-col" : "flex min-h-0 flex-1 flex-row",
        className,
      )}
    >
      {panes.map((pane, index) => {
        const isLast = index === panes.length - 1;
        const width = sizes[index] ?? pane.defaultSize;
        const style: CSSProperties = stacked
          ? { minHeight: pane.flex ? 0 : undefined, flex: pane.flex ? "1 1 auto" : undefined }
          : pane.flex
            ? { flex: "1 1 0%", minWidth: pane.minSize ?? 200 }
            : { width, minWidth: pane.minSize ?? 160, maxWidth: pane.maxSize ?? 720, flex: "0 0 auto" };

        return (
          <div key={pane.id} className="contents">
            <div
              className={cn(
                "forge-pane flex min-h-0 flex-col overflow-hidden",
                stacked && !isLast && "min-h-48",
                stacked && pane.flex && "min-h-64 flex-1",
                !stacked && isLast && "border-e-0",
                pane.className,
              )}
              style={style}
            >
              {pane.children}
            </div>
            {!isLast && !stacked ? (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label={`Resize ${pane.id}`}
                tabIndex={0}
                className="gm-split-gutter group relative z-[1] w-1.5 shrink-0 cursor-col-resize bg-transparent"
                onPointerDown={(event) => startDrag(index, event)}
                onKeyDown={(event) => {
                  const left = panes[index];
                  const right = panes[index + 1];
                  const targetIndex =
                    left && !left.flex ? index : right && !right.flex ? index + 1 : -1;
                  const target = targetIndex >= 0 ? panes[targetIndex] : null;
                  if (!target || target.flex) return;
                  const invert = targetIndex !== index;
                  const step = event.shiftKey ? 24 : 8;
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    const raw =
                      (event.key === "ArrowRight" ? step : -step) * rtlFactor();
                    const delta = invert ? -raw : raw;
                    const min = target.minSize ?? 160;
                    const max = target.maxSize ?? 720;
                    setSizes((current) => {
                      const copy = [...current];
                      copy[targetIndex] = clamp(
                        (current[targetIndex] ?? target.defaultSize) + delta,
                        min,
                        max,
                      );
                      return copy;
                    });
                  }
                }}
              >
                <span className="pointer-events-none absolute inset-y-0 start-1/2 w-px -translate-x-1/2 bg-[var(--color-border)] transition-colors group-hover:bg-[var(--color-accent)] group-focus-visible:bg-[var(--color-accent)]" />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Edge drag handle for a single left panel (e.g. sidebar). */
export function ResizeEdge({
  value,
  min = 200,
  max = 480,
  onChange,
  storageKey,
  disabled,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  storageKey?: string;
  disabled?: boolean;
}) {
  const dragRef = useRef<{ startX: number; start: number } | null>(null);

  useEffect(() => {
    if (!storageKey) return;
    writeLayoutSizes(storageKey, [value]);
  }, [storageKey, value]);

  const onPointerMove = useCallback(
    (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      onChange(
        clamp(drag.start + (event.clientX - drag.startX) * rtlFactor(), min, max),
      );
    },
    [max, min, onChange],
  );

  const stopDrag = useCallback(() => {
    dragRef.current = null;
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", stopDrag);
  }, [onPointerMove]);

  useEffect(() => () => stopDrag(), [stopDrag]);

  if (disabled) return null;

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      tabIndex={0}
      className="gm-split-gutter group absolute inset-y-0 -end-1 z-[2] w-2 cursor-col-resize"
      onPointerDown={(event) => {
        event.preventDefault();
        dragRef.current = { startX: event.clientX, start: value };
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", stopDrag);
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 24 : 8;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          const delta =
            (event.key === "ArrowRight" ? step : -step) * rtlFactor();
          onChange(clamp(value + delta, min, max));
        }
      }}
    >
      <span className="pointer-events-none absolute inset-y-0 start-1/2 w-px -translate-x-1/2 bg-transparent transition-colors group-hover:bg-[var(--color-accent)] group-focus-visible:bg-[var(--color-accent)]" />
    </div>
  );
}
