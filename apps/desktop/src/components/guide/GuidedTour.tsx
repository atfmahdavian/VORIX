import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, cn } from "@gitmanager/ui";
import { branding } from "@gitmanager/design-tokens";
import { useUiStore, type AppView, type RepositoryMode } from "@/stores/ui-store";

type TourStepDef = {
  id: string;
  titleKey: string;
  bodyKey: string;
  tipsKey?: string;
  target?: string;
  view?: AppView;
  /** Prefer this repository mode when highlighting in-repo UI. */
  repositoryMode?: RepositoryMode;
};

const STEP_DEFS: TourStepDef[] = [
  {
    id: "intro",
    titleKey: "tour.introTitle",
    bodyKey: "tour.introBody",
    tipsKey: "tour.introTips",
    view: "dashboard",
  },
  {
    id: "home",
    titleKey: "tour.homeTitle",
    bodyKey: "tour.homeBody",
    tipsKey: "tour.homeTips",
    target: "tour-nav-home",
    view: "dashboard",
  },
  {
    id: "pulse",
    titleKey: "tour.pulseTitle",
    bodyKey: "tour.pulseBody",
    tipsKey: "tour.pulseTips",
    target: "tour-workspace-pulse",
    view: "dashboard",
  },
  {
    id: "library",
    titleKey: "tour.libraryTitle",
    bodyKey: "tour.libraryBody",
    tipsKey: "tour.libraryTips",
    target: "tour-library",
    view: "dashboard",
  },
  {
    id: "add",
    titleKey: "tour.addTitle",
    bodyKey: "tour.addBody",
    tipsKey: "tour.addTips",
    target: "tour-add-repo",
    view: "dashboard",
  },
  {
    id: "changes",
    titleKey: "tour.changesTitle",
    bodyKey: "tour.changesBody",
    tipsKey: "tour.changesTips",
    target: "tour-nav-changes",
    view: "dashboard",
  },
  {
    id: "commit",
    titleKey: "tour.commitTitle",
    bodyKey: "tour.commitBody",
    tipsKey: "tour.commitTips",
    target: "tour-commit-panel",
    view: "repository",
    repositoryMode: "changes",
  },
  {
    id: "diff",
    titleKey: "tour.diffTitle",
    bodyKey: "tour.diffBody",
    tipsKey: "tour.diffTips",
    target: "tour-diff-panel",
    view: "repository",
    repositoryMode: "changes",
  },
  {
    id: "ship",
    titleKey: "tour.shipTitle",
    bodyKey: "tour.shipBody",
    tipsKey: "tour.shipTips",
    target: "tour-sync-actions",
    view: "repository",
    repositoryMode: "changes",
  },
  {
    id: "modes",
    titleKey: "tour.modesTitle",
    bodyKey: "tour.modesBody",
    tipsKey: "tour.modesTips",
    target: "tour-repo-modes",
    view: "repository",
  },
  {
    id: "history",
    titleKey: "tour.historyTitle",
    bodyKey: "tour.historyBody",
    tipsKey: "tour.historyTips",
    target: "tour-repo-modes",
    view: "repository",
    repositoryMode: "history",
  },
  {
    id: "branches",
    titleKey: "tour.branchesTitle",
    bodyKey: "tour.branchesBody",
    tipsKey: "tour.branchesTips",
    target: "tour-repo-modes",
    view: "repository",
    repositoryMode: "branches",
  },
  {
    id: "github",
    titleKey: "tour.githubTitle",
    bodyKey: "tour.githubBody",
    tipsKey: "tour.githubTips",
    target: "tour-repo-modes",
    view: "repository",
    repositoryMode: "github",
  },
  {
    id: "git-path",
    titleKey: "tour.gitTitle",
    bodyKey: "tour.gitBody",
    tipsKey: "tour.gitTips",
    target: "tour-settings-git",
    view: "settings",
  },
  {
    id: "identity",
    titleKey: "tour.identityTitle",
    bodyKey: "tour.identityBody",
    tipsKey: "tour.identityTips",
    target: "tour-settings-identity",
    view: "settings",
  },
  {
    id: "done",
    titleKey: "tour.doneTitle",
    bodyKey: "tour.doneBody",
    tipsKey: "tour.doneTips",
    view: "dashboard",
  },
];

type Spot = { top: number; left: number; width: number; height: number };

function TourParagraphs({ text }: { text: string }) {
  const parts = text
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <div className="mt-2 space-y-2">
      {parts.map((part) => (
        <p
          key={part.slice(0, 24)}
          className="text-[13px] leading-relaxed text-[var(--color-text-muted)] whitespace-pre-line"
        >
          {part}
        </p>
      ))}
    </div>
  );
}

export function GuidedTour() {
  const { t } = useTranslation();
  const active = useUiStore((s) => s.guidedTourActive);
  const stepIndex = useUiStore((s) => s.guidedTourStep);
  const nextStep = useUiStore((s) => s.nextGuidedTourStep);
  const prevStep = useUiStore((s) => s.prevGuidedTourStep);
  const endTour = useUiStore((s) => s.endGuidedTour);
  const setView = useUiStore((s) => s.setView);
  const setRepositoryMode = useUiStore((s) => s.setRepositoryMode);
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);

  const step = STEP_DEFS[stepIndex] ?? STEP_DEFS[0];
  const [spot, setSpot] = useState<Spot | null>(null);
  const needsRepo = step?.view === "repository";
  const missingRepo = Boolean(needsRepo && !activeRepositoryId);

  useEffect(() => {
    if (!active || !step?.view) return;
    if (step.view === "repository" && !activeRepositoryId) {
      // Stay on dashboard; the card explains that a repo must be open.
      setView("dashboard");
      return;
    }
    setView(step.view);
    if (step.repositoryMode && activeRepositoryId) {
      setRepositoryMode(step.repositoryMode);
    }
  }, [
    active,
    step?.view,
    step?.id,
    step?.repositoryMode,
    setView,
    setRepositoryMode,
    activeRepositoryId,
  ]);

  useLayoutEffect(() => {
    if (!active) return;
    const measure = () => {
      if (!step?.target || missingRepo) {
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
    const tmr = window.setTimeout(measure, 120);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(tmr);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [active, step?.id, step?.target, stepIndex, missingRepo]);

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
    const cardW = 380;
    const preferBelow = spot.top + spot.height + 16 + 280 < window.innerHeight;
    const top = preferBelow
      ? spot.top + spot.height + 12
      : Math.max(12, spot.top - 12 - 240);
    let left = spot.left;
    left = Math.min(Math.max(12, left), window.innerWidth - cardW - 12);
    return { top, left, transform: "none", width: cardW } as const;
  }, [spot]);

  const tips = useMemo(() => {
    if (!step?.tipsKey) return [] as string[];
    const value = t(step.tipsKey, {
      returnObjects: true,
      name: branding.displayName,
    });
    return Array.isArray(value) ? value.map(String) : [];
  }, [step?.tipsKey, t]);

  if (!active || !step) return null;

  const isLast = stepIndex >= STEP_DEFS.length - 1;
  const progress = ((stepIndex + 1) / STEP_DEFS.length) * 100;

  return (
    <div className="gm-tour" role="dialog" aria-modal="true" aria-labelledby="gm-tour-title">
      <div
        className={cn("gm-tour-scrim", spot && "gm-tour-scrim--spot")}
        onClick={endTour}
        aria-hidden
      />
      {spot ? (
        <>
          <div
            className="gm-tour-spot"
            style={{
              top: spot.top,
              left: spot.left,
              width: spot.width,
              height: spot.height,
            }}
          />
          <p
            className="gm-tour-label"
            style={{
              top: Math.max(6, spot.top - 22),
              left: Math.max(6, spot.left),
              transform: spot.top < 28 ? "translateY(26px)" : undefined,
            }}
          >
            {t(step.titleKey, { name: branding.displayName })}
          </p>
        </>
      ) : null}

      <div className="gm-tour-card max-h-[min(78vh,36rem)] overflow-auto" style={cardStyle}>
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
        <h2
          id="gm-tour-title"
          className="mt-3 text-base font-semibold tracking-tight text-[var(--color-text)]"
        >
          {t(step.titleKey, { name: branding.displayName })}
        </h2>
        {missingRepo ? (
          <p className="mt-2 rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-warning)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] px-2.5 py-2 text-[12px] leading-relaxed text-[var(--color-warning)]">
            {t("tour.needRepo")}
          </p>
        ) : null}
        <TourParagraphs text={t(step.bodyKey, { name: branding.displayName })} />
        {tips.length > 0 ? (
          <ul className="mt-3 space-y-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2">
            {tips.map((tip) => (
              <li
                key={tip}
                className="flex gap-2 text-[12px] leading-relaxed text-[var(--color-text-muted)]"
              >
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-[var(--color-accent)]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="ghost" disabled={stepIndex === 0} onClick={prevStep}>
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
