import { useTranslation } from "react-i18next";
import { branding } from "@gitmanager/design-tokens";
import { Button } from "@gitmanager/ui";
import { BrandLogo } from "@/components/art/BrandLogo";
import { CartoonSpiderField } from "@/components/art/CartoonSpider";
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
      <CartoonSpiderField className="gm-home-spiders" />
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
  const { t } = useTranslation();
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
        title="VORIX web"
      />

      <div className="gm-home-hero-copy relative z-[1]">
        <BrandLogo
          variant="mark"
          className="mb-4 size-16 rounded-[var(--radius-lg)] border border-[var(--color-border)] shadow-[var(--shadow-md)] sm:size-20"
          title={branding.displayName}
        />
        <p className="gm-home-eyebrow">{t("home.eyebrow")}</p>
        <h1 className="gm-home-brand">{branding.displayName}</h1>
        <p className="gm-home-tagline">{t("brand.tagline")}</p>
        <p className="gm-home-lead">{t("brand.description")}</p>

        <div className="gm-home-cta">
          <Button size="lg" onClick={onSetupWorkspace}>
            {t("home.begin")}
          </Button>
          {onOpenSettings ? (
            <button type="button" className="gm-home-text-link" onClick={onOpenSettings}>
              {t("home.preferences")}
            </button>
          ) : null}
        </div>
      </div>

      <div className="gm-home-hero-meta" aria-hidden>
        <span>{t("home.desktop")}</span>
        <span className="gm-home-dot" />
        <span>{t("home.web")}</span>
        <span className="gm-home-dot" />
        <span>{t("home.nativeGit")}</span>
      </div>
    </section>
  );
}

/** One purpose: show the product as a visual stage */
function StageSection() {
  const { t } = useTranslation();
  return (
    <section className="gm-home-band">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head">
          <p className="gm-home-eyebrow">{t("home.shellEyebrow")}</p>
          <h2 className="gm-home-title">{t("home.shellTitle")}</h2>
        </div>

        <div className="gm-home-stage" aria-hidden>
          <ProductStageArt />
        </div>

        <p className="gm-home-band-note">{t("home.shellNote")}</p>
      </div>
    </section>
  );
}

function PrinciplesSection() {
  const { t } = useTranslation();
  const items = [
    {
      n: "01",
      title: t("home.principle1Title"),
      body: t("home.principle1Body"),
    },
    {
      n: "02",
      title: t("home.principle2Title"),
      body: t("home.principle2Body"),
    },
    {
      n: "03",
      title: t("home.principle3Title"),
      body: t("home.principle3Body"),
    },
  ];

  return (
    <section className="gm-home-band gm-home-band--alt">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head gm-home-band-head--split">
          <div>
            <p className="gm-home-eyebrow">{t("home.principlesEyebrow")}</p>
            <h2 className="gm-home-title">{t("home.principlesTitle")}</h2>
          </div>
          <p className="gm-home-aside">{t("home.principlesAside")}</p>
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
  const { t } = useTranslation();
  const stack = ["Tauri 2", "React", "TypeScript", "Rust", "SQLite", "Git CLI"];

  return (
    <section className="gm-home-band">
      <div className="gm-home-band-inner">
        <div className="gm-home-band-head gm-home-band-head--split">
          <div>
            <p className="gm-home-eyebrow">{t("home.architectureEyebrow")}</p>
            <h2 className="gm-home-title">{t("home.architectureTitle")}</h2>
          </div>
          <p className="gm-home-aside">{t("home.architectureAside")}</p>
        </div>

        <ul className="gm-home-rail" aria-label={t("home.stackLabel")}>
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
  const { t } = useTranslation();
  return (
    <section className="gm-home-signature">
      <div className="gm-home-band-inner gm-home-signature-inner">
        <div>
          <p className="gm-home-eyebrow">{t("home.designedBy")}</p>
          <p className="gm-home-credit">{branding.designer}</p>
          <p className="gm-home-signature-line">{t("brand.tagline")}</p>
        </div>
        <div className="gm-home-signature-actions">
          <Button size="lg" onClick={onSetupWorkspace}>
            {t("home.setupWorkspace")}
          </Button>
          <p className="forge-mono text-[11px] text-[var(--color-text-subtle)]">
            {branding.repositoryName} · {t("home.localFirst")}
          </p>
        </div>
      </div>
    </section>
  );
}

function ProductStageArt() {
  return (
    <svg viewBox="0 0 960 420" className="gm-home-stage-svg" role="presentation">
      <defs>
        <linearGradient id="stage-glow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.55" />
          <stop offset="55%" stopColor="var(--color-neon)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="stage-panel" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="color-mix(in srgb, var(--color-bg-elevated) 92%, white)" />
          <stop offset="100%" stopColor="color-mix(in srgb, var(--color-bg-subtle) 88%, transparent)" />
        </linearGradient>
      </defs>
      <rect x="48" y="48" width="864" height="324" rx="28" fill="url(#stage-panel)" />
      <rect
        x="48"
        y="48"
        width="864"
        height="324"
        rx="28"
        fill="none"
        stroke="url(#stage-glow)"
        strokeWidth="1.5"
      />
      <rect x="72" y="72" width="200" height="276" rx="18" fill="color-mix(in srgb, var(--color-bg) 70%, transparent)" />
      <rect x="292" y="72" width="596" height="168" rx="18" fill="color-mix(in srgb, var(--color-bg) 55%, transparent)" />
      <rect x="292" y="256" width="280" height="92" rx="16" fill="color-mix(in srgb, var(--color-accent) 12%, transparent)" />
      <rect x="588" y="256" width="300" height="92" rx="16" fill="color-mix(in srgb, var(--color-neon) 10%, transparent)" />
      <circle cx="120" cy="118" r="7" fill="var(--color-accent)" />
      <circle cx="148" cy="118" r="7" fill="var(--color-neon)" />
      <circle cx="176" cy="118" r="7" fill="var(--color-border-strong)" />
      <path
        d="M120 180 H220 M120 208 H200 M120 236 H210 M120 264 H190"
        stroke="color-mix(in srgb, var(--color-text-subtle) 45%, transparent)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M330 120 H820 M330 156 H760 M330 192 H800"
        stroke="color-mix(in srgb, var(--color-text-subtle) 35%, transparent)"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ArchitectureWeb() {
  return (
    <svg viewBox="0 0 720 220" className="gm-home-arch-svg" role="presentation">
      <defs>
        <linearGradient id="arch-line" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.15" />
          <stop offset="50%" stopColor="var(--color-neon)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.15" />
        </linearGradient>
      </defs>
      <path
        d="M60 110 C180 30, 280 190, 360 110 C440 30, 540 190, 660 110"
        fill="none"
        stroke="url(#arch-line)"
        strokeWidth="2.5"
      />
      {[
        [60, 110],
        [180, 70],
        [300, 140],
        [360, 110],
        [420, 80],
        [540, 150],
        [660, 110],
      ].map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={i === 3 ? 9 : 6}
          fill={i % 2 === 0 ? "var(--color-accent)" : "var(--color-neon)"}
          opacity={0.85}
        />
      ))}
    </svg>
  );
}
