import { useEffect } from "react";
import { useFeedbackStore } from "@/stores/feedback-store";

export function ActionFeedback() {
  const current = useFeedbackStore((s) => s.current);
  const clear = useFeedbackStore((s) => s.clear);

  useEffect(() => {
    if (!current) return;
    // Keep action toasts visible longer so Push / Retry is usable.
    const ms =
      current.tone === "error" ? 8_000 : current.action ? 10_000 : 4_000;
    const timer = window.setTimeout(() => clear(), ms);
    return () => window.clearTimeout(timer);
  }, [current, clear]);

  if (!current) return null;

  const toneClass =
    current.tone === "success"
      ? "border-[var(--color-success)]/40 bg-[var(--color-success-muted)] text-[var(--color-success)]"
      : current.tone === "error"
        ? "border-[var(--color-danger)]/40 bg-[var(--color-danger-muted)] text-[var(--color-danger)]"
        : "border-[var(--color-border)] bg-[var(--color-bg-elevated)] text-[var(--color-text)]";

  return (
    <div
      className="pointer-events-none absolute bottom-3 end-3 z-[var(--z-toast)] max-w-sm"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto rounded-[var(--radius-md)] border px-3 py-2 shadow-[var(--shadow-md)] ${toneClass}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium">{current.title}</p>
            {current.detail ? (
              <p className="mt-0.5 text-[11px] opacity-90">{current.detail}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {current.action ? (
              <button
                type="button"
                className="rounded-[var(--radius-sm)] bg-[var(--color-bg)]/50 px-2 py-0.5 text-[11px] font-semibold underline-offset-2 hover:underline"
                onClick={() => {
                  const action = current.action;
                  clear();
                  action?.();
                }}
              >
                {current.actionLabel ?? "Retry"}
              </button>
            ) : null}
            <button
              type="button"
              className="text-[11px] opacity-70 hover:opacity-100"
              onClick={clear}
              aria-label="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
