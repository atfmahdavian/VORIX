import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  assertGitRepo,
  detectGit,
  GitError,
  contributorStats,
  listCommits,
  listUnpushedCommits,
  parseStatusPorcelainV2,
  readRemoteUrl,
  repoDisplayName,
  runGit,
  type ContributorActivity,
} from "./git.js";
import { selectDirectory } from "./select-directory.js";
import { loadStore, newId, nowIso, saveStore, type WebStore } from "./store.js";

type RpcError = { code: string; message: string; details?: string };

function ok<T>(result: T) {
  return { ok: true as const, result };
}

function fail(error: RpcError) {
  return { ok: false as const, error };
}

function fromUnknown(err: unknown): RpcError {
  if (err instanceof GitError) {
    return { code: "GIT", message: err.message, details: err.details };
  }
  if (err instanceof Error) {
    return { code: "INTERNAL", message: err.message };
  }
  return { code: "INTERNAL", message: "Unexpected error" };
}

function publicRepo(repo: WebStore["repositories"][number]) {
  const { workspaceId: _workspaceId, ...rest } = repo;
  void _workspaceId;
  return rest;
}

async function findRepo(store: WebStore, repositoryId: string) {
  const repo = store.repositories.find((entry) => entry.id === repositoryId);
  if (!repo) throw new GitError("Repository not found", repositoryId);
  return repo;
}

async function discoverFrom(
  rootPath: string,
  maxDepth: number,
): Promise<string[]> {
  const found: string[] = [];

  async function walk(dir: string, depth: number) {
    if (depth > maxDepth) return;
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      if (entries.some((e) => e.name === ".git")) {
        found.push(dir);
        return;
      }
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        if (entry.name === "node_modules" || entry.name === ".git" || entry.name.startsWith(".")) {
          continue;
        }
        await walk(join(dir, entry.name), depth + 1);
      }
    } catch {
      // ignore unreadable dirs
    }
  }

  await walk(rootPath, 0);
  return found;
}

export async function handleRpc(command: string, args: Record<string, unknown> = {}) {
  try {
    switch (command) {
      case "get_github_account":
        // The browser edition has no GitHub CLI session.
        return ok(null);
      case "get_settings": {
        const store = await loadStore();
        return ok(store.settings);
      }
      case "update_settings": {
        const store = await loadStore();
        const patch = (args.patch ?? {}) as Partial<WebStore["settings"]>;
        store.settings = { ...store.settings, ...patch };
        await saveStore(store);
        return ok(store.settings);
      }
      case "complete_onboarding": {
        const store = await loadStore();
        store.settings.onboardingCompleted = true;
        await saveStore(store);
        return ok(store.settings);
      }
      case "detect_git":
        return ok(await detectGit());
      case "get_diagnostics": {
        const git = await detectGit();
        return ok({
          appVersion: "0.1.0-web",
          platform: process.platform,
          arch: process.arch,
          git,
          databasePath: "~/.gitmanager-web/store.json",
        });
      }
      case "list_workspaces": {
        const store = await loadStore();
        return ok(store.workspaces);
      }
      case "create_workspace": {
        const store = await loadStore();
        const input = args.input as { name: string; rootPath: string };
        const now = nowIso();
        const workspace = {
          id: newId(),
          name: input.name,
          rootPath: input.rootPath,
          createdAt: now,
          updatedAt: now,
        };
        store.workspaces.push(workspace);
        store.settings.defaultWorkspaceId = workspace.id;
        await saveStore(store);
        return ok(workspace);
      }
      case "select_directory":
        return ok(await selectDirectory((args.title as string | null | undefined) ?? null));
      case "list_repositories": {
        const store = await loadStore();
        const workspaceId = (args.workspaceId as string | null | undefined) ?? null;
        const repos = workspaceId
          ? store.repositories.filter((repo) => repo.workspaceId === workspaceId)
          : store.repositories;
        return ok(repos.map(publicRepo));
      }
      case "list_repository_groups": {
        const store = await loadStore();
        return ok(store.groups.filter((g) => g.workspaceId === args.workspaceId));
      }
      case "create_repository_group": {
        const store = await loadStore();
        const now = nowIso();
        const group = {
          id: newId(),
          workspaceId: String(args.workspaceId),
          name: String(args.name),
          parentGroupId: (args.parentGroupId as string | null | undefined) ?? null,
          sortOrder: store.groups.filter((g) => g.workspaceId === args.workspaceId).length,
          createdAt: now,
          updatedAt: now,
        };
        store.groups.push(group);
        await saveStore(store);
        return ok(group);
      }
      case "rename_repository_group": {
        const store = await loadStore();
        const group = store.groups.find((g) => g.id === args.groupId);
        if (!group) return fail({ code: "NOT_FOUND", message: "Folder not found" });
        group.name = String(args.name);
        group.updatedAt = nowIso();
        await saveStore(store);
        return ok(group);
      }
      case "move_repository_group": {
        const store = await loadStore();
        const group = store.groups.find((g) => g.id === args.groupId);
        if (!group) return fail({ code: "NOT_FOUND", message: "Folder not found" });
        group.parentGroupId = (args.parentGroupId as string | null | undefined) ?? null;
        group.updatedAt = nowIso();
        await saveStore(store);
        return ok(group);
      }
      case "delete_repository_group": {
        const store = await loadStore();
        const groupId = String(args.groupId);
        store.groups = store.groups.filter((g) => g.id !== groupId && g.parentGroupId !== groupId);
        for (const repo of store.repositories) {
          if (repo.groupId === groupId) repo.groupId = null;
        }
        await saveStore(store);
        return ok(null);
      }
      case "assign_repository_group": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        repo.groupId = (args.groupId as string | null | undefined) ?? null;
        repo.updatedAt = nowIso();
        await saveStore(store);
        return ok(undefined);
      }
      case "register_repository": {
        const store = await loadStore();
        const input = args.input as {
          path: string;
          workspaceId: string;
          groupId?: string | null;
          name?: string;
        };
        await assertGitRepo(input.path);
        const existing = store.repositories.find(
          (repo) =>
            repo.workspaceId === input.workspaceId &&
            repo.path.replace(/\/$/, "") === input.path.replace(/\/$/, ""),
        );
        if (existing) return ok(publicRepo(existing));
        const now = nowIso();
        const repo = {
          id: newId(),
          workspaceId: input.workspaceId,
          name: repoDisplayName(input.path, input.name),
          path: input.path,
          remoteUrl: await readRemoteUrl(input.path),
          groupId: input.groupId ?? null,
          isBare: false,
          lastScannedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        store.repositories.push(repo);
        await saveStore(store);
        return ok(publicRepo(repo));
      }
      case "list_recent_repositories": {
        const store = await loadStore();
        const limit = Number(args.limit ?? 10);
        const items = [...store.recent]
          .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
          .slice(0, limit)
          .map((entry) => {
            const repository = store.repositories.find((r) => r.id === entry.repositoryId);
            return {
              repositoryId: entry.repositoryId,
              openedAt: entry.openedAt,
              repository: repository ? publicRepo(repository) : undefined,
            };
          });
        return ok(items);
      }
      case "list_favorite_repositories": {
        const store = await loadStore();
        return ok(
          store.favorites.map((entry) => {
            const repository = store.repositories.find((r) => r.id === entry.repositoryId);
            return {
              repositoryId: entry.repositoryId,
              createdAt: entry.createdAt,
              repository: repository ? publicRepo(repository) : undefined,
            };
          }),
        );
      }
      case "toggle_favorite_repository": {
        const store = await loadStore();
        const id = String(args.repositoryId);
        const idx = store.favorites.findIndex((f) => f.repositoryId === id);
        if (idx >= 0) {
          store.favorites.splice(idx, 1);
          await saveStore(store);
          return ok(false);
        }
        store.favorites.push({ repositoryId: id, createdAt: nowIso() });
        await saveStore(store);
        return ok(true);
      }
      case "mark_repository_opened": {
        const store = await loadStore();
        const id = String(args.repositoryId);
        store.recent = [
          { repositoryId: id, openedAt: nowIso() },
          ...store.recent.filter((r) => r.repositoryId !== id),
        ].slice(0, 20);
        await saveStore(store);
        return ok(null);
      }
      case "unregister_repository": {
        const store = await loadStore();
        const id = String(args.repositoryId);
        store.repositories = store.repositories.filter((r) => r.id !== id);
        store.recent = store.recent.filter((r) => r.repositoryId !== id);
        store.favorites = store.favorites.filter((f) => f.repositoryId !== id);
        await saveStore(store);
        return ok(null);
      }
      case "refresh_repository_metadata": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        repo.remoteUrl = await readRemoteUrl(repo.path);
        repo.lastScannedAt = nowIso();
        repo.updatedAt = nowIso();
        await saveStore(store);
        return ok(publicRepo(repo));
      }
      case "discover_repositories": {
        const store = await loadStore();
        const workspaceId = String(args.workspaceId);
        const rootPath = String(args.rootPath);
        const maxDepth = Number(args.maxDepth ?? 3);
        const autoRegister = Boolean(args.autoRegister ?? true);
        const createGroupName =
          typeof args.createGroupName === "string" ? args.createGroupName.trim() : "";
        let targetGroupId =
          typeof args.groupId === "string" && args.groupId.trim()
            ? args.groupId.trim()
            : null;

        if (createGroupName) {
          const existingGroup = store.groups.find(
            (g) =>
              g.workspaceId === workspaceId &&
              g.parentGroupId == null &&
              g.name.toLowerCase() === createGroupName.toLowerCase(),
          );
          if (existingGroup) {
            targetGroupId = existingGroup.id;
          } else {
            const now = nowIso();
            const group = {
              id: newId(),
              workspaceId,
              name: createGroupName,
              parentGroupId: null as string | null,
              sortOrder: store.groups.filter((g) => g.workspaceId === workspaceId).length,
              createdAt: now,
              updatedAt: now,
            };
            store.groups.push(group);
            targetGroupId = group.id;
          }
        } else if (targetGroupId) {
          const exists = store.groups.some(
            (g) => g.id === targetGroupId && g.workspaceId === workspaceId,
          );
          if (!exists) {
            return fail({ code: "NOT_FOUND", message: "Destination folder was not found." });
          }
        }

        const paths = await discoverFrom(rootPath, maxDepth);
        const discovered: Array<{ path: string; isBare: boolean }> = [];
        const registeredIds: string[] = [];
        for (const path of paths) {
          discovered.push({ path, isBare: false });
          if (!autoRegister) continue;
          const existing = store.repositories.find(
            (r) =>
              r.workspaceId === workspaceId &&
              r.path.replace(/\/$/, "") === path.replace(/\/$/, ""),
          );
          if (existing) {
            if (targetGroupId) existing.groupId = targetGroupId;
            registeredIds.push(existing.id);
            continue;
          }
          const now = nowIso();
          const repo = {
            id: newId(),
            workspaceId,
            name: repoDisplayName(path),
            path,
            remoteUrl: await readRemoteUrl(path),
            groupId: targetGroupId,
            isBare: false,
            lastScannedAt: now,
            createdAt: now,
            updatedAt: now,
          };
          store.repositories.push(repo);
          registeredIds.push(repo.id);
        }
        if (autoRegister) await saveStore(store);
        return ok({ discovered, registeredIds });
      }
      case "cancel_discovery":
        return ok(null);
      case "get_repository_status": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const { stdout } = await runGit(repo.path, ["status", "--porcelain=v2", "-b"]);
        return ok(parseStatusPorcelainV2(stdout));
      }
      case "stage_repository_paths": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const paths = args.paths as string[];
        await runGit(repo.path, ["add", "--", ...paths]);
        return ok(null);
      }
      case "stage_all_repository_paths": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["add", "-A"]);
        return ok(null);
      }
      case "unstage_repository_paths": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const paths = args.paths as string[];
        await runGit(repo.path, ["restore", "--staged", "--", ...paths]);
        return ok(null);
      }
      case "unstage_all_repository_paths": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["restore", "--staged", "."]);
        return ok(null);
      }
      case "discard_repository_paths": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const paths = args.paths as string[];
        await runGit(repo.path, ["restore", "--worktree", "--", ...paths]);
        return ok(null);
      }
      case "discard_all_unstaged_changes": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["restore", "--worktree", "."]);
        await runGit(repo.path, ["clean", "-fd"]);
        return ok(null);
      }
      case "commit_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const message = String(args.message ?? "");
        const amend = Boolean(args.amend);
        const gitArgs = ["commit", "-m", message];
        if (amend) gitArgs.push("--amend");
        const { stdout } = await runGit(repo.path, gitArgs);
        const match = stdout.match(/\b([0-9a-f]{7,40})\b/i);
        return ok(match?.[1] ?? "HEAD");
      }
      case "undo_last_commit_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        try {
          await runGit(repo.path, ["rev-parse", "--verify", "HEAD"]);
        } catch {
          throw Object.assign(new Error("There is no commit to undo."), {
            code: "VALIDATION",
          });
        }
        try {
          await runGit(repo.path, ["symbolic-ref", "-q", "HEAD"]);
        } catch {
          throw Object.assign(new Error("Cannot undo while HEAD is detached."), {
            code: "VALIDATION",
          });
        }
        let hasUpstream = true;
        try {
          await runGit(repo.path, [
            "rev-parse",
            "--verify",
            "--quiet",
            "@{upstream}",
          ]);
        } catch {
          hasUpstream = false;
        }
        if (hasUpstream) {
          try {
            await runGit(repo.path, [
              "merge-base",
              "--is-ancestor",
              "HEAD",
              "@{upstream}",
            ]);
            throw Object.assign(
              new Error(
                "Cannot undo a commit that has already been pushed. VORIX will not rewrite published history.",
              ),
              { code: "VALIDATION" },
            );
          } catch (err) {
            if (
              err &&
              typeof err === "object" &&
              "code" in err &&
              (err as { code?: string }).code === "VALIDATION"
            ) {
              throw err;
            }
            // non-zero merge-base --is-ancestor ⇒ tip not on upstream
          }
        }
        const { stdout: shaOut } = await runGit(repo.path, ["rev-parse", "HEAD"]);
        const { stdout: msgOut } = await runGit(repo.path, [
          "log",
          "-1",
          "--pretty=format:%B",
        ]);
        let hasParent = true;
        try {
          await runGit(repo.path, ["rev-parse", "--verify", "HEAD^"]);
        } catch {
          hasParent = false;
        }
        if (hasParent) {
          await runGit(repo.path, ["reset", "--soft", "HEAD~1"]);
        } else {
          await runGit(repo.path, ["update-ref", "-d", "HEAD"]);
        }
        return ok({
          commitSha: shaOut.trim(),
          message: msgOut.replace(/\n$/, ""),
        });
      }
      case "undo_unpushed_commits_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const count = Math.max(1, Number(args.count) || 1);
        if (count === 1) {
          // Reuse single-undo path via recursive dispatch would be messy — inline soft reset.
          try {
            await runGit(repo.path, ["symbolic-ref", "-q", "HEAD"]);
          } catch {
            throw Object.assign(new Error("Cannot undo while HEAD is detached."), {
              code: "VALIDATION",
            });
          }
          let hasUpstream = true;
          try {
            await runGit(repo.path, [
              "rev-parse",
              "--verify",
              "--quiet",
              "@{upstream}",
            ]);
          } catch {
            hasUpstream = false;
          }
          if (hasUpstream) {
            try {
              await runGit(repo.path, [
                "merge-base",
                "--is-ancestor",
                "HEAD",
                "@{upstream}",
              ]);
              throw Object.assign(
                new Error(
                  "Cannot undo a commit that has already been pushed. VORIX will not rewrite published history.",
                ),
                { code: "VALIDATION" },
              );
            } catch (err) {
              if (
                err &&
                typeof err === "object" &&
                "code" in err &&
                (err as { code?: string }).code === "VALIDATION"
              ) {
                throw err;
              }
            }
          }
          const { stdout: shaOut } = await runGit(repo.path, ["rev-parse", "HEAD"]);
          const { stdout: msgOut } = await runGit(repo.path, [
            "log",
            "-1",
            "--pretty=format:%B",
          ]);
          try {
            await runGit(repo.path, ["rev-parse", "--verify", "HEAD^"]);
            await runGit(repo.path, ["reset", "--soft", "HEAD~1"]);
          } catch {
            await runGit(repo.path, ["update-ref", "-d", "HEAD"]);
          }
          return ok({
            commitSha: shaOut.trim(),
            message: msgOut.replace(/\n$/, ""),
          });
        }
        try {
          await runGit(repo.path, [
            "rev-parse",
            "--verify",
            "--quiet",
            "@{upstream}",
          ]);
        } catch {
          throw Object.assign(
            new Error("Set an upstream branch before undoing multiple local commits."),
            { code: "VALIDATION" },
          );
        }
        try {
          await runGit(repo.path, [
            "merge-base",
            "--is-ancestor",
            "HEAD",
            "@{upstream}",
          ]);
          throw Object.assign(
            new Error(
              "Cannot undo a commit that has already been pushed. VORIX will not rewrite published history.",
            ),
            { code: "VALIDATION" },
          );
        } catch (err) {
          if (
            err &&
            typeof err === "object" &&
            "code" in err &&
            (err as { code?: string }).code === "VALIDATION"
          ) {
            throw err;
          }
        }
        const { stdout: aheadOut } = await runGit(repo.path, [
          "rev-list",
          "--count",
          "@{upstream}..HEAD",
        ]);
        const ahead = Number(aheadOut.trim()) || 0;
        if (ahead === 0) {
          throw Object.assign(new Error("There are no unpushed commits to undo."), {
            code: "VALIDATION",
          });
        }
        if (count > ahead) {
          throw Object.assign(
            new Error(
              `Only ${ahead} unpushed commit${ahead === 1 ? "" : "s"} — cannot undo ${count}.`,
            ),
            { code: "VALIDATION" },
          );
        }
        const { stdout: shaOut } = await runGit(repo.path, ["rev-parse", "HEAD"]);
        const { stdout: msgOut } = await runGit(repo.path, [
          "log",
          "-1",
          "--pretty=format:%B",
        ]);
        const target = count === ahead ? "@{upstream}" : `HEAD~${count}`;
        await runGit(repo.path, ["reset", "--soft", target]);
        return ok({
          commitSha: shaOut.trim(),
          message: msgOut.replace(/\n$/, ""),
        });
      }
      case "list_repository_branches": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const { stdout } = await runGit(repo.path, [
          "for-each-ref",
          "--format=%(refname:short)%00%(HEAD)%00%(upstream:short)%00%(refname)",
          "refs/heads",
          "refs/remotes",
        ]);
        const branches = stdout
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            const [name, head, upstream, refname] = line.split("\0");
            return {
              name: name!,
              isCurrent: head === "*",
              isRemote: Boolean(refname?.startsWith("refs/remotes/")),
              upstream: upstream || null,
            };
          });
        return ok(branches);
      }
      case "create_repository_branch": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const name = String(args.name);
        if (args.checkout) await runGit(repo.path, ["checkout", "-b", name]);
        else await runGit(repo.path, ["branch", name]);
        return ok(null);
      }
      case "checkout_repository_branch": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["checkout", String(args.name)]);
        return ok(null);
      }
      case "rename_repository_branch": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["branch", "-m", String(args.oldName), String(args.newName)]);
        return ok(null);
      }
      case "delete_repository_branch": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, [
          "branch",
          args.force ? "-D" : "-d",
          String(args.name),
        ]);
        return ok(null);
      }
      case "list_repository_remotes": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const { stdout } = await runGit(repo.path, ["remote", "-v"]);
        const map = new Map<string, { name: string; fetchUrl: string; pushUrl?: string | null }>();
        for (const line of stdout.split("\n").filter(Boolean)) {
          const match = line.match(/^(\S+)\s+(\S+)\s+\((fetch|push)\)$/);
          if (!match) continue;
          const [, name, url, kind] = match;
          const current = map.get(name!) ?? { name: name!, fetchUrl: url!, pushUrl: null };
          if (kind === "fetch") current.fetchUrl = url!;
          else current.pushUrl = url!;
          map.set(name!, current);
        }
        return ok([...map.values()]);
      }
      case "add_repository_remote": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["remote", "add", String(args.name), String(args.url)]);
        return ok(null);
      }
      case "set_repository_remote_url": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["remote", "set-url", String(args.name), String(args.url)]);
        return ok(null);
      }
      case "remove_repository_remote": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        await runGit(repo.path, ["remote", "remove", String(args.name)]);
        return ok(null);
      }
      case "fetch_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const remote = (args.remote as string | null | undefined) ?? undefined;
        await runGit(repo.path, remote ? ["fetch", remote] : ["fetch", "--all"]);
        return ok(null);
      }
      case "pull_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const gitArgs = ["pull", "--ff-only"];
        if (args.remote) gitArgs.push(String(args.remote));
        if (args.branch) gitArgs.push(String(args.branch));
        await runGit(repo.path, gitArgs);
        return ok(null);
      }
      case "list_repository_stashes": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const { stdout } = await runGit(repo.path, [
          "stash",
          "list",
          "--format=%gd%x1f%gs%x1f%cI",
        ]);
        const stashes = stdout
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line, fallbackIndex) => {
            const [selector = "", message = "WIP", createdAt = ""] = line.split("\u001f");
            const match = /^stash@\{(\d+)\}$/.exec(selector.trim());
            return {
              index: match ? Number(match[1]) : fallbackIndex,
              reflogSelector: selector.trim() || `stash@{${fallbackIndex}}`,
              message: message.trim() || "WIP",
              createdAt: createdAt.trim(),
            };
          });
        return ok(stashes);
      }
      case "stash_push_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const message =
          typeof args.message === "string" && args.message.trim()
            ? args.message.trim()
            : "VORIX: stash";
        const includeUntracked = args.includeUntracked !== false;
        const gitArgs = ["stash", "push"];
        if (includeUntracked) gitArgs.push("--include-untracked");
        gitArgs.push("-m", message);
        await runGit(repo.path, gitArgs);
        return ok(null);
      }
      case "stash_pop_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const gitArgs = ["stash", "pop"];
        if (typeof args.stashRef === "string" && args.stashRef.trim()) {
          gitArgs.push(args.stashRef.trim());
        }
        await runGit(repo.path, gitArgs);
        return ok(null);
      }
      case "stash_apply_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const gitArgs = ["stash", "apply"];
        if (typeof args.stashRef === "string" && args.stashRef.trim()) {
          gitArgs.push(args.stashRef.trim());
        }
        await runGit(repo.path, gitArgs);
        return ok(null);
      }
      case "stash_drop_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const stashRef = String(args.stashRef ?? "").trim();
        if (!stashRef) throw Object.assign(new Error("stashRef required"), { code: "VALIDATION" });
        await runGit(repo.path, ["stash", "drop", stashRef]);
        return ok(null);
      }
      case "push_repository": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const gitArgs = ["push"];
        if (args.setUpstream) gitArgs.push("-u");
        gitArgs.push(String(args.remote), String(args.branch));
        await runGit(repo.path, gitArgs);
        return ok(null);
      }
      case "list_repository_commits": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        return ok(
          await listCommits(repo.path, {
            limit: args.limit as number | undefined,
            cursor: (args.cursor as string | null | undefined) ?? null,
            search: (args.search as string | null | undefined) ?? null,
          }),
        );
      }
      case "list_unpushed_repository_commits": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        return ok(
          await listUnpushedCommits(
            repo.path,
            Number(args.limit ?? 100) || 100,
          ),
        );
      }
      case "list_commit_files": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const hash = String(args.commitHash);
        const { stdout } = await runGit(repo.path, [
          "diff-tree",
          "--no-commit-id",
          "--name-status",
          "-r",
          "--root",
          hash,
        ]);
        const files = stdout
          .split("\n")
          .filter(Boolean)
          .map((line) => {
            const [status, ...pathParts] = line.split("\t");
            return { status: status ?? "M", path: pathParts.join("\t") };
          });
        return ok(files);
      }
      case "list_workspace_contributor_activity": {
        const store = await loadStore();
        const workspaceId = String(args.workspaceId);
        const maxCommits = Math.min(
          Math.max(Number(args.maxCommitsPerRepo ?? 2000) || 2000, 50),
          8000,
        );
        const repos = store.repositories.filter((r) => r.workspaceId === workspaceId);
        type Acc = {
          name: string;
          email: string;
          commits: number;
          additions: number;
          deletions: number;
        };
        const merged = new Map<string, Acc>();
        let scanned = 0;
        for (const repo of repos) {
          let stats: ContributorActivity[];
          try {
            stats = await contributorStats(repo.path, maxCommits);
          } catch {
            continue;
          }
          scanned += 1;
          for (const row of stats) {
            const key = (row.email.trim() || row.name).toLowerCase();
            let entry = merged.get(key);
            if (!entry) {
              entry = {
                name: row.name,
                email: row.email,
                commits: 0,
                additions: 0,
                deletions: 0,
              };
              merged.set(key, entry);
            } else {
              if (!entry.name) entry.name = row.name;
              if (!entry.email && row.email) entry.email = row.email;
            }
            entry.commits += row.commits;
            entry.additions += row.additions;
            entry.deletions += row.deletions;
          }
        }
        const contributors = [...merged.values()]
          .map((a) => ({
            name: a.name || a.email || "Unknown",
            email: a.email,
            commits: a.commits,
            additions: a.additions,
            deletions: a.deletions,
            changes: a.additions + a.deletions,
          }))
          .sort(
            (a, b) =>
              b.commits - a.commits ||
              b.changes - a.changes ||
              a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
          )
          .slice(0, 24);
        return ok({
          contributors,
          repositoryCount: repos.length,
          scannedRepositoryCount: scanned,
          maxCommitsPerRepo: maxCommits,
        });
      }
      case "diff_repository_path": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const kind = String(args.kind ?? "unstaged");
        const path = String(args.path);
        const gitArgs =
          kind === "staged"
            ? ["diff", "--cached", "--", path]
            : kind === "commit"
              ? ["show", "--format=", String(args.commitHash), "--", path]
              : ["diff", "--", path];
        let stdout = (await runGit(repo.path, gitArgs, { allowExitCodes: [1] })).stdout;
        if (
          !stdout.trim() &&
          (kind === "unstaged" || kind === "untracked") &&
          path
        ) {
          const tracked = await runGit(repo.path, ["ls-files", "--error-unmatch", "--", path], {
            allowExitCodes: [1],
          });
          if (tracked.exitCode !== 0) {
            const nullDevice = process.platform === "win32" ? "NUL" : "/dev/null";
            stdout = (
              await runGit(
                repo.path,
                ["diff", "--no-color", "--no-index", "--", nullDevice, path],
                { allowExitCodes: [1] },
              )
            ).stdout;
          }
        }
        let additions = 0;
        let deletions = 0;
        const lines = stdout.split("\n").map((text) => {
          if (text.startsWith("+") && !text.startsWith("+++")) {
            additions += 1;
            return { kind: "add", text: text.slice(1), oldLineNumber: null, newLineNumber: null };
          }
          if (text.startsWith("-") && !text.startsWith("---")) {
            deletions += 1;
            return {
              kind: "delete",
              text: text.slice(1),
              oldLineNumber: null,
              newLineNumber: null,
            };
          }
          return {
            kind: "context",
            text: text.startsWith(" ") ? text.slice(1) : text,
            oldLineNumber: null,
            newLineNumber: null,
          };
        });
        return ok({
          path,
          oldPath: null,
          isBinary: false,
          isTruncated: false,
          additions,
          deletions,
          lines,
          raw: stdout,
        });
      }
      case "init_repository": {
        const store = await loadStore();
        const path = String(args.path);
        const workspaceId = String(args.workspaceId);
        if (args.bare) await runGit(path, ["init", "--bare"]);
        else await runGit(path, ["init"]);
        if (args.register === false) {
          return ok({ path });
        }
        const now = nowIso();
        const repo = {
          id: newId(),
          workspaceId,
          name: repoDisplayName(path),
          path,
          remoteUrl: null,
          groupId: null,
          isBare: Boolean(args.bare),
          lastScannedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        store.repositories.push(repo);
        await saveStore(store);
        return ok({ path });
      }
      case "clone_repository": {
        const store = await loadStore();
        const input = args.input as {
          workspaceId: string;
          sourceUrl?: string;
          url?: string;
          targetPath?: string;
          parentPath?: string;
          directoryName?: string | null;
          groupId?: string | null;
          register?: boolean;
          bare?: boolean;
        };
        const sourceUrl = (input.sourceUrl ?? input.url ?? "").trim();
        if (!sourceUrl) {
          return fail({ code: "VALIDATION", message: "Clone source URL cannot be empty." });
        }

        let target = (input.targetPath ?? "").trim();
        if (!target) {
          const parent = (input.parentPath ?? "").trim();
          if (!parent) {
            return fail({
              code: "VALIDATION",
              message: "Choose a destination folder for the clone.",
            });
          }
          const name =
            input.directoryName?.trim() ||
            sourceUrl
              .replace(/\.git$/i, "")
              .split(/[/:]/)
              .filter(Boolean)
              .at(-1) ||
            "repo";
          target = join(parent, name);
        }

        const parent = target.includes("/") || target.includes("\\")
          ? target.replace(/[\\/][^\\/]+$/, "") || "."
          : ".";
        const dirName = target.split(/[/\\]/).filter(Boolean).at(-1) || "repo";
        const cloneArgs = input.bare ? ["clone", "--bare", sourceUrl, dirName] : ["clone", sourceUrl, dirName];
        await runGit(parent, cloneArgs);

        if (input.register === false) {
          return ok({ path: target });
        }

        const now = nowIso();
        const repo = {
          id: newId(),
          workspaceId: input.workspaceId,
          name: repoDisplayName(target),
          path: target,
          remoteUrl: sourceUrl,
          groupId: input.groupId ?? null,
          isBare: Boolean(input.bare),
          lastScannedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        store.repositories.push(repo);
        await saveStore(store);
        return ok({ path: target });
      }
      case "get_repository_identity": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const read = async (scope: "local" | "global", key: string) => {
          try {
            const { stdout } = await runGit(repo.path, ["config", `--${scope}`, "--get", key]);
            return stdout.trim() || null;
          } catch {
            return null;
          }
        };
        const localName = await read("local", "user.name");
        const localEmail = await read("local", "user.email");
        if (localName || localEmail) {
          return ok({ name: localName, email: localEmail, scope: "local" });
        }
        const globalName = await read("global", "user.name");
        const globalEmail = await read("global", "user.email");
        if (globalName || globalEmail) {
          return ok({ name: globalName, email: globalEmail, scope: "global" });
        }
        return ok({ name: null, email: null, scope: "unset" });
      }
      case "set_repository_identity": {
        const store = await loadStore();
        const repo = await findRepo(store, String(args.repositoryId));
        const input = args.input as {
          name?: string | null;
          email?: string | null;
          global: boolean;
        };
        const scopeFlag = input.global ? "--global" : "--local";
        if (input.name?.trim()) {
          await runGit(repo.path, ["config", scopeFlag, "user.name", input.name.trim()]);
        }
        if (input.email?.trim()) {
          await runGit(repo.path, ["config", scopeFlag, "user.email", input.email.trim()]);
        }
        const read = async (scope: "local" | "global", key: string) => {
          try {
            const { stdout } = await runGit(repo.path, ["config", `--${scope}`, "--get", key]);
            return stdout.trim() || null;
          } catch {
            return null;
          }
        };
        if (!input.global) {
          const localName = await read("local", "user.name");
          const localEmail = await read("local", "user.email");
          if (localName || localEmail) {
            return ok({ name: localName, email: localEmail, scope: "local" });
          }
        }
        const globalName = await read("global", "user.name");
        const globalEmail = await read("global", "user.email");
        if (globalName || globalEmail) {
          return ok({ name: globalName, email: globalEmail, scope: "global" });
        }
        return ok({ name: null, email: null, scope: "unset" });
      }
      case "get_global_identity": {
        const read = async (key: string) => {
          try {
            const { stdout } = await runGit(process.cwd(), ["config", "--global", "--get", key]);
            return stdout.trim() || null;
          } catch {
            return null;
          }
        };
        const name = await read("user.name");
        const email = await read("user.email");
        if (name || email) {
          return ok({ name, email, scope: "global" });
        }
        return ok({ name: null, email: null, scope: "unset" });
      }
      case "set_global_identity": {
        const input = args.input as {
          name?: string | null;
          email?: string | null;
          global?: boolean;
        };
        if (!input.name?.trim() && !input.email?.trim()) {
          return fail({
            code: "VALIDATION",
            message: "Enter a name or email before saving.",
          });
        }
        if (input.name?.trim()) {
          await runGit(process.cwd(), [
            "config",
            "--global",
            "user.name",
            input.name.trim(),
          ]);
        }
        if (input.email?.trim()) {
          await runGit(process.cwd(), [
            "config",
            "--global",
            "user.email",
            input.email.trim(),
          ]);
        }
        const read = async (key: string) => {
          try {
            const { stdout } = await runGit(process.cwd(), ["config", "--global", "--get", key]);
            return stdout.trim() || null;
          } catch {
            return null;
          }
        };
        const name = await read("user.name");
        const email = await read("user.email");
        if (name || email) {
          return ok({ name, email, scope: "global" });
        }
        return ok({ name: null, email: null, scope: "unset" });
      }
      default:
        return fail({
          code: "UNSUPPORTED",
          message: `Unknown command: ${command}`,
        });
    }
  } catch (err) {
    return fail(fromUnknown(err));
  }
}
