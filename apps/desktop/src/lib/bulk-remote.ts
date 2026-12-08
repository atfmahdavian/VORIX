import { InvokeError } from "@/lib/invoke";
import { explainGitFailure } from "@/lib/git-error";
import { nativeApi } from "@/services/native";

export type BulkRemoteAction = "fetch" | "pull" | "push";

export interface BulkRemoteResult {
  repositoryId: string;
  name: string;
  ok: boolean;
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

async function runOne(
  action: BulkRemoteAction,
  repositoryId: string,
): Promise<{ ok: boolean; detail?: string }> {
  try {
    if (action === "fetch") {
      await nativeApi.fetchRepository(repositoryId, null);
      return { ok: true };
    }
    if (action === "pull") {
      await nativeApi.pullRepository(repositoryId, null, null);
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
    return { ok: false, detail: failureDetails(err, `${action} failed.`) };
  }
}

/** Run fetch/pull/push sequentially across repositories. Never force-pushes. */
export async function runBulkRemoteAction(
  action: BulkRemoteAction,
  repositories: { id: string; name: string }[],
  onProgress?: (done: number, total: number, currentName: string) => void,
): Promise<BulkRemoteResult[]> {
  const results: BulkRemoteResult[] = [];
  const total = repositories.length;
  for (let index = 0; index < repositories.length; index += 1) {
    const repo = repositories[index]!;
    onProgress?.(index, total, repo.name);
    const outcome = await runOne(action, repo.id);
    results.push({
      repositoryId: repo.id,
      name: repo.name,
      ok: outcome.ok,
      detail: outcome.detail,
    });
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
  const verb =
    action === "fetch" ? "Fetched" : action === "pull" ? "Pulled" : "Pushed";
  if (failed.length === 0) {
    return {
      tone: "success",
      title: `${verb} ${ok} repositor${ok === 1 ? "y" : "ies"}`,
      detail: results.map((r) => r.name).join(", "),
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
