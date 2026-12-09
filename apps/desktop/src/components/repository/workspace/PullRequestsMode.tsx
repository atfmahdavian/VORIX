import { useState } from "react";
import type {
  CiCheck,
  GithubAuthStatus,
  GithubIssue,
  GithubPullRequest,
  GitHook,
  LfsStatus,
  SubmoduleInfo,
} from "@gitmanager/shared-types";
import { Button, EmptyState, Input, LoadingState } from "@gitmanager/ui";
import { ResolvedGitAvatar } from "@/components/repository/GitProfileCard";
import { GithubAuthPanel } from "@/components/settings/GithubAuthPanel";
import { githubProfileUrl } from "@/lib/github-profile";
import { openExternal } from "@/lib/app-update";

export interface PullRequestsModeProps {
  loading: boolean;
  error?: string | null;
  pullRequests: GithubPullRequest[];
  issues?: GithubIssue[];
  hooks?: GitHook[];
  auth: GithubAuthStatus | null;
  ciChecks: CiCheck[];
  ciLoading?: boolean;
  selectedPrNumber: number | null;
  submodules: SubmoduleInfo[];
  lfs: LfsStatus | null;
  gitignore: string;
  gitignoreDirty: boolean;
  currentBranch?: string | null;
  defaultBase?: string | null;
  busy?: boolean;
  onRefresh: () => void;
  onOpenPr: (url: string) => void;
  onSelectPr: (number: number | null) => void;
  onCheckoutPr: (number: number) => void;
  onCreatePr: (input: {
    title: string;
    body: string;
    base: string;
    draft: boolean;
  }) => void;
  onCreateIssue?: (input: { title: string; body: string }) => void;
  onRerunChecks?: (prNumber: number | null) => void;
  onPullLfs?: () => void;
  onFetchLfs?: () => void;
  onFork: () => void;
  onLoginHelper?: () => void;
  onGitignoreChange: (value: string) => void;
  onSaveGitignore: () => void;
}

export function PullRequestsMode({
  loading,
  error,
  pullRequests,
  issues = [],
  hooks = [],
  auth,
  ciChecks,
  ciLoading,
  selectedPrNumber,
  submodules,
  lfs,
  gitignore,
  gitignoreDirty,
  currentBranch,
  defaultBase,
  busy,
  onRefresh,
  onOpenPr,
  onSelectPr,
  onCheckoutPr,
  onCreatePr,
  onCreateIssue,
  onRerunChecks,
  onPullLfs,
  onFetchLfs,
  onFork,
  onGitignoreChange,
  onSaveGitignore,
}: PullRequestsModeProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [base, setBase] = useState(defaultBase ?? "main");
  const [draft, setDraft] = useState(false);
  const [issueTitle, setIssueTitle] = useState("");
  const [issueBody, setIssueBody] = useState("");

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-5 overflow-auto p-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            GitHub & repository tools
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
            PRs · issues · CI · hooks · LFS · .gitignore (via GitHub CLI where needed)
          </p>
        </div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={onRefresh}>
          Refresh
        </Button>
      </div>

      <GithubAuthPanel />

      <section className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Create pull request
        </h3>
        <p className="text-[11px] text-[var(--color-text-muted)]">
          From {currentBranch ?? "current branch"}
          {base ? ` → ${base}` : ""}
        </p>
        <Input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <textarea
          className="min-h-[5rem] w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-2 text-[12px] text-[var(--color-text)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
          placeholder="Description (optional)"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[8rem] flex-1 text-[11px] text-[var(--color-text-muted)]">
            Base branch
            <Input
              className="mt-1"
              value={base}
              onChange={(e) => setBase(e.target.value)}
              placeholder="main"
            />
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={draft}
              onChange={(e) => setDraft(e.target.checked)}
            />
            Draft
          </label>
          <Button
            disabled={busy || !title.trim() || !auth?.loggedIn}
            onClick={() => {
              if (!title.trim()) return;
              onCreatePr({
                title: title.trim(),
                body: body.trim(),
                base: base.trim(),
                draft,
              });
              setTitle("");
              setBody("");
            }}
          >
            Create PR
          </Button>
          <Button size="sm" variant="secondary" disabled={busy || !auth?.loggedIn} onClick={onFork}>
            Fork on GitHub
          </Button>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Open pull requests
        </h3>
        {loading ? (
          <LoadingState label="Loading pull requests…" />
        ) : error ? (
          <EmptyState compact title="Pull requests unavailable" description={error} />
        ) : pullRequests.length === 0 ? (
          <EmptyState
            compact
            title="No open pull requests"
            description="Requires `gh` signed in for this repository."
          />
        ) : (
          <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {pullRequests.map((pr) => (
              <li key={pr.number} className="flex items-center justify-between gap-2 px-3 py-2">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-start"
                  onClick={() =>
                    onSelectPr(selectedPrNumber === pr.number ? null : pr.number)
                  }
                >
                  <span className="flex items-start gap-2">
                    <ResolvedGitAvatar login={pr.author} name={pr.author} size="sm" />
                    <span className="min-w-0 flex-1">
                      <p className="truncate text-sm text-[var(--color-text)]">
                        #{pr.number} {pr.title}
                        {pr.isDraft ? (
                          <span className="ms-2 text-[10px] text-[var(--color-text-subtle)]">
                            draft
                          </span>
                        ) : null}
                        {selectedPrNumber === pr.number ? (
                          <span className="ms-2 text-[10px] text-[var(--color-accent)]">
                            checks
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                        {pr.author ? (
                          <span
                            role="link"
                            tabIndex={0}
                            className="cursor-pointer text-[var(--color-accent)] hover:underline"
                            onClick={(event) => {
                              event.stopPropagation();
                              void openExternal(githubProfileUrl(pr.author!));
                            }}
                            onKeyDown={(event) => {
                              if (event.key !== "Enter" && event.key !== " ") return;
                              event.preventDefault();
                              event.stopPropagation();
                              void openExternal(githubProfileUrl(pr.author!));
                            }}
                          >
                            @{pr.author}
                          </span>
                        ) : (
                          "unknown"
                        )}
                        {pr.headRef && pr.baseRef ? ` · ${pr.headRef} → ${pr.baseRef}` : ""}
                      </p>
                    </span>
                  </span>
                </button>
                <div className="flex shrink-0 gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => onCheckoutPr(pr.number)}
                  >
                    Checkout
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => onOpenPr(pr.url)}>
                    Open
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {selectedPrNumber != null ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
              CI checks · PR #{selectedPrNumber}
            </h3>
            {onRerunChecks ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => onRerunChecks(selectedPrNumber)}
              >
                Re-run checks
              </Button>
            ) : null}
          </div>
          {ciLoading ? (
            <LoadingState label="Loading checks…" />
          ) : ciChecks.length === 0 ? (
            <p className="text-[11px] text-[var(--color-text-muted)]">
              No checks reported for this pull request.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
              {ciChecks.map((check) => (
                <li
                  key={`${check.name}-${check.state}`}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[var(--color-text)]">{check.name}</p>
                    <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                      {check.state}
                      {check.bucket ? ` · ${check.bucket}` : ""}
                    </p>
                  </div>
                  {check.link ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onOpenPr(check.link!)}
                    >
                      Details
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <section className="space-y-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Issues
        </h3>
        {onCreateIssue ? (
          <div className="space-y-2">
            <Input
              placeholder="Issue title"
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
            />
            <textarea
              className="min-h-[4rem] w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-2 text-[12px] text-[var(--color-text)]"
              placeholder="Description (optional)"
              value={issueBody}
              onChange={(e) => setIssueBody(e.target.value)}
            />
            <Button
              size="sm"
              disabled={busy || !issueTitle.trim() || !auth?.loggedIn}
              onClick={() => {
                onCreateIssue({ title: issueTitle.trim(), body: issueBody.trim() });
                setIssueTitle("");
                setIssueBody("");
              }}
            >
              Create issue
            </Button>
          </div>
        ) : null}
        {issues.length === 0 ? (
          <p className="text-[11px] text-[var(--color-text-muted)]">No open issues.</p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {issues.map((issue) => (
              <li key={issue.number} className="flex items-center justify-between gap-2 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-[var(--color-text)]">
                    #{issue.number} {issue.title}
                  </p>
                  <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                    {issue.state}
                    {issue.author ? ` · ${issue.author}` : ""}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onOpenPr(issue.url)}>
                  Open
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Submodules
        </h3>
        {submodules.length === 0 ? (
          <p className="text-[11px] text-[var(--color-text-muted)]">No submodules detected.</p>
        ) : (
          <ul className="space-y-1 text-[12px]">
            {submodules.map((mod) => (
              <li
                key={mod.path}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2 py-1.5"
              >
                <span className="font-medium">{mod.name}</span>
                <span className="ms-2 forge-mono text-[10px] text-[var(--color-text-subtle)]">
                  {mod.path}
                </span>
                {mod.head ? (
                  <span className="ms-2 forge-mono text-[10px] text-[var(--color-accent)]">
                    {mod.head.slice(0, 7)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Git LFS
        </h3>
        <p className="text-[12px] text-[var(--color-text-muted)]">
          {lfs?.tracked
            ? `Git LFS is available · ${lfs.filterCount} filter pattern${lfs.filterCount === 1 ? "" : "s"}`
            : "Git LFS not detected for this repository (or `git lfs` is not installed)."}
        </p>
        {lfs?.tracked ? (
          <div className="flex flex-wrap gap-2">
            {onPullLfs ? (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onPullLfs}>
                LFS pull
              </Button>
            ) : null}
            {onFetchLfs ? (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onFetchLfs}>
                LFS fetch --all
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
          Git hooks
        </h3>
        {hooks.length === 0 ? (
          <p className="text-[11px] text-[var(--color-text-muted)]">
            No active hooks (sample hooks are hidden).
          </p>
        ) : (
          <ul className="space-y-1 text-[12px]">
            {hooks.map((hook) => (
              <li
                key={hook.path}
                className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-2 py-1.5"
              >
                <span className="font-medium">{hook.name}</span>
                <span className="ms-2 text-[10px] text-[var(--color-text-subtle)]">
                  {hook.executable ? "executable" : "not executable"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]">
            .gitignore
          </h3>
          <Button
            size="sm"
            disabled={busy || !gitignoreDirty}
            onClick={onSaveGitignore}
          >
            Save
          </Button>
        </div>
        <textarea
          className="min-h-[12rem] w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3 forge-mono text-[12px] leading-5 text-[var(--color-text)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus)]"
          value={gitignore}
          onChange={(e) => onGitignoreChange(e.target.value)}
          spellCheck={false}
        />
      </section>
    </section>
  );
}
