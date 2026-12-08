import { branding } from "@gitmanager/design-tokens";
import { Button } from "@gitmanager/ui";
import { SpiderWebMark } from "@/components/art/SpiderWebMark";

type HomeLandingProps = {
  onSetupWorkspace: () => void;
  onOpenSettings?: () => void;
};

/**
 * Portfolio home — brand-first hero, then craft story.
 * Designed to read as a product page, not an empty-state stub.
 */
export function HomeLanding({ onSetupWorkspace, onOpenSettings }: HomeLandingProps) {
  return (
    <div className="gm-home relative h-full overflow-auto forge-scroll">
      <Hero onSetupWorkspace={onSetupWorkspace} onOpenSettings={onOpenSettings} />
      <StageSection />
      <PrinciplesSection />
      <ArchitectureSection />
      <SignatureSection onSetupWorkspace={onSetupWorkspace} />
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
    <section className="gm-home-hero relative isolate overflow-hidden">
      <div className="gm-home-hero-plane" aria-hidden />
      <div className="gm-home-hero-veil" aria-hidden />
      <div className="gm-home-hero-grid" aria-hidden />

      <SpiderWebMark
        className="gm-home-hero-mark"
        uid="home-hero"
        rays={14}
        rings={7}
        title="Helix web"
      />

      <div className="gm-home-hero-copy relative z-[1]">
        <p className="gm-home-eyebrow">Local-first Git workspace</p>
        <h1 className="gm-home-brand">{branding.displayName}</h1>
        <p className="gm-home-tagline">{branding.tagline}</p>
        <p className="gm-home-lead">{branding.description}</p>

        <div className="gm-home-cta">
          <Button size="lg" onClick={onSetupWorkspace}>
            Begin with a workspace
          </Button>
          {onOpenSettings ? (
            <button type="button" className="gm-home-text-link" onClick={onOpenSettings}>
              Preferences
            </button>
          ) : null}
        </div>
      </div>

      <div className="gm-home-hero-meta" aria-hidden>
        <span>Desktop</span>
        <span className="gm-home-dot" />
        <span>Web</span>
        <span className="gm-home-dot" />
        <span>Native Git</span>
      </div>
    </section>
  );
}

/** One purpose: show the product as a visual stage */
function StageSection() {
  return (
    <section className="gm-home-band">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head">
          <p className="gm-home-eyebrow">The shell</p>
          <h2 className="gm-home-title">
            One composition for every repository you keep nearby.
          </h2>
        </div>

        <div className="gm-home-stage" aria-hidden>
          <ProductStageArt />
        </div>

        <p className="gm-home-band-note">
          Library on the left. Diff and history in the center. Commit when the tree is ready —
          always against the Git installed on your machine.
        </p>
      </div>
    </section>
  );
}

function PrinciplesSection() {
  const items = [
    {
      n: "01",
      title: "Git stays the truth",
      body: "Status, diffs, and remotes come from real git calls — never a fabricated working tree.",
    },
    {
      n: "02",
      title: "A library, not a pile of tabs",
      body: "Folders organize repos you already own. Drag, import a Projects tree, or clone once.",
    },
    {
      n: "03",
      title: "Quiet precision",
      body: "Clear ahead/behind, honest conflicts, and commit identity you control in Settings.",
    },
  ];

  return (
    <section className="gm-home-band gm-home-band--alt">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head gm-home-band-head--split">
          <div>
            <p className="gm-home-eyebrow">Principles</p>
            <h2 className="gm-home-title">Built for people who live in many repos.</h2>
          </div>
          <p className="gm-home-aside">
            Helix is the calm surface over work Git already does — so twenty local projects feel
            like one map, not twenty terminals.
          </p>
        </div>

        <ol className="gm-home-principles">
          {items.map((item) => (
            <li key={item.n} className="gm-home-principle">
              <span className="gm-home-principle-n">{item.n}</span>
              <h3 className="gm-home-principle-title">{item.title}</h3>
              <p className="gm-home-principle-body">{item.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ArchitectureSection() {
  const stack = ["Tauri 2", "React", "TypeScript", "Rust", "SQLite", "Git CLI"];

  return (
    <section className="gm-home-band">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head gm-home-band-head--split">
          <div>
            <p className="gm-home-eyebrow">Architecture</p>
            <h2 className="gm-home-title">Web UI. Native core. Git as the source of truth.</h2>
          </div>
          <p className="gm-home-aside">
            Typed IPC, argument-array process execution, and SQLite only for membership —
            preferences, folders, favorites. Live status always refreshes from Git.
          </p>
        </div>

        <ul className="gm-home-rail" aria-label="Technology stack">
          {stack.map((item) => (
            <li key={item}>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="gm-home-arch" aria-hidden>
          <ArchitectureWeb />
        </div>
      </div>
    </section>
  );
}

function SignatureSection({ onSetupWorkspace }: { onSetupWorkspace: () => void }) {
  return (
    <section className="gm-home-signature">
      <div className="gm-home-band-inner gm-home-signature-inner">
        <div>
          <p className="gm-home-eyebrow">Designed by</p>
          <p className="gm-home-credit">{branding.designer}</p>
          <p className="gm-home-signature-line">{branding.tagline}</p>
        </div>
        <div className="gm-home-signature-actions">
          <Button size="lg" onClick={onSetupWorkspace}>
            Set up workspace
          </Button>
          <p className="forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {branding.repositoryName} · local-first
          </p>
        </div>
      </div>
    </section>
  );
}

/** Stylized product chrome — visual anchor for the shell */
function ProductStageArt() {
  return (
    <svg viewBox="0 0 960 520" className="gm-home-stage-svg" fill="none">
      <defs>
        <linearGradient id="gm-stage-stroke" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" />
          <stop offset="100%" stopColor="var(--color-neon)" />
        </linearGradient>
        <linearGradient id="gm-stage-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--color-bg-elevated)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--color-bg)" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="gm-stage-glow" x1="0.2" y1="0" x2="0.9" y2="1">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--color-neon)" stopOpacity="0.08" />
        </linearGradient>
      </defs>

      <rect
        x="24"
        y="28"
        width="912"
        height="464"
        rx="22"
        fill="url(#gm-stage-fill)"
        stroke="url(#gm-stage-stroke)"
        strokeWidth="1.4"
        className="gm-home-stage-frame"
      />
      <rect x="24" y="28" width="912" height="36" rx="22" fill="var(--color-bg-muted)" opacity="0.55" />
      <rect x="24" y="52" width="912" height="12" fill="var(--color-bg-muted)" opacity="0.35" />
      <circle cx="48" cy="46" r="4" fill="var(--color-neon)" opacity="0.7" />
      <circle cx="66" cy="46" r="4" fill="var(--color-accent)" opacity="0.55" />
      <circle cx="84" cy="46" r="4" fill="var(--color-border-strong)" opacity="0.8" />

      {/* Sidebar */}
      <rect x="40" y="78" width="200" height="392" rx="12" fill="var(--color-sidebar)" opacity="0.9" />
      <path
        d="M58 104 H180 M58 128 H152 M58 152 H168"
        stroke="var(--color-text-subtle)"
        strokeOpacity="0.45"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="54" y="178" width="172" height="44" rx="8" fill="url(#gm-stage-glow)" />
      <rect x="54" y="234" width="172" height="28" rx="6" fill="var(--color-bg-muted)" opacity="0.7" />
      <rect x="54" y="274" width="172" height="28" rx="6" fill="var(--color-bg-muted)" opacity="0.45" />
      <rect x="54" y="314" width="172" height="28" rx="6" fill="var(--color-bg-muted)" opacity="0.35" />

      {/* Main panes */}
      <rect x="256" y="78" width="300" height="392" rx="12" fill="var(--color-bg-elevated)" opacity="0.75" />
      <rect x="572" y="78" width="348" height="240" rx="12" fill="var(--color-bg-elevated)" opacity="0.75" />
      <rect x="572" y="334" width="348" height="136" rx="12" fill="var(--color-bg-elevated)" opacity="0.75" />

      <path
        d="M276 110 H420 M276 142 H500 M276 174 H460 M276 206 H480"
        stroke="url(#gm-stage-stroke)"
        strokeOpacity="0.45"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="gm-home-stage-lines"
      />
      <rect x="276" y="248" width="248" height="8" rx="4" fill="var(--color-accent)" opacity="0.35" />
      <rect x="276" y="272" width="180" height="8" rx="4" fill="var(--color-neon)" opacity="0.28" />
      <rect x="276" y="296" width="210" height="8" rx="4" fill="var(--color-accent)" opacity="0.2" />

      <path
        d="M596 118 H860 M596 150 H820 M596 182 H840 M596 214 H790"
        stroke="var(--color-border-strong)"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect
        x="596"
        y="360"
        width="300"
        height="72"
        rx="10"
        stroke="url(#gm-stage-stroke)"
        strokeWidth="1.25"
        fill="color-mix(in srgb, var(--color-accent) 8%, transparent)"
      />
      <text x="620" y="402" className="gm-home-stage-label">
        Commit
      </text>
    </svg>
  );
}

/** Architecture as connected nodes — web-inspired, not boxes */
function ArchitectureWeb() {
  return (
    <svg viewBox="0 0 880 220" className="gm-home-arch-svg" fill="none">
      <defs>
        <linearGradient id="gm-arch-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--color-accent)" />
          <stop offset="100%" stopColor="var(--color-neon)" />
        </linearGradient>
      </defs>
      <path
        d="M120 110 H280 M280 110 H440 M440 110 H600 M600 70 V150 M600 70 H760 M600 150 H760"
        stroke="url(#gm-arch-g)"
        strokeWidth="1.4"
        strokeOpacity="0.55"
        strokeDasharray="5 7"
        className="gm-home-flow-line"
      />
      {[
        [120, 110, "UI"],
        [280, 110, "IPC"],
        [440, 110, "Rust"],
        [760, 70, "git"],
        [760, 150, "SQLite"],
      ].map(([x, y, label], i) => (
        <g key={String(label)} className="gm-home-arch-node">
          <circle
            cx={x as number}
            cy={y as number}
            r="28"
            fill="var(--color-bg-elevated)"
            stroke="url(#gm-arch-g)"
            strokeWidth="1.5"
            strokeOpacity={0.7 + (i % 2) * 0.15}
          />
          <text
            x={x as number}
            y={(y as number) + 4}
            textAnchor="middle"
            className="gm-home-diagram-label"
          >
            {label as string}
          </text>
        </g>
      ))}
    </svg>
  );
}
