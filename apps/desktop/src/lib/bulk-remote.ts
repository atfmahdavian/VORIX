import { InvokeError } from "@/lib/invoke";
import { explainGitFailure, isLocalChangesBlockingPull } from "@/lib/git-error";
import { nativeApi } from "@/services/native";
import { useOperationStore } from "@/stores/operation-store";

export type BulkRemoteAction = "fetch" | "pull" | "push";

export interface BulkRemoteResult {
  repositoryId: string;
  name: string;
  ok: boolean;
  /** Pull blocked by local changes — offer stash & pull. */
  needsStash?: boolean;
  detail?: string;
}

function failureDetails(err: unknown, fallback: string): string {
  const raw =
    err instanceof InvokeError
      ? (err.appError.details ?? err.message)
      : err instanceof Error
        ? err.message
        : fallback;
  return explainGitFailure(raw);
}

function remoteAndBranch(upstream: string | null | undefined, head: string | null | undefined) {
  const branch = head?.trim() || null;
  if (!branch) return null;
  const upstreamValue = upstream?.trim() || "";
  if (upstreamValue.includes("/")) {
    const remote = upstreamValue.slice(0, upstreamValue.indexOf("/"));
    return { remote, branch };
  }
  return { remote: "origin", branch };
}

/** Stash → pull --ff-only → stash pop (pop conflicts left for the user). */
export async function pullWithStash(
  repositoryId: string,
  remote?: string | null,
  branch?: string | null,
): Promise<{ popConflict?: string }> {
  await nativeApi.stashPushRepository(repositoryId, "VORIX: stash before pull");
  try {
    await nativeApi.pullRepository(repositoryId, remote ?? null, branch ?? null);
  } catch (err) {
    // Leave the stash for the user if pull still fails.
    throw err;
  }
  try {
    await nativeApi.stashPopRepository(repositoryId);
    return {};
  } catch (err) {
    const detail = failureDetails(err, "Stash pop left conflicts.");
    return { popConflict: detail };
  }
}

export type BulkPullStrategy = "ff-only" | "merge" | "rebase";

async function runOne(
  action: BulkRemoteAction,
  repositoryId: string,
  options?: { stashAndPull?: boolean; pullStrategy?: BulkPullStrategy | null },
): Promise<{ ok: boolean; needsStash?: boolean; detail?: string }> {
  try {
    if (action === "fetch") {
      await nativeApi.fetchRepository(repositoryId, null);
      return { ok: true };
    }
    if (action === "pull") {
      if (options?.stashAndPull) {
        const outcome = await pullWithStash(repositoryId, null, null);
        if (outcome.popConflict) {
          return {
            ok: true,
            detail: `Pulled; stash re-applied with conflicts.\n${outcome.popConflict}`,
          };
        }
        return { ok: true };
      }
      await nativeApi.pullRepository(
        repositoryId,
        null,
        null,
        options?.pullStrategy ?? null,
      );
      return { ok: true };
    }

    const status = await nativeApi.getRepositoryStatus(repositoryId);
    if (status.branch.detached) {
      return { ok: false, detail: "Detached HEAD — check out a branch first." };
    }
    const target = remoteAndBranch(status.branch.upstream, status.branch.head);
    if (!target) {
      return { ok: false, detail: "No branch checked out." };
    }
    const setUpstream = !status.branch.upstream;
    await nativeApi.pushRepository(
      repositoryId,
      target.remote,
      target.branch,
      setUpstream,
    );
    return { ok: true };
  } catch (err) {
    const detail = failureDetails(err, `${action} failed.`);
    if (action === "pull" && !options?.stashAndPull && isLocalChangesBlockingPull(detail)) {
      return { ok: false, needsStash: true, detail };
    }
    return { ok: false, detail };
  }
}

/** Run fetch/pull/push sequentially across repositories. Never force-pushes. */
export async function runBulkRemoteAction(
  action: BulkRemoteAction,
  repositories: { id: string; name: string }[],
  onProgress?: (done: number, total: number, currentName: string) => void,
  options?: { stashAndPull?: boolean; pullStrategy?: BulkPullStrategy | null },
): Promise<BulkRemoteResult[]> {
  const results: BulkRemoteResult[] = [];
  const total = repositories.length;
  // One lock for the whole run, so the UI never flickers between repositories.
  const { begin, note, end } = useOperationStore.getState();
  begin("sync", total > 1 ? `0/${total}` : null);
  try {
    for (let index = 0; index < repositories.length; index += 1) {
      const repo = repositories[index]!;
      note(`${index + 1}/${total} · ${repo.name}`);
      onProgress?.(index, total, repo.name);
      const outcome = await runOne(action, repo.id, options);
      results.push({
        repositoryId: repo.id,
        name: repo.name,
        ok: outcome.ok,
        needsStash: outcome.needsStash,
        detail: outcome.detail,
      });
    }
  } finally {
    end();
  }
  onProgress?.(total, total, "");
  return results;
}

export function summarizeBulkResults(
  action: BulkRemoteAction,
  results: BulkRemoteResult[],
): { title: string; detail: string; tone: "success" | "error" | "info" } {
  const ok = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const needsStash = results.filter((r) => r.needsStash).length;
  const verb =
    action === "fetch" ? "Fetched" : action === "pull" ? "Pulled" : "Pushed";
  if (failed.length === 0) {
    return {
      tone: "success",
      title: `${verb} ${ok} repositor${ok === 1 ? "y" : "ies"}`,
      detail: results.map((r) => r.name).join(", "),
    };
  }
  if (needsStash > 0 && needsStash === failed.length) {
    return {
      tone: "info",
      title: `${needsStash} repo${needsStash === 1 ? "" : "s"} need stash before pull`,
      detail: failed.map((r) => `${r.name}: local changes would be overwritten`).join("\n"),
    };
  }
  if (ok === 0) {
    return {
      tone: "error",
      title: `${verb} failed for all ${results.length}`,
      detail: failed.map((r) => `${r.name}: ${r.detail ?? "failed"}`).join("\n"),
    };
  }
  return {
    tone: "info",
    title: `${verb} ${ok}/${results.length} — ${failed.length} failed`,
    detail: failed.map((r) => `${r.name}: ${r.detail ?? "failed"}`).join("\n"),
  };
}
