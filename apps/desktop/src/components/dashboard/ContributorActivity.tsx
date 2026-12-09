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
  if (loading) {
    return (
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-4 shadow-[var(--shadow-sm)]">
        <Header scanned={scannedRepos} total={totalRepos} />
        <div className="mt-4">
          <LoadingState label="Scanning contributor activity…" />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-4 shadow-[var(--shadow-sm)]">
        <Header scanned={scannedRepos} total={totalRepos} />
        <p className="mt-3 text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      </section>
    );
  }

  if (contributors.length === 0) {
    return (
      <section className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg-elevated)]/70 px-4 py-5">
        <Header scanned={scannedRepos} total={totalRepos} />
        <p className="mt-3 text-xs leading-relaxed text-[var(--color-text-subtle)]">
          No commit authors found yet. Open repositories with history to see who is active.
        </p>
      </section>
    );
  }

  const maxCommits = Math.max(1, ...contributors.map((c) => c.commits));
  const maxChanges = Math.max(1, ...contributors.map((c) => c.changes));

  return (
    <section className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)] px-4 py-4 shadow-[var(--shadow-sm)]">
      <Header scanned={scannedRepos} total={totalRepos} />
      <p className="mt-1 text-[10px] text-[var(--color-text-subtle)]">
        Commits and line changes (additions + deletions) across workspace repos · merges skipped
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
                      {person.name || "Unknown"}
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
                            className="mt-0.5 truncate text-[10px] text-[var(--color-accent)] hover:underline"
                            onClick={() => void openExternal(gh.htmlUrl)}
                          >
                            @{gh.login}
                          </button>
                        );
                      }
                      if (person.email) {
                        return (
                          <p className="mt-0.5 truncate forge-mono text-[10px] text-[var(--color-text-subtle)]">
                            {person.email}
                          </p>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </div>
                <div className="shrink-0 text-end forge-mono text-[10px] text-[var(--color-text-muted)]">
                  <p>
                    <span className="text-[var(--color-accent)]">{person.commits}</span> commits
                  </p>
                  <p className="mt-0.5">
                    <span className="text-[var(--color-neon)]">{formatCount(person.changes)}</span>{" "}
                    changes
                  </p>
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5">
                <Meter
                  label="Commits"
                  width={commitPct}
                  tone="accent"
                  detail={`${person.commits}`}
                />
                <Meter
                  label="Line changes"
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
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
        People activity
      </h2>
      {typeof scanned === "number" && typeof total === "number" ? (
        <span className="forge-mono text-[10px] text-[var(--color-text-subtle)]">
          {scanned}/{total} repos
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
      <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-[var(--color-text-subtle)]">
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
