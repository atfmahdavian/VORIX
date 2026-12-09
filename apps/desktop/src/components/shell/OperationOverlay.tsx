import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOperationStore } from "@/stores/operation-store";

/**
 * Full-screen lock for fetch / pull / push and friends.
 * The overlay covers the shell, swallows pointer and keyboard input, and shows
 * what Git is doing plus how long it has been running.
 */
export function OperationOverlay() {
  const { t } = useTranslation();
  const depth = useOperationStore((s) => s.depth);
  const verb = useOperationStore((s) => s.verb);
  const detail = useOperationStore((s) => s.detail);
  const startedAt = useOperationStore((s) => s.startedAt);
  const [elapsed, setElapsed] = useState(0);

  const active = depth > 0 && startedAt !== null;

  useEffect(() => {
    if (!active || !startedAt) {
      setElapsed(0);
      return;
    }
    setElapsed(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    const timer = window.setInterval(() => {
      setElapsed(Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active, startedAt]);

  // Lock the keyboard too: no shortcuts while a network operation runs.
  useEffect(() => {
    if (!active) return;
    const block = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", block, true);
    window.addEventListener("keyup", block, true);
    document.body.style.cursor = "progress";
    return () => {
      window.removeEventListener("keydown", block, true);
      window.removeEventListener("keyup", block, true);
      document.body.style.removeProperty("cursor");
    };
  }, [active]);

  if (!active) return null;

  const title = t(`operation.${verb}`, {
    defaultValue: t("operation.working", { defaultValue: "Working…" }),
  });

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-[color-mix(in_srgb,var(--color-bg)_72%,transparent)] backdrop-blur-[3px]"
      role="alertdialog"
      aria-modal="true"
      aria-busy="true"
      aria-live="assertive"
      aria-label={title}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="gm-glass-strong gm-pop-in w-[min(24rem,calc(100vw-2.5rem))] rounded-[var(--radius-lg)] border border-[var(--color-border)] px-5 py-4 shadow-[var(--shadow-lg)]">
        <div className="flex items-center gap-3">
          <span className="gm-op-spinner" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold tracking-tight text-[var(--color-text)]">
              {title}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
              {detail ?? t("operation.hint")}
            </p>
          </div>
          <span className="shrink-0 forge-mono text-[11px] tabular-nums text-[var(--color-text-subtle)]">
            {elapsed}s
          </span>
        </div>

        <div className="gm-op-bar mt-3.5" aria-hidden>
          <span />
        </div>

        <p className="mt-2.5 text-[10px] leading-relaxed text-[var(--color-text-subtle)]">
          {t("operation.hint")}
        </p>
      </div>
    </div>
  );
}
