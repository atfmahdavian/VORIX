import { useTranslation } from "react-i18next";
import type { ContributorActivity as ContributorRow } from "@gitmanager/shared-types";
import { LoadingState, cn } from "@gitmanager/ui";
import { ResolvedGitAvatar } from "@/components/repository/GitProfileCard";
import { profileFromLoginOrEmail } from "@/lib/github-profile";
import { openExternal } from "@/lib/app-update";

type ContributorActivityProps = {
  contributors: ContributorRow[];
  loading?: boolean;
  error?: string | null;
  scannedRepos?: number;
  totalRepos?: number;
};

export function ContributorActivityPanel({
  contributors,
  loading,
  error,
  scannedRepos,
  totalRepos,
}: ContributorActivityProps) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <section className="gm-glass rounded-[var(--radius-lg)] px-4 py-4">
        <Header scanned={scannedRepos} total={totalRepos} />
        <div className="mt-4">
          <LoadingState label={t("dash.scanningContributors")} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="gm-glass rounded-[var(--radius-lg)] px-4 py-4">
        <Header scanned={scannedRepos} total={totalRepos} />
        <p className="mt-3 text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      </section>
    );
  }

  if (contributors.length === 0) {
    return (
      <section className="gm-glass-chip rounded-[var(--radius-lg)] border-dashed px-4 py-5">
        <Header scanned={scannedRepos} total={totalRepos} />
        <p className="mt-3 text-xs leading-relaxed text-[var(--color-text-subtle)]">
          {t("dash.noAuthors")}
        </p>
      </section>
    );
  }

  const maxCommits = Math.max(1, ...contributors.map((c) => c.commits));
  const maxChanges = Math.max(1, ...contributors.map((c) => c.changes));

  return (
    <section className="gm-glass rounded-[var(--radius-lg)] px-4 py-4">
      <Header scanned={scannedRepos} total={totalRepos} />
      <p className="mt-1 text-micro text-[var(--color-text-subtle)]">
        {t("dash.commitsAndChanges")}
      </p>

      <ul className="mt-4 space-y-3">
        {contributors.map((person, index) => {
          const commitPct = Math.max(4, Math.round((person.commits / maxCommits) * 100));
          const changePct = Math.max(4, Math.round((person.changes / maxChanges) * 100));
          return (
            <li
              key={`${person.email || person.name}-${index}`}
              className="rounded-[var(--radius-md)] border border-[var(--color-border)]/80 bg-[var(--color-bg)]/40 px-3 py-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2.5">
                  <ResolvedGitAvatar
                    name={person.name}
                    email={person.email}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--color-text)]">
                      {person.name || t("dash.unknownAuthor")}
                    </p>
                    {(() => {
                      const gh = profileFromLoginOrEmail({
                        email: person.email,
                        name: person.name,
                      });
                      if (gh) {
                        return (
                          <button
                            type="button"
                            className="mt-0.5 truncate text-micro text-[var(--color-accent)] hover:underline"
                            onClick={() => void openExternal(gh.htmlUrl)}
                          >
                            @{gh.login}
                          </button>
                        );
                      }
                      if (person.email) {
                        return (
                          <p className="mt-0.5 truncate forge-mono text-micro text-[var(--color-text-subtle)]">
                            {person.email}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
                <div className="shrink-0 text-end forge-mono text-micro text-[var(--color-text-muted)]">
                  <p>
                    <span className="text-[var(--color-accent)]">{person.commits}</span>{" "}
                    {t("dash.commitsCount", { count: person.commits })}
                  </p>
                  <p className="mt-0.5">
                    <span className="text-[var(--color-neon)]">
                      {formatCount(person.changes)}
                    </span>{" "}
                    {t("dash.changesCount", { count: person.changes })}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5">
                <Meter
                  label={t("dash.meterCommits")}
                  width={commitPct}
                  tone="accent"
                  detail={`${person.commits}`}
                />
                <Meter
                  label={t("dash.meterLineChanges")}
                  width={changePct}
                  tone="neon"
                  detail={`+${formatCount(person.additions)} / −${formatCount(person.deletions)}`}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Header({
  scanned,
  total,
}: {
  scanned?: number;
  total?: number;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
        {t("dash.peopleActivity")}
      </h2>
      {typeof scanned === "number" && typeof total === "number" ? (
        <span className="forge-mono text-micro text-[var(--color-text-subtle)]">
          {t("dash.scannedRepos", { scanned, total })}
        </span>
      ) : null}
    </div>
  );
}

function Meter({
  label,
  width,
  tone,
  detail,
}: {
  label: string;
  width: number;
  tone: "accent" | "neon";
  detail: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-micro text-[var(--color-text-subtle)]">
        <span>{label}</span>
        <span className="forge-mono">{detail}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]">
        <div
          className={cn("h-full rounded-full transition-[width] duration-300")}
          style={{
            width: `${width}%`,
            background: tone === "neon" ? "var(--color-neon)" : "var(--color-accent)",
          }}
        />
      </div>
    </div>
  );
}

function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}
