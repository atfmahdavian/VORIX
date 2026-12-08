import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { Button, cn } from "@gitmanager/ui";
import { branding } from "@gitmanager/design-tokens";
import { useUiStore, type AppView } from "@/stores/ui-store";

type TourStep = {
  id: string;
  title: string;
  body: string;
  /** CSS selector via data-tour attribute */
  target?: string;
  view?: AppView;
};

const STEPS: TourStep[] = [
  {
    id: "intro",
    title: `Welcome to ${branding.displayName}`,
    body: "A short walkthrough of the shell — library, Git workspace, and settings. You can leave anytime with Esc or Skip.",
    view: "dashboard",
  },
  {
    id: "home",
    title: "Home",
    body: "Home is your workspace overview: recent repos, favorites, and library charts when you have projects registered.",
    target: "tour-nav-home",
    view: "dashboard",
  },
  {
    id: "library",
    title: "Library tree",
    body: "Your repositories live here. Create folders, drag repos between them, and use the row menu for Open / Move / Remove.",
    target: "tour-library",
    view: "dashboard",
  },
  {
    id: "add",
    title: "Add repositories",
    body: "Open one repo, import a whole Projects folder, clone from a URL, or start a new Git repo. Helix never invents Git state — it calls real git.",
    target: "tour-add-repo",
    view: "dashboard",
  },
  {
    id: "changes",
    title: "Changes",
    body: "After you open a repository, Changes shows staged/unstaged files, the diff, and Commit (including Generate from changes).",
    target: "tour-nav-changes",
    view: "dashboard",
  },
  {
    id: "modes",
    title: "History · Branches · Remotes",
    body: "Inside a repo, switch modes to inspect commits, manage branches, and sync remotes (fetch / pull / push).",
    target: "tour-repo-modes",
    view: "repository",
  },
  {
    id: "git-path",
    title: "Git on this computer",
    body: "If Git is missing from PATH, set a custom executable path here. Credentials stay in your OS helper / SSH agent.",
    target: "tour-settings-git",
    view: "settings",
  },
  {
    id: "identity",
    title: "Git profile",
    body: "Name and email stamped into new commits. Open a repo first, then save local or also write to global ~/.gitconfig.",
    target: "tour-settings-identity",
    view: "settings",
  },
  {
    id: "done",
    title: "You’re ready",
    body: "Start from Home → Add a repository → open it → stage, commit, and sync. Restart this guide anytime from Settings → Guide.",
    view: "dashboard",
  },
];

type Spot = { top: number; left: number; width: number; height: number };

export function GuidedTour() {
  const active = useUiStore((s) => s.guidedTourActive);
  const stepIndex = useUiStore((s) => s.guidedTourStep);
  const nextStep = useUiStore((s) => s.nextGuidedTourStep);
  const prevStep = useUiStore((s) => s.prevGuidedTourStep);
  const endTour = useUiStore((s) => s.endGuidedTour);
  const setView = useUiStore((s) => s.setView);
  const activeRepositoryId = useUiStore((s) => s.activeRepositoryId);

  const step = STEPS[stepIndex] ?? STEPS[0];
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
    const t = window.setTimeout(measure, 80);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [active, step?.id, step?.target, stepIndex]);

  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") endTour();
      if (event.key === "ArrowRight" || event.key === "Enter") nextStep(STEPS.length);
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

  const isLast = stepIndex >= STEPS.length - 1;
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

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
            Guide · {stepIndex + 1}/{STEPS.length}
          </p>
          <button
            type="button"
            className="text-[11px] font-medium text-[var(--color-text-subtle)] hover:text-[var(--color-text)]"
            onClick={endTour}
          >
            Skip
          </button>
        </div>
        <div className="gm-tour-progress" aria-hidden>
          <div className="gm-tour-progress-bar" style={{ width: `${progress}%` }} />
        </div>
        <h2 id="gm-tour-title" className="mt-3 text-base font-semibold tracking-tight text-[var(--color-text)]">
          {step.title}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-text-muted)]">{step.body}</p>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={stepIndex === 0}
            onClick={prevStep}
          >
            Back
          </Button>
          <div className="flex gap-2">
            {!isLast ? (
              <Button size="sm" variant="secondary" onClick={endTour}>
                Close
              </Button>
            ) : null}
            <Button
              size="sm"
              onClick={() => nextStep(STEPS.length)}
              className={cn(isLast && "min-w-[7rem]")}
            >
              {isLast ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export const GUIDED_TOUR_STEP_COUNT = STEPS.length;
