import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { DiffQuery } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState } from "@gitmanager/ui";
import { CartoonSpiderCorners } from "@/components/art/CartoonSpider";
import {
  RepositoryContextBar,
  type RepositoryWorkspaceMode,
} from "@/components/repository/RepositoryContextBar";
import { BranchesMode } from "@/components/repository/workspace/BranchesMode";
import { ChangesWorkspace } from "@/components/repository/workspace/ChangesWorkspace";
import { HistoryMode } from "@/components/repository/workspace/HistoryMode";
import { PullRequestsMode } from "@/components/repository/workspace/PullRequestsMode";
import { RemotesMode } from "@/components/repository/workspace/RemotesMode";
import { TagsMode } from "@/components/repository/workspace/TagsMode";
import {
  useCommitFilesQuery,
  useInvalidateRepositoryQueries,
  useRepositoriesQuery,
  useRepositoryBranchesQuery,
  useRepositoryDiffQuery,
  useRepositoryHistoryQuery,
  useRepositoryIdentityQuery,
  useRepositoryRemotesQuery,
  useRepositoryStashesQuery,
  useRepositoryStatusQuery,
  useRepositoryUnpushedQuery,
  useSettingsQuery,
  useWorkspacesQuery,
} from "@/hooks/queries";
import { pullWithStash } from "@/lib/bulk-remote";
import { explainGitFailure, isLocalChangesBlockingPull } from "@/lib/git-error";
import {
  isPathLocked,
  lockPaths,
  readLockedPaths,
  unlockPaths,
} from "@/lib/locked-paths";
import { stashMetaKey, upsertStashMeta } from "@/lib/stash-spaces";
import {
  groupStatusEntries,
  isWorkingTreeClean,
  validateCommitMessage,
} from "@/lib/repository-status";
import { InvokeError, isNativeBackendAvailable } from "@/lib/invoke";
import { computeSafeShip } from "@/lib/safe-ship";
import { scanDiffTodos } from "@/lib/todo-scan";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";

export function RepositoryWorkspaceScreen() {
  const { t } = useTranslation();
  const repositoryId = useUiStore((s) => s.activeRepositoryId);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const mode = useUiStore((s) => s.repositoryMode) as RepositoryWorkspaceMode;
  const setRepositoryMode = useUiStore((s) => s.setRepositoryMode);
  const consumePendingHistoryCommit = useUiStore(
    (s) => s.consumePendingHistoryCommit,
  );

  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const repositoriesQuery = useRepositoriesQuery(workspaceId);
  const repository = useMemo(
    () => repositoriesQuery.data?.find((repo) => repo.id === repositoryId) ?? null,
    [repositoriesQuery.data, repositoryId],
  );
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [diffKind, setDiffKind] = useState<"staged" | "unstaged">("unstaged");
  const [sideBySide, setSideBySide] = useState(false);
  const [commitMessage, setCommitMessage] = useState("");
  const [amend, setAmend] = useState(false);
  const [coAuthors, setCoAuthors] = useState("");
  const [tags, setTags] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryTags>>
  >([]);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [prs, setPrs] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryPullRequests>>
  >([]);
  const [prsLoading, setPrsLoading] = useState(false);
  const [prsError, setPrsError] = useState<string | null>(null);
  const [githubAuth, setGithubAuth] = useState<
    Awaited<ReturnType<typeof nativeApi.getGithubAuthStatus>> | null
  >(null);
  const [ciChecks, setCiChecks] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryCiChecks>>
  >([]);
  const [ciLoading, setCiLoading] = useState(false);
  const [selectedPrNumber, setSelectedPrNumber] = useState<number | null>(null);
  const [issues, setIssues] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryIssues>>
  >([]);
  const [hooks, setHooks] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryHooks>>
  >([]);
  const [worktrees, setWorktrees] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryWorktrees>>
  >([]);
  const [cleanupBranches, setCleanupBranches] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryCleanupBranches>>
  >([]);
  const [sinceYouLeft, setSinceYouLeft] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryCommitsSince>>
  >([]);
  const [sinceYouLeftLoading, setSinceYouLeftLoading] = useState(false);
  const [blame, setBlame] = useState<
    Awaited<ReturnType<typeof nativeApi.getRepositoryBlameSummary>> | null
  >(null);
  const [blameLoading, setBlameLoading] = useState(false);
  const [submodules, setSubmodules] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositorySubmodules>>
  >([]);
  const [lfs, setLfs] = useState<
    Awaited<ReturnType<typeof nativeApi.getRepositoryLfsStatus>> | null
  >(null);
  const [gitignore, setGitignore] = useState("");
  const [gitignoreSaved, setGitignoreSaved] = useState("");
  const [gitignoreOpen, setGitignoreOpen] = useState(false);
  const [lockedPaths, setLockedPaths] = useState<string[]>([]);
  const [filePreview, setFilePreview] = useState<
    Awaited<ReturnType<typeof nativeApi.readRepositoryFilePreview>> | null
  >(null);
  const [filePreviewLoading, setFilePreviewLoading] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);
  const [extraCommits, setExtraCommits] = useState<
    Awaited<ReturnType<typeof nativeApi.listRepositoryCommits>>["commits"]
  >([]);
  const [historyNextCursor, setHistoryNextCursor] = useState<string | null>(null);
  const [historyLoadingMore, setHistoryLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [stashPullPrompt, setStashPullPrompt] = useState<{
    remote: string | null;
    branch: string | null;
    detail: string;
  } | null>(null);
  const showFeedback = useFeedbackStore((s) => s.show);

  const settingsQuery = useSettingsQuery();
  const pullStrategy = settingsQuery.data?.pullStrategy ?? "ff-only";
  const statusQuery = useRepositoryStatusQuery(repositoryId);
  const branchesQuery = useRepositoryBranchesQuery(repositoryId);
  const remotesQuery = useRepositoryRemotesQuery(repositoryId);
  const identityQuery = useRepositoryIdentityQuery(repositoryId);
  const historyQuery = useRepositoryHistoryQuery(repositoryId, historySearch);
  const branchForUnpushed = statusQuery.data?.branch;
  const unpushedEnabled = Boolean(
    branchForUnpushed &&
      !branchForUnpushed.detached &&
      branchForUnpushed.upstream &&
      branchForUnpushed.ahead > 0,
  );
  const unpushedQuery = useRepositoryUnpushedQuery(repositoryId, unpushedEnabled);
  const stashesQuery = useRepositoryStashesQuery(repositoryId);
  const commitFilesQuery = useCommitFilesQuery(repositoryId, selectedCommit);

  const diffQueryArgs: DiffQuery | null = useMemo(() => {
    if (!repositoryId) return null;
    if (mode === "changes" && selectedPath) {
      return { kind: diffKind, path: selectedPath };
    }
    if (mode === "history" && selectedCommit && selectedPath) {
      return { kind: "commit", path: selectedPath, commitHash: selectedCommit };
    }
    return null;
  }, [repositoryId, mode, selectedPath, diffKind, selectedCommit]);

  const diffEnabled =
    mode === "changes"
      ? Boolean(selectedPath)
      : mode === "history" && Boolean(selectedCommit && selectedPath);

  const diffQuery = useRepositoryDiffQuery(repositoryId, diffQueryArgs, diffEnabled);
  const invalidateRepo = useInvalidateRepositoryQueries();

  const grouped = useMemo(
    () => groupStatusEntries(statusQuery.data?.entries ?? []),
    [statusQuery.data?.entries],
  );

  useEffect(() => {
    if (!repositoryId) {
      setLockedPaths([]);
      return;
    }
    setLockedPaths(readLockedPaths(repositoryId));
  }, [repositoryId]);

  useEffect(() => {
    if (mode !== "history") return;
    const hash = consumePendingHistoryCommit();
    if (hash) {
      setSelectedCommit(hash);
      setSelectedPath(null);
    }
  }, [mode, repositoryId, consumePendingHistoryCommit]);

  const unlockedPendingPaths = useMemo(() => {
    const locked = new Set(lockedPaths);
    return [...grouped.unstaged, ...grouped.untracked]
      .map((entry) => entry.path)
      .filter((path, index, all) => all.indexOf(path) === index)
      .filter((path) => !isPathLocked(locked, path));
  }, [grouped.unstaged, grouped.untracked, lockedPaths]);

  const unlockedStagedPaths = useMemo(() => {
    const locked = new Set(lockedPaths);
    return grouped.staged
      .map((entry) => entry.path)
      .filter((path, index, all) => all.indexOf(path) === index)
      .filter((path) => !isPathLocked(locked, path));
  }, [grouped.staged, lockedPaths]);

  // Keep selection + diff kind aligned with live status (avoids empty +0/−0 panes).
  useEffect(() => {
    if (mode !== "changes") return;
    const ordered = [
      ...grouped.conflicted,
      ...grouped.unstaged,
      ...grouped.untracked,
      ...grouped.staged,
    ];
    if (ordered.length === 0) {
      if (selectedPath) setSelectedPath(null);
      return;
    }
    const stillPresent = ordered.some((entry) => entry.path === selectedPath);
    if (!selectedPath || !stillPresent) {
      const nextPath = ordered[0]!.path;
      setSelectedPath(nextPath);
      const hasWorktree =
        grouped.conflicted.some((entry) => entry.path === nextPath) ||
        grouped.unstaged.some((entry) => entry.path === nextPath) ||
        grouped.untracked.some((entry) => entry.path === nextPath);
      setDiffKind(hasWorktree ? "unstaged" : "staged");
      return;
    }
    const inStaged = grouped.staged.some((entry) => entry.path === selectedPath);
    const inWorktree =
      grouped.unstaged.some((entry) => entry.path === selectedPath) ||
      grouped.untracked.some((entry) => entry.path === selectedPath) ||
      grouped.conflicted.some((entry) => entry.path === selectedPath);
    if (diffKind === "staged" && !inStaged && inWorktree) setDiffKind("unstaged");
    if (diffKind === "unstaged" && !inWorktree && inStaged) setDiffKind("staged");
  }, [mode, grouped, selectedPath, diffKind]);

  // History: auto-select the first changed file so the diff pane is never blank.
  useEffect(() => {
    if (mode !== "history" || !selectedCommit) return;
    const files = commitFilesQuery.data ?? [];
    if (files.length === 0) {
      if (selectedPath) setSelectedPath(null);
      return;
    }
    if (!selectedPath || !files.some((file) => file.path === selectedPath)) {
      setSelectedPath(files[0]!.path);
    }
  }, [mode, selectedCommit, commitFilesQuery.data, selectedPath]);

  const currentBranch = statusQuery.data?.branch.head ?? null;
  const branchStatus = statusQuery.data?.branch;
  const canUndoLastCommit = Boolean(
    branchStatus?.oid &&
      !branchStatus.detached &&
      (!branchStatus.upstream || branchStatus.ahead > 0),
  );
  const canAmendSafely = Boolean(
    branchStatus?.oid &&
      !branchStatus.detached &&
      (!branchStatus.upstream || branchStatus.ahead > 0),
  );

  const failureDetails = (err: unknown, fallback: string) => {
    const raw =
      err instanceof InvokeError
        ? (err.appError.details ?? err.message)
        : err instanceof Error
          ? err.message
          : fallback;
    return explainGitFailure(raw);
  };

  const buildCommitMessage = () => {
    const base = commitMessage.trim();
    const trailers = coAuthors
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) =>
        line.toLowerCase().startsWith("co-authored-by:")
          ? line
          : `Co-authored-by: ${line}`,
      );
    if (trailers.length === 0) return base;
    return `${base}\n\n${trailers.join("\n")}`;
  };

  const reloadTags = async () => {
    if (!repositoryId) return;
    setTagsLoading(true);
    try {
      setTags(await nativeApi.listRepositoryTags(repositoryId));
    } catch (err) {
      setError(failureDetails(err, "Could not load tags."));
    } finally {
      setTagsLoading(false);
    }
  };

  const reloadWorktrees = async () => {
    if (!repositoryId) return;
    try {
      setWorktrees(await nativeApi.listRepositoryWorktrees(repositoryId));
    } catch {
      setWorktrees([]);
    }
  };

  const reloadCleanupBranches = async () => {
    if (!repositoryId) return;
    try {
      setCleanupBranches(
        await nativeApi.listRepositoryCleanupBranches(repositoryId),
      );
    } catch {
      setCleanupBranches([]);
    }
  };

  const loadSinceYouLeft = async () => {
    if (!repositoryId) return;
    setSinceYouLeftLoading(true);
    try {
      // Prefer last opened timestamp; fall back to last 2 days of activity.
      const recent = await nativeApi.listRecentRepositories(40);
      const openedAt =
        recent.find((entry) => entry.repositoryId === repositoryId)?.openedAt ??
        null;
      const since = openedAt ?? "2 days ago";
      setSinceYouLeft(
        await nativeApi.listRepositoryCommitsSince(repositoryId, since, 20),
      );
    } catch {
      setSinceYouLeft([]);
    } finally {
      setSinceYouLeftLoading(false);
    }
  };

  const loadCiChecks = async (prNumber: number | null) => {
    if (!repositoryId || prNumber == null) {
      setCiChecks([]);
      return;
    }
    setCiLoading(true);
    try {
      setCiChecks(await nativeApi.listRepositoryCiChecks(repositoryId, prNumber));
    } catch {
      setCiChecks([]);
    } finally {
      setCiLoading(false);
    }
  };

  const reloadGithubTools = async () => {
    if (!repositoryId) return;
    setPrsLoading(true);
    setPrsError(null);
    try {
      const [nextPrs, nextSubs, nextLfs, ignore, auth, nextIssues, nextHooks] =
        await Promise.all([
          nativeApi.listRepositoryPullRequests(repositoryId).catch((err) => {
            setPrsError(failureDetails(err, "Could not list pull requests."));
            return [] as Awaited<
              ReturnType<typeof nativeApi.listRepositoryPullRequests>
            >;
          }),
          nativeApi.listRepositorySubmodules(repositoryId),
          nativeApi.getRepositoryLfsStatus(repositoryId),
          nativeApi.getRepositoryGitignore(repositoryId),
          nativeApi.getGithubAuthStatus().catch(() => null),
          nativeApi.listRepositoryIssues(repositoryId, "open").catch(() => []),
          nativeApi.listRepositoryHooks(repositoryId).catch(() => []),
        ]);
      setPrs(nextPrs);
      setSubmodules(nextSubs);
      setLfs(nextLfs);
      setGitignore(ignore);
      setGitignoreSaved(ignore);
      setGithubAuth(auth);
      setIssues(nextIssues);
      setHooks(nextHooks);
      if (selectedPrNumber != null) {
        await loadCiChecks(selectedPrNumber);
      }
    } catch (err) {
      setError(failureDetails(err, "Could not load GitHub tools."));
    } finally {
      setPrsLoading(false);
    }
  };

  useEffect(() => {
    if (mode === "tags") void reloadTags();
    if (mode === "github") void reloadGithubTools();
    if (mode === "branches") {
      void reloadWorktrees();
      void reloadCleanupBranches();
    }
    if (mode === "changes") void loadSinceYouLeft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, repositoryId]);

  useEffect(() => {
    setBlame(null);
  }, [selectedPath, repositoryId]);

  useEffect(() => {
    if (!repositoryId || !selectedPath || mode !== "changes") {
      setFilePreview(null);
      return;
    }
    if (!/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(selectedPath)) {
      setFilePreview(null);
      return;
    }
    let cancelled = false;
    setFilePreviewLoading(true);
    void nativeApi
      .readRepositoryFilePreview(repositoryId, selectedPath)
      .then((preview) => {
        if (!cancelled) setFilePreview(preview);
      })
      .catch(() => {
        if (!cancelled) setFilePreview(null);
      })
      .finally(() => {
        if (!cancelled) setFilePreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repositoryId, selectedPath, mode, statusQuery.dataUpdatedAt]);

  const defaultRemote = remotesQuery.data?.[0]?.name ?? "origin";
  const commitValidation = validateCommitMessage(commitMessage);
  const stagedCount = unlockedStagedPaths.length;

  useEffect(() => {
    setExtraCommits([]);
    setHistoryNextCursor(historyQuery.data?.nextCursor ?? null);
  }, [historyQuery.dataUpdatedAt, historyQuery.data?.nextCursor, historySearch, repositoryId]);

  const runMutation = async (
    fn: () => Promise<void>,
    successTitle: string,
    options?: {
      successDetail?: string | ((statusAhead: number, needsPublish: boolean) => string | undefined);
      successAction?: (
        statusAhead: number,
        needsPublish: boolean,
      ) => { run: () => void; label: string } | null;
    },
  ) => {
    if (!repositoryId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await fn();
      await invalidateRepo(repositoryId, workspaceId);
      const refreshed = await statusQuery.refetch();
      const branch = refreshed.data?.branch;
      const statusAhead =
        branch && !branch.detached ? Math.max(0, branch.ahead) : 0;
      const needsPublish = Boolean(
        branch?.head && !branch.detached && !branch.upstream,
      );
      const detail =
        typeof options?.successDetail === "function"
          ? options.successDetail(statusAhead, needsPublish)
          : options?.successDetail;
      const action = options?.successAction?.(statusAhead, needsPublish);
      showFeedback(
        "success",
        successTitle,
        detail,
        action?.run,
        action?.label,
      );
    } catch (err) {
      const details = failureDetails(err, "Operation failed.");
      setError(details);
      showFeedback("error", successTitle, details, () => {
        void runMutation(fn, successTitle, options);
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const commitSuccessOptions = {
    successDetail: (ahead: number, needsPublish: boolean) => {
      if (needsPublish) {
        return "This branch is only on your machine — publish it to share the commit.";
      }
      if (ahead > 0) {
        return `${ahead} commit${ahead === 1 ? "" : "s"} ready to push to the remote.`;
      }
      return undefined;
    },
    successAction: (ahead: number, needsPublish: boolean) => {
      if (needsPublish) {
        return { run: () => runPush(true), label: "Publish" };
      }
      if (ahead > 0) {
        return { run: () => runPush(false), label: `Push ${ahead}` };
      }
      return null;
    },
  };

  const runPull = async (remote: string | null, branch: string | null) => {
    if (!repositoryId || busyRef.current) return;
    if (!branch) {
      const details = "Check out a branch before pulling.";
      setError(details);
      showFeedback("error", "Pull failed", details);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await nativeApi.pullRepository(repositoryId, remote, branch, pullStrategy);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      showFeedback("success", "Pulled");
    } catch (err) {
      const details = failureDetails(err, "Pull failed.");
      if (isLocalChangesBlockingPull(details)) {
        setStashPullPrompt({ remote, branch, detail: details });
        showFeedback("info", "Local changes block pull", "Stash them to continue.");
      } else {
        setError(details);
        showFeedback("error", "Pull failed", details, () => {
          void runPull(remote, branch);
        });
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const confirmStashAndPull = async () => {
    if (!repositoryId || !stashPullPrompt || busyRef.current) return;
    const { remote, branch } = stashPullPrompt;
    setStashPullPrompt(null);
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const outcome = await pullWithStash(repositoryId, remote, branch);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      if (outcome.popConflict) {
        showFeedback(
          "info",
          "Pulled — stash has conflicts",
          outcome.popConflict,
        );
      } else {
        showFeedback("success", "Stashed, pulled, and restored changes");
      }
    } catch (err) {
      const details = failureDetails(err, "Stash & pull failed.");
      setError(details);
      showFeedback("error", "Stash & pull failed", details);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const runPush = (setUpstream: boolean, forceWithLease = false) => {
    if (!currentBranch) {
      const details = "Check out a branch before pushing.";
      setError(details);
      showFeedback("error", "Push failed", details);
      return;
    }
    const ship = computeSafeShip({
      branch: statusQuery.data?.branch,
      dirty: statusQuery.data ? !isWorkingTreeClean(statusQuery.data) : false,
      conflictCount: grouped.conflicted.length,
      needsPublish: Boolean(
        statusQuery.data?.branch.head &&
          !statusQuery.data.branch.detached &&
          !statusQuery.data.branch.upstream,
      ),
    });
    if (ship.tone === "blocked" || ship.tone === "caution") {
      // Never block the push with a native dialog: the Tauri webview cannot
      // show it, so the action looked dead. Report the score instead.
      showFeedback(
        ship.tone === "blocked" ? "error" : "info",
        `Safe Ship ${ship.tone} (${ship.score}/100)`,
        ship.reasons.join(" · "),
      );
    }
    void runMutation(
      () =>
        nativeApi.pushRepository(
          repositoryId!,
          defaultRemote,
          currentBranch,
          setUpstream,
          forceWithLease,
        ),
      forceWithLease
        ? "Force-pushed (with lease)"
        : setUpstream
          ? "Branch published"
          : "Pushed",
    );
  };

  const refresh = async () => {
    if (!repositoryId || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await nativeApi.refreshRepositoryMetadata(repositoryId);
      await invalidateRepo(repositoryId, workspaceId);
      await statusQuery.refetch();
      showFeedback("success", "Repository refreshed");
    } catch (err) {
      const details = failureDetails(err, "Refresh failed.");
      setError(details);
      showFeedback("error", "Refresh failed", details, () => {
        void refresh();
      });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (!repositoryId) {
    return (
      <RepositoryEmptyState
        title="No repository selected"
        description="Choose a repository from the dashboard or sidebar to open the workspace."
        action={
          <Button variant="secondary" onClick={() => setView("dashboard")}>
            Back to dashboard
          </Button>
        }
      />
    );
  }

  if (!isNativeBackendAvailable()) {
    return (
      <RepositoryEmptyState
        title="Backend required"
        description="Open the desktop app (`pnpm dev`) or the web runtime (`pnpm web`) to work with real repositories."
        action={
          <Button variant="secondary" onClick={() => setView("dashboard")}>
            Back to dashboard
          </Button>
        }
      />
    );
  }

  const handleSelectFile = (
    path: string,
    bucket: "staged" | "unstaged" | "untracked" | "conflicted",
  ) => {
    setSelectedPath(path);
    if (bucket === "staged") setDiffKind("staged");
    else if (bucket === "unstaged" || bucket === "untracked") setDiffKind("unstaged");
    else setDiffKind("unstaged");
  };

  const diffError =
    diffQuery.error instanceof Error ? diffQuery.error.message : null;

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      data-testid="repository-workspace"
    >
      <CartoonSpiderCorners uid="repo" density="single" />
      <RepositoryContextBar
        name={repository?.name ?? repositoryId}
        path={repository?.path ?? null}
        branch={statusQuery.data?.branch}
        branches={branchesQuery.data ?? []}
        busy={busy}
        error={error}
        mode={mode}
        onModeChange={(next) => {
          setRepositoryMode(next);
          if (next !== "history") setSelectedCommit(null);
        }}
        onRefresh={() => void refresh()}
        onCheckout={(name) =>
          void runMutation(
            () => nativeApi.checkoutRepositoryBranch(repositoryId, name),
            "Branch checked out",
          )
        }
        onCreateBranch={(name, checkout) =>
          void runMutation(
            () => nativeApi.createRepositoryBranch(repositoryId, name, checkout),
            "Branch created",
          )
        }
        onFetch={() =>
          void runMutation(
            () => nativeApi.fetchRepository(repositoryId, null),
            "Fetched",
          )
        }
        onPull={() => void runPull(null, currentBranch)}
        onPush={() => runPush(false)}
        onPublish={() => runPush(true)}
        onForcePush={() => runPush(false, true)}
        onOpenInSystem={(action) =>
          void runMutation(
            () => nativeApi.openRepositoryInSystem(repositoryId, action),
            action === "reveal"
              ? "Opened in Finder"
              : action === "terminal"
                ? "Opened in Terminal"
                : "Opened in editor",
          )
        }
        dirty={
          statusQuery.data ? !isWorkingTreeClean(statusQuery.data) : false
        }
        conflictCount={grouped.conflicted.length}
      />

      {mode === "changes" ? (
        <ChangesWorkspace
          repositoryId={repositoryId}
          loading={statusQuery.isLoading}
          grouped={grouped}
          selectedPath={selectedPath}
          onSelectPath={handleSelectFile}
          diffKind={diffKind}
          onDiffKindChange={setDiffKind}
          sideBySide={sideBySide}
          onSideBySideChange={setSideBySide}
          diff={diffQuery.data}
          diffLoading={diffQuery.isLoading}
          diffError={diffError}
          filePreview={filePreview}
          filePreviewLoading={filePreviewLoading}
          commitMessage={commitMessage}
          amend={amend}
          onCommitMessage={setCommitMessage}
          onAmend={setAmend}
          coAuthors={coAuthors}
          onCoAuthors={setCoAuthors}
          canAmendSafely={canAmendSafely}
          stagedCount={stagedCount}
          branchName={currentBranch}
          messageInvalid={!commitValidation.valid}
          commitHint={commitValidation.error}
          aheadCount={branchStatus && !branchStatus.detached ? branchStatus.ahead : 0}
          needsPublish={Boolean(
            branchStatus?.head && !branchStatus.detached && !branchStatus.upstream,
          )}
          unpushedCommits={unpushedQuery.data ?? []}
          unpushedLoading={unpushedQuery.isPending || unpushedQuery.isFetching}
          onPush={() => runPush(false)}
          onPublish={() => runPush(true)}
          onUndoUnpushedCount={(count) =>
            void runMutation(async () => {
              const result = await nativeApi.undoUnpushedCommitsRepository(
                repositoryId,
                count,
              );
              setAmend(false);
              setCommitMessage(count === 1 ? result.message : "");
            }, count === 1 ? "Undid last commit" : `Undid ${count} commits`)
          }
          onOpenUnpushedCommit={(hash) => {
            const commit = (unpushedQuery.data ?? []).find((row) => row.hash === hash);
            if (commit) {
              setExtraCommits((prev) =>
                prev.some((row) => row.hash === hash) ? prev : [commit, ...prev],
              );
            }
            setSelectedPath(null);
            setSelectedCommit(hash);
            setRepositoryMode("history");
          }}
          onCommit={() => {

            const lockedStaged = grouped.staged
              .map((entry) => entry.path)
              .filter((path) => isPathLocked(lockedPaths, path));
            if (unlockedStagedPaths.length === 0 && !amend) {
              showFeedback(
                "error",
                "Nothing to commit",
                lockedStaged.length > 0
                  ? "Staged files are locked. Unlock them or leave them out."
                  : "Select unlocked files to include in the commit.",
              );
              return;
            }
            void runMutation(
              async () => {
                if (lockedStaged.length > 0) {
                  await nativeApi.unstageRepositoryPaths(
                    repositoryId,
                    lockedStaged,
                  );
                }
                await nativeApi.commitRepository(
                  repositoryId,
                  buildCommitMessage(),
                  amend,
                );
                setCommitMessage("");
                setCoAuthors("");
                setAmend(false);
              },
              "Committed",
              commitSuccessOptions,
            );
          }}
          onStageAllAndCommit={() => {

            if (unlockedPendingPaths.length === 0 && unlockedStagedPaths.length === 0) {
              showFeedback(
                "error",
                "Nothing to commit",
                lockedPaths.length > 0
                  ? "Unlock files first, or leave locked files out of the commit."
                  : "Select files to include in the commit.",
              );
              return;
            }
            void runMutation(
              async () => {
                if (unlockedPendingPaths.length > 0) {
                  await nativeApi.stageRepositoryPaths(
                    repositoryId,
                    unlockedPendingPaths,
                  );
                }
                await nativeApi.commitRepository(
                  repositoryId,
                  buildCommitMessage(),
                  false,
                );
                setCommitMessage("");
                setCoAuthors("");
                setAmend(false);
              },
              "Committed",
              commitSuccessOptions,
            );
          }}
          lockedPaths={lockedPaths}
          onLockPaths={(paths) => {
            if (!repositoryId) return;
            const stagedLocked = paths.filter((path) =>
              grouped.staged.some((entry) => entry.path === path),
            );
            void (async () => {
              if (stagedLocked.length > 0) {
                try {
                  await nativeApi.unstageRepositoryPaths(repositoryId, stagedLocked);
                } catch {
                  // Still lock locally even if unstage fails.
                }
              }
              setLockedPaths(lockPaths(repositoryId, paths));
              await invalidateRepo(repositoryId);
              showFeedback(
                "success",
                "Locked from commit",
                "Hidden until you unlock — safe from accidental commits.",
              );
            })();
          }}
          onUnlockPaths={(paths) => {
            if (!repositoryId) return;
            setLockedPaths(unlockPaths(repositoryId, paths));
            showFeedback("success", "Unlocked", "You can include these files again.");
          }}
          onCommitAndPush={() => {
            if (!currentBranch) {
              showFeedback("error", "Commit failed", "Check out a branch first.");
              return;
            }

            const publish = Boolean(
              branchStatus?.head && !branchStatus.detached && !branchStatus.upstream,
            );
            const ship = computeSafeShip({
              branch: statusQuery.data?.branch,
              dirty: statusQuery.data ? !isWorkingTreeClean(statusQuery.data) : false,
              conflictCount: grouped.conflicted.length,
              needsPublish: publish,
            });
            if (ship.tone === "blocked" || ship.tone === "caution") {
              showFeedback(
                ship.tone === "blocked" ? "error" : "info",
                `Safe Ship ${ship.tone} (${ship.score}/100)`,
                ship.reasons.join(" · "),
              );
            }
            if (grouped.staged.length === 0) {
              showFeedback(
                "error",
                "Nothing selected",
                "Tick files in Changes to include them in this commit.",
              );
              return;
            }
            void runMutation(
              async () => {
                await nativeApi.commitRepository(
                  repositoryId,
                  buildCommitMessage(),
                  false,
                );
                setCommitMessage("");
                setCoAuthors("");
                setAmend(false);
                await nativeApi.pushRepository(
                  repositoryId,
                  defaultRemote,
                  currentBranch,
                  publish,
                  false,
                );
              },
              publish ? "Committed & published" : "Committed & pushed",
            );
          }}
          canUndoLastCommit={canUndoLastCommit}
          onUndoLastCommit={() =>
            void runMutation(async () => {
              const result = await nativeApi.undoLastCommitRepository(repositoryId);
              setAmend(false);
              setCommitMessage(result.message);
            }, "Undid last commit")
          }
          onStage={(paths) => {
            const locked = new Set(lockedPaths);
            const allowed = paths.filter((path) => !isPathLocked(locked, path));
            if (allowed.length === 0) {
              showFeedback(
                "error",
                "File is locked",
                "Unlock it from the Locked section before including it in a commit.",
              );
              return;
            }
            void runMutation(
              () => nativeApi.stageRepositoryPaths(repositoryId, allowed),
              "Staged",
            );
          }}
          onStageHunk={(patch) =>
            void runMutation(
              () => nativeApi.applyRepositoryPatch(repositoryId, patch, true, false),
              "Hunk staged",
            )
          }
          onUnstageHunk={(patch) =>
            void runMutation(
              () => nativeApi.applyRepositoryPatch(repositoryId, patch, true, true),
              "Hunk unstaged",
            )
          }
          onStageAll={() => {
            if (unlockedPendingPaths.length === 0) {
              showFeedback(
                "error",
                "Nothing to select",
                lockedPaths.length > 0
                  ? "Remaining files are locked. Unlock them first."
                  : "No pending files to include.",
              );
              return;
            }
            void runMutation(
              () =>
                nativeApi.stageRepositoryPaths(repositoryId, unlockedPendingPaths),
              "Staged unlocked files",
            );
          }}
          onUnstage={(paths) =>
            void runMutation(
              () => nativeApi.unstageRepositoryPaths(repositoryId, paths),
              "Unstaged",
            )
          }
          onUnstageAll={() =>
            void runMutation(
              () => nativeApi.unstageAllRepositoryPaths(repositoryId),
              "Unstaged all changes",
            )
          }
          onDiscardAllUnstaged={() =>
            void runMutation(
              () => nativeApi.discardAllUnstagedChanges(repositoryId),
              "Discarded unstaged changes",
            )
          }
          onDiscardPaths={(paths) =>
            void runMutation(
              () => nativeApi.discardRepositoryPaths(repositoryId, paths),
              "Discarded changes",
            )
          }
          onResolveOurs={(paths) =>
            void runMutation(
              () =>
                nativeApi.resolveConflictPaths(repositoryId, paths, "ours"),
              "Resolved using ours",
            )
          }
          onResolveTheirs={(paths) =>
            void runMutation(
              () =>
                nativeApi.resolveConflictPaths(repositoryId, paths, "theirs"),
              "Resolved using theirs",
            )
          }
          onIgnorePaths={(patterns, paths) =>
            void runMutation(async () => {
              await nativeApi.ignoreRepositoryPaths(
                repositoryId,
                patterns,
                paths,
              );
              const next = await nativeApi.getRepositoryGitignore(repositoryId);
              setGitignore(next);
              setGitignoreSaved(next);
            }, "Added to .gitignore")
          }
          onEditGitignore={() => setGitignoreOpen(true)}
          onRevealPath={(path) =>
            void runMutation(
              () =>
                nativeApi.openRepositoryInSystem(repositoryId, "reveal", path),
              "Revealed on disk",
            )
          }
          onOpenPathInEditor={(path) =>
            void runMutation(
              () =>
                nativeApi.openRepositoryInSystem(repositoryId, "editor", path),
              "Opened in editor",
            )
          }
          busy={busy}

          stashes={stashesQuery.data ?? []}
          stashesLoading={stashesQuery.isPending}
          onStash={(message, options) =>
            void runMutation(
              async () => {
                await nativeApi.stashPushRepository(
                  repositoryId,
                  message || "VORIX: stash",
                );
                if (options?.spaceId || options?.pin) {
                  const listed =
                    await nativeApi.listRepositoryStashes(repositoryId);
                  const newest = listed[0];
                  if (newest) {
                    upsertStashMeta(repositoryId, stashMetaKey(newest), {
                      spaceId: options.spaceId ?? null,
                      pinned: Boolean(options.pin),
                    });
                  }
                }
              },
              "Changes stashed",
            )
          }
          onStashApply={(stashRef) =>
            void runMutation(
              () => nativeApi.stashApplyRepository(repositoryId, stashRef),
              "Stash applied",
            )
          }
          onStashPop={(stashRef) =>
            void runMutation(
              () => nativeApi.stashPopRepository(repositoryId, undefined, stashRef),
              "Stash popped",
            )
          }
          onStashDrop={(stashRef) =>
            void runMutation(
              () => nativeApi.stashDropRepository(repositoryId, stashRef),
              "Stash dropped",
            )
          }
          todoHits={scanDiffTodos(diffQuery.data)}
          sinceYouLeft={sinceYouLeft}
          sinceYouLeftLoading={sinceYouLeftLoading}
          onOpenSinceCommit={(hash) => {
            const commit = sinceYouLeft.find((row) => row.hash === hash);
            if (commit) {
              setExtraCommits((prev) =>
                prev.some((row) => row.hash === hash) ? prev : [commit, ...prev],
              );
            }
            setSelectedPath(null);
            setSelectedCommit(hash);
            setRepositoryMode("history");
          }}
          blame={blame}
          blameLoading={blameLoading}
          onLoadBlame={() => {
            if (!selectedPath) return;
            setBlameLoading(true);
            void nativeApi
              .getRepositoryBlameSummary(repositoryId, selectedPath)
              .then(setBlame)
              .catch(() => setBlame(null))
              .finally(() => setBlameLoading(false));
          }}
        />
      ) : null}

      {mode === "history" ? (
        <HistoryMode
          repositoryId={repositoryId}
          search={historySearch}
          onSearch={(value) => {
            setHistorySearch(value);
            setExtraCommits([]);
          }}
          loading={historyQuery.isPending}
          error={
            historyQuery.isError
              ? failureDetails(historyQuery.error, "Could not load commit history.")
              : null
          }
          commits={[...(historyQuery.data?.commits ?? []), ...extraCommits]}
          unpushedHashes={new Set((unpushedQuery.data ?? []).map((c) => c.hash))}
          onPushUnpushed={
            (unpushedQuery.data?.length ?? 0) > 0 ? () => runPush(false) : undefined
          }
          onCherryPick={(hash) =>
            void runMutation(
              () => nativeApi.cherryPickRepositoryCommit(repositoryId, hash),
              "Cherry-picked",
            )
          }
          onRevert={(hash) =>
            void runMutation(
              () => nativeApi.revertRepositoryCommit(repositoryId, hash),
              "Reverted",
            )
          }
          onReset={(hash, mode) =>
            void runMutation(
              () => nativeApi.resetRepositoryToCommit(repositoryId, hash, mode),
              `Reset (${mode})`,
            )
          }
          onSquash={(count, message) =>
            void runMutation(async () => {
              await nativeApi.squashUnpushedCommitsRepository(
                repositoryId,
                count,
                message,
              );
            }, `Squashed ${count} commits`)
          }
          unpushedCount={unpushedQuery.data?.length ?? 0}
          selectedCommit={selectedCommit}
          onSelectCommit={(hash) => {
            setSelectedCommit(hash);
            setSelectedPath(null);
          }}
          selectedPath={selectedPath}
          onSelectPath={setSelectedPath}
          commitFiles={commitFilesQuery.data}
          commitFilesLoading={commitFilesQuery.isPending || commitFilesQuery.isFetching}
          diff={diffQuery.data}
          diffLoading={diffQuery.isLoading}
          diffError={diffError}
          onLoadMore={async () => {
            if (!repositoryId || !historyNextCursor || historyLoadingMore) return;
            setHistoryLoadingMore(true);
            try {
              const page = await nativeApi.listRepositoryCommits(repositoryId, {
                limit: 50,
                cursor: historyNextCursor,
                search: historySearch.trim() || null,
              });
              setExtraCommits((prev) => [...prev, ...page.commits]);
              setHistoryNextCursor(page.nextCursor ?? null);
            } catch (err) {
              const details = failureDetails(err, "Could not load more commits.");
              setError(details);
              showFeedback("error", "History failed", details);
            } finally {
              setHistoryLoadingMore(false);
            }
          }}
          hasMore={Boolean(historyNextCursor)}
          loadingMore={historyLoadingMore}
          identity={identityQuery.data ?? null}
          identityLoading={identityQuery.isLoading}
        />
      ) : null}

      {mode === "branches" ? (
        <BranchesMode
          loading={branchesQuery.isLoading}
          branches={branchesQuery.data ?? []}
          currentBranch={statusQuery.data?.branch.head}
          busy={busy}
          onCheckout={(name) =>
            void runMutation(
              () => nativeApi.checkoutRepositoryBranch(repositoryId, name),
              "Branch checked out",
            )
          }
          onCreate={(name, checkout) =>
            void runMutation(
              () => nativeApi.createRepositoryBranch(repositoryId, name, checkout),
              "Branch created",
            )
          }
          onRename={(oldName, newName) =>
            void runMutation(
              () => nativeApi.renameRepositoryBranch(repositoryId, oldName, newName),
              "Branch renamed",
            )
          }
          onDelete={(name) =>
            void runMutation(async () => {
              await nativeApi.deleteRepositoryBranch(repositoryId, name);
              await reloadCleanupBranches();
            }, "Branch deleted")
          }
          onMerge={(source, ffOnly) =>
            void runMutation(
              () => nativeApi.mergeRepositoryBranch(repositoryId, source, ffOnly),
              "Merged",
            )
          }
          upstream={statusQuery.data?.branch.upstream}
          onRebase={(onto) =>
            void runMutation(
              () => nativeApi.rebaseRepositoryBranch(repositoryId, onto),
              "Rebased",
            )
          }
          worktrees={worktrees}
          cleanupBranches={cleanupBranches}
          onRefreshWorktrees={() => void reloadWorktrees()}
          onRefreshCleanup={() => void reloadCleanupBranches()}
          onAddWorktree={({ path, branch, createBranch }) =>
            void runMutation(async () => {
              await nativeApi.addRepositoryWorktree(
                repositoryId,
                path,
                branch,
                createBranch,
              );
              await reloadWorktrees();
            }, "Worktree added")
          }
          onRemoveWorktree={(path) =>
            void runMutation(async () => {
              await nativeApi.removeRepositoryWorktree(repositoryId, path, true);
              await reloadWorktrees();
            }, "Worktree removed")
          }
        />
      ) : null}

      {mode === "tags" ? (
        <TagsMode
          loading={tagsLoading}
          tags={tags}
          defaultRemote={defaultRemote}
          busy={busy}
          onRefresh={() => void reloadTags()}
          onCreate={(name, message) =>
            void runMutation(async () => {
              await nativeApi.createRepositoryTag(
                repositoryId,
                name,
                message || null,
                null,
              );
              await reloadTags();
            }, "Tag created")
          }
          onDelete={(name) =>
            void runMutation(async () => {
              await nativeApi.deleteRepositoryTag(repositoryId, name);
              await reloadTags();
            }, "Tag deleted")
          }
          onPush={(name) =>
            void runMutation(
              () => nativeApi.pushRepositoryTag(repositoryId, defaultRemote, name),
              "Tag pushed",
            )
          }
        />
      ) : null}

      {mode === "github" ? (
        <PullRequestsMode
          loading={prsLoading}
          error={prsError}
          pullRequests={prs}
          issues={issues}
          hooks={hooks}
          auth={githubAuth}
          ciChecks={ciChecks}
          ciLoading={ciLoading}
          selectedPrNumber={selectedPrNumber}
          submodules={submodules}
          lfs={lfs}
          gitignore={gitignore}
          gitignoreDirty={gitignore !== gitignoreSaved}
          currentBranch={currentBranch}
          defaultBase="main"
          busy={busy}
          onRefresh={() => void reloadGithubTools()}
          onOpenPr={(url) => {
            void import("@tauri-apps/plugin-opener")
              .then(({ openUrl }) => openUrl(url))
              .catch(() => {
                window.open(url, "_blank", "noopener,noreferrer");
              });
          }}
          onSelectPr={(number) => {
            setSelectedPrNumber(number);
            void loadCiChecks(number);
          }}
          onCheckoutPr={(number) =>
            void runMutation(
              () => nativeApi.checkoutRepositoryPullRequest(repositoryId, number),
              `Checked out PR #${number}`,
            )
          }
          onRerunChecks={(prNumber) =>
            void runMutation(async () => {
              await nativeApi.rerunRepositoryCiChecks(repositoryId, prNumber);
              await loadCiChecks(prNumber);
            }, "Re-ran checks")
          }
          onCreateIssue={({ title, body }) =>
            void runMutation(async () => {
              const created = await nativeApi.createRepositoryIssue(
                repositoryId,
                title,
                body || null,
              );
              await reloadGithubTools();
              if (created.url) {
                void import("@tauri-apps/plugin-opener")
                  .then(({ openUrl }) => openUrl(created.url))
                  .catch(() => {
                    window.open(created.url, "_blank", "noopener,noreferrer");
                  });
              }
            }, "Issue created")
          }
          onPullLfs={() =>
            void runMutation(
              () => nativeApi.pullRepositoryLfs(repositoryId),
              "LFS pull done",
            )
          }
          onFetchLfs={() =>
            void runMutation(
              () => nativeApi.fetchRepositoryLfs(repositoryId),
              "LFS fetch done",
            )
          }
          onCreatePr={({ title, body, base, draft }) =>
            void runMutation(async () => {
              const created = await nativeApi.createRepositoryPullRequest(
                repositoryId,
                title,
                body || null,
                base || null,
                draft,
              );
              await reloadGithubTools();
              if (created.url) {
                void import("@tauri-apps/plugin-opener")
                  .then(({ openUrl }) => openUrl(created.url))
                  .catch(() => {
                    window.open(created.url, "_blank", "noopener,noreferrer");
                  });
              }
            }, "Pull request created")
          }
          onFork={() =>
            void runMutation(async () => {
              await nativeApi.forkRepositoryOnGithub(repositoryId);
            }, "Fork created on GitHub")
          }
          onLoginHelper={() =>
            void runMutation(
              () => nativeApi.openRepositoryInSystem(repositoryId, "terminal"),
              "Terminal opened — run: gh auth login",
            )
          }
          onGitignoreChange={setGitignore}
          onSaveGitignore={() =>
            void runMutation(async () => {
              await nativeApi.setRepositoryGitignore(repositoryId, gitignore);
              setGitignoreSaved(gitignore);
            }, "Saved .gitignore")
          }
        />
      ) : null}

      {mode === "remotes" ? (
        <RemotesMode
          loading={remotesQuery.isLoading}
          remotes={remotesQuery.data ?? []}
          currentBranch={currentBranch ?? ""}
          onPublish={(remote, branch) =>
            void runMutation(
              () =>
                nativeApi.pushRepository(repositoryId, remote, branch, true),
              "Branch published",
            )
          }
          onAdd={(name, url) =>
            void runMutation(
              () => nativeApi.addRepositoryRemote(repositoryId, name, url),
              "Remote added",
            )
          }
          onSetUrl={(name, url) =>
            void runMutation(
              () => nativeApi.setRepositoryRemoteUrl(repositoryId, name, url),
              "Remote URL updated",
            )
          }
          onRemove={(name) =>
            void runMutation(
              () => nativeApi.removeRepositoryRemote(repositoryId, name),
              "Remote removed",
            )
          }
          onFetch={(remote) =>
            void runMutation(
              () => nativeApi.fetchRepository(repositoryId, remote),
              "Fetched",
            )
          }
          onPull={(remote, branch) => void runPull(remote, branch)}
          onPush={(remote, branch) => {
            if (!branch) {
              const details = "Check out a branch before pushing.";
              setError(details);
              showFeedback("error", "Push failed", details);
              return;
            }
            void runMutation(
              () => nativeApi.pushRepository(repositoryId, remote, branch, false),
              "Pushed",
            );
          }}
        />
      ) : null}

      <Dialog
        open={gitignoreOpen}
        title={t("gitignore.title")}
        description={t("gitignore.desc")}
        className="max-w-2xl"
        onClose={() => setGitignoreOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setGitignoreOpen(false)}>
              {gitignore === gitignoreSaved ? t("common.close") : t("common.cancel")}
            </Button>
            <Button
              disabled={gitignore === gitignoreSaved || busy}
              loading={busy}
              onClick={() => {
                void runMutation(async () => {
                  await nativeApi.setRepositoryGitignore(repositoryId, gitignore);
                  setGitignoreSaved(gitignore);
                  setGitignoreOpen(false);
                }, t("gitignore.saved"));
              }}
            >
              {t("gitignore.save")}
            </Button>
          </>
        }
      >
        <textarea
          className="gm-field min-h-[16rem] w-full resize-y py-2 forge-mono text-caption leading-5"
          value={gitignore}
          onChange={(event) => setGitignore(event.target.value)}
          spellCheck={false}
          placeholder="node_modules/&#10;dist/&#10;*.log"
        />
        <p className="mt-1.5 text-micro text-[var(--color-text-subtle)]">
          {t("gitignore.tip")}
        </p>
      </Dialog>

      <Dialog
        open={stashPullPrompt !== null}
        title="Stash local changes and pull?"
        description={
          stashPullPrompt
            ? "Local changes would be overwritten by pull. VORIX can stash them, pull, then re-apply the stash — same idea as GitHub Desktop."
            : undefined
        }
        onClose={() => {
          if (!busy) setStashPullPrompt(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setStashPullPrompt(null)}
            >
              Not now
            </Button>
            <Button loading={busy} onClick={() => void confirmStashAndPull()}>
              Stash & pull
            </Button>
          </>
        }
      />
    </div>
  );
}

function RepositoryEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="flex min-h-full items-center justify-center px-6 py-12"
      data-testid="repository-workspace"
    >
      <EmptyState title={title} description={description} action={action} />
    </div>
  );
}