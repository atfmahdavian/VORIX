import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, cn } from "@gitmanager/ui";
import { branding } from "@gitmanager/design-tokens";
import { useUiStore, type AppView } from "@/stores/ui-store";

type TourStepDef = {
  id: string;
  titleKey: string;
  bodyKey: string;
  target?: string;
  view?: AppView;
};

const STEP_DEFS: TourStepDef[] = [
  {
    id: "intro",
    titleKey: "tour.introTitle",
    bodyKey: "tour.introBody",
    view: "dashboard",
  },
  {
    id: "home",
    titleKey: "tour.homeTitle",
    bodyKey: "tour.homeBody",
    target: "tour-nav-home",
    view: "dashboard",
  },
  {
    id: "library",
    titleKey: "tour.libraryTitle",
    bodyKey: "tour.libraryBody",
    target: "tour-library",
    view: "dashboard",
  },
  {
    id: "add",
    titleKey: "tour.addTitle",
    bodyKey: "tour.addBody",
    target: "tour-add-repo",
    view: "dashboard",
  },
  {
    id: "changes",
    titleKey: "tour.changesTitle",
    bodyKey: "tour.changesBody",
    target: "tour-nav-changes",
    view: "dashboard",
  },
  {
    id: "modes",
    titleKey: "tour.modesTitle",
    bodyKey: "tour.modesBody",
    target: "tour-repo-modes",
    view: "repository",
  },
  {
    id: "git-path",
    titleKey: "tour.gitTitle",
    bodyKey: "tour.gitBody",
    target: "tour-settings-git",
    view: "settings",
  },
  {
    id: "identity",
    titleKey: "tour.identityTitle",
    bodyKey: "tour.identityBody",
    target: "tour-settings-identity",
    view: "settings",
  },
  {
    id: "done",
    titleKey: "tour.doneTitle",
    bodyKey: "tour.doneBody",
    view: "dashboard",
  },
];

type Spot = { top: number; left: number; width: number; height: number };

export function GuidedTour() {
  const { t } = useTranslation();
  const active = useUiStore((s) => s.guidedTourActive);
  const stepIndex = useUiStore((s) => s.guidedTourStep);
  const nextStep = useUiStore((s) => s.nextGuidedTourStep);
  const prevStep = useUiStore((s) => s.prevGuidedTourStep);
  const endTour = useUiStore((s) => s.endGuidedTour);
  const setView = useUiStore((s) => s.setView);
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);

  const step = STEP_DEFS[stepIndex] ?? STEP_DEFS[0];
  const [spot, setSpot] = useState<Spot | null>(null);

  useEffect(() => {
    if (!active || !step?.view) return;
    if (step.view === "repository" && !activeRepositoryId) {
      setView("dashboard");
      return;
    }
    setView(step.view);
  }, [active, step?.view, step?.id, setView, activeRepositoryId]);

  useLayoutEffect(() => {
    if (!active) return;
    const measure = () => {
      if (!step?.target) {
        setSpot(null);
        return;
      }
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (!(el instanceof HTMLElement)) {
        setSpot(null);
        return;
      }
      el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
      const rect = el.getBoundingClientRect();
      const pad = 8;
      setSpot({
        top: Math.max(8, rect.top - pad),
        left: Math.max(8, rect.left - pad),
        width: Math.min(window.innerWidth - 16, rect.width + pad * 2),
        height: Math.min(window.innerHeight - 16, rect.height + pad * 2),
      });
    };
    const tmr = window.setTimeout(measure, 80);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(tmr);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [active, step?.id, step?.target, stepIndex]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") endTour();
      if (event.key === "ArrowRight" || event.key === "Enter") nextStep(STEP_DEFS.length);
      if (event.key === "ArrowLeft") prevStep();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, endTour, nextStep, prevStep]);

  const cardStyle = useMemo(() => {
    if (!spot) {
      return {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      } as const;
    }
    const cardW = 340;
    const preferBelow = spot.top + spot.height + 16 + 220 < window.innerHeight;
    const top = preferBelow
      ? spot.top + spot.height + 12
      : Math.max(12, spot.top - 12 - 200);
    let left = spot.left;
    left = Math.min(Math.max(12, left), window.innerWidth - cardW - 12);
    return { top, left, transform: "none" } as const;
  }, [spot]);

  if (!active || !step) return null;

  const isLast = stepIndex >= STEP_DEFS.length - 1;
  const progress = ((stepIndex + 1) / STEP_DEFS.length) * 100;

  return (
    <div className="gm-tour" role="dialog" aria-modal="true" aria-labelledby="gm-tour-title">
      <div className="gm-tour-scrim" onClick={endTour} aria-hidden />
      {spot ? (
        <div
          className="gm-tour-spot"
          style={{
            top: spot.top,
            left: spot.left,
            width: spot.width,
            height: spot.height,
          }}
        />
      ) : null}

      <div className="gm-tour-card" style={cardStyle}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="forge-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-accent)]">
            {t("tour.of", { current: stepIndex + 1, total: STEP_DEFS.length })}
          </p>
          <button
            type="button"
            className="text-[11px] font-medium text-[var(--color-text-subtle)] hover:text-[var(--color-text)]"
            onClick={endTour}
          >
            {t("common.skip")}
          </button>
        </div>
        <div className="gm-tour-progress" aria-hidden>
          <div className="gm-tour-progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <h2 id="gm-tour-title" className="mt-3 text-base font-semibold tracking-tight text-[var(--color-text)]">
          {t(step.titleKey, { name: branding.displayName })}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-text-muted)]">
          {t(step.bodyKey, { name: branding.displayName })}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={stepIndex === 0}
            onClick={prevStep}
          >
            {t("common.back")}
          </Button>
          <div className="flex gap-2">
            {!isLast ? (
              <Button size="sm" variant="secondary" onClick={endTour}>
                {t("common.close")}
              </Button>
            ) : null}
            <Button
              size="sm"
              onClick={() => nextStep(STEP_DEFS.length)}
              className={cn(isLast && "min-w-[7rem]")}
            >
              {isLast ? t("common.done") : t("common.next")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const GUIDED_TOUR_STEP_COUNT = STEP_DEFS.length;
