import { branding } from "@gitmanager/design-tokens";
import { Button } from "@gitmanager/ui";
import { SpiderWebMark } from "@/components/art/SpiderWebMark";

type HomeLandingProps = {
  onSetupWorkspace: () => void;
  onOpenSettings?: () => void;
};

/**
 * Portfolio-grade home / product introduction.
 * First viewport is brand-led; deeper sections tell the craft story.
 */
export function HomeLanding({ onSetupWorkspace, onOpenSettings }: HomeLandingProps) {
  return (
    <div className="gm-home relative h-full overflow-auto forge-scroll">
      <Hero onSetupWorkspace={onSetupWorkspace} onOpenSettings={onOpenSettings} />
      <PurposeSection />
      <CraftSection />
      <CreditSection />
    </div>
  );
}

function Hero({
  onSetupWorkspace,
  onOpenSettings,
}: {
  onSetupWorkspace: () => void;
  onOpenSettings?: () => void;
}) {
  return (
    <section className="gm-home-hero relative isolate min-h-full overflow-hidden">
      <div className="gm-home-hero-plane" aria-hidden />
      <div className="gm-home-hero-grid" aria-hidden />
      <SpiderWebMark
        className="gm-home-hero-mark"
        uid="home-hero"
        rays={12}
        rings={6}
        title="Helix web"
      />

      <div className="relative z-[1] flex min-h-full flex-col justify-end px-8 pb-14 pt-16 sm:px-12 lg:max-w-[52%] lg:justify-center lg:pb-20 lg:pt-20">
        <p className="gm-home-kicker">{branding.displayName}</p>
        <h1 className="gm-home-brand">{branding.displayName}</h1>
        <p className="gm-home-lead mt-5 max-w-md text-base leading-relaxed text-[var(--color-text-muted)] sm:text-lg">
          {branding.description}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={onSetupWorkspace}>
            Set up workspace
          </Button>
          {onOpenSettings ? (
            <Button size="lg" variant="secondary" onClick={onOpenSettings}>
              Preferences
            </Button>
          ) : null}
        </div>
        <p className="mt-6 max-w-sm text-[12px] leading-relaxed text-[var(--color-text-subtle)]">
          Local-first · Desktop & web · Designed for people who live in many repositories.
        </p>
      </div>
    </section>
  );
}

function PurposeSection() {
  return (
    <section className="gm-home-section border-t border-[var(--color-border)] px-8 py-16 sm:px-12">
      <div className="mx-auto grid w-full max-w-5xl gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-end">
        <div>
          <p className="gm-home-kicker">Purpose</p>
          <h2 className="gm-home-title mt-3">
            A calm surface for the work Git already does.
          </h2>
        </div>
        <p className="max-w-xl text-sm leading-relaxed text-[var(--color-text-muted)] sm:text-base">
          Helix does not reinvent version control. It makes status, diffs, commits, branches,
          and remotes readable — so opening twenty local repos feels like one composed workspace,
          not twenty terminal sessions.
        </p>
      </div>

      <div className="mx-auto mt-12 grid w-full max-w-5xl gap-8 sm:grid-cols-3">
        <Feature
          index="01"
          title="Precise operations"
          body="Stage, commit, fetch, pull, and push with clear feedback — never a fabricated Git state."
        />
        <Feature
          index="02"
          title="Library, not tabs"
          body="Folders inside Helix organize repositories on disk. Drag, import, and keep the map honest."
        />
        <Feature
          index="03"
          title="Desktop or browser"
          body="Same product language in Tauri or a local web API — choose the shell, keep the craft."
        />
      </div>
    </section>
  );
}

function CraftSection() {
  const stack = [
    "Tauri 2",
    "React",
    "TypeScript",
    "Rust",
    "SQLite",
    "Native Git CLI",
  ];

  return (
    <section className="gm-home-section gm-home-craft relative overflow-hidden border-t border-[var(--color-border)] px-8 py-16 sm:px-12">
      <div className="gm-home-craft-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-5xl">
        <p className="gm-home-kicker">Craft</p>
        <h2 className="gm-home-title mt-3 max-w-2xl">
          Built as a modular monolith — web UI, native core, Git as truth.
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--color-text-muted)]">
          Typed IPC, argument-array Git execution, and SQLite for membership only. Live
          repository state always refreshes from the installed Git on your machine.
        </p>

        <ul className="gm-home-stack mt-10 flex flex-wrap gap-x-6 gap-y-3">
          {stack.map((item) => (
            <li key={item} className="gm-home-stack-item">
              {item}
            </li>
          ))}
        </ul>

        <div className="gm-home-diagram mt-14" aria-hidden>
          <svg viewBox="0 0 720 160" className="h-auto w-full max-w-3xl" fill="none">
            <defs>
              <linearGradient id="gm-home-flow" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--color-accent)" />
                <stop offset="100%" stopColor="var(--color-neon)" />
              </linearGradient>
            </defs>
            <rect
              x="8"
              y="48"
              width="160"
              height="64"
              rx="10"
              stroke="var(--color-border-strong)"
              strokeWidth="1.25"
            />
            <text x="88" y="85" textAnchor="middle" className="gm-home-diagram-label">
              React UI
            </text>
            <path
              d="M176 80 H248"
              stroke="url(#gm-home-flow)"
              strokeWidth="1.5"
              strokeDasharray="4 6"
              className="gm-home-flow-line"
            />
            <rect
              x="248"
              y="48"
              width="160"
              height="64"
              rx="10"
              stroke="var(--color-border-strong)"
              strokeWidth="1.25"
            />
            <text x="328" y="85" textAnchor="middle" className="gm-home-diagram-label">
              Rust core
            </text>
            <path
              d="M416 80 H488"
              stroke="url(#gm-home-flow)"
              strokeWidth="1.5"
              strokeDasharray="4 6"
              className="gm-home-flow-line"
            />
            <rect
              x="488"
              y="20"
              width="140"
              height="52"
              rx="10"
              stroke="var(--color-accent)"
              strokeOpacity="0.55"
              strokeWidth="1.25"
            />
            <text x="558" y="50" textAnchor="middle" className="gm-home-diagram-label">
              git CLI
            </text>
            <rect
              x="488"
              y="88"
              width="140"
              height="52"
              rx="10"
              stroke="var(--color-neon)"
              strokeOpacity="0.55"
              strokeWidth="1.25"
            />
            <text x="558" y="118" textAnchor="middle" className="gm-home-diagram-label">
              SQLite
            </text>
            <path
              d="M558 72 V88"
              stroke="var(--color-border-strong)"
              strokeWidth="1.25"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}

function CreditSection() {
  return (
    <section className="border-t border-[var(--color-border)] px-8 py-14 sm:px-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="gm-home-kicker">Designed by</p>
          <p className="gm-home-credit mt-2">{branding.designer}</p>
          <p className="mt-2 max-w-md text-sm text-[var(--color-text-muted)]">
            {branding.tagline}
          </p>
        </div>
        <p className="forge-mono text-[11px] text-[var(--color-text-subtle)]">
          {branding.repositoryName} · local-first Git workspace
        </p>
      </div>
    </section>
  );
}

function Feature({
  index,
  title,
  body,
}: {
  index: string;
  title: string;
  body: string;
}) {
  return (
    <div className="gm-home-feature border-t border-[var(--color-border)] pt-4">
      <p className="forge-mono text-[11px] text-[var(--color-accent)]">{index}</p>
      <h3 className="mt-2 text-sm font-semibold tracking-tight text-[var(--color-text)]">
        {title}
      </h3>
      <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-text-subtle)]">{body}</p>
    </div>
  );
}

