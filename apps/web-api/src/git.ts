import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { basename, join } from "node:path";

export class GitError extends Error {
  constructor(
    message: string,
    readonly details?: string,
  ) {
    super(message);
    this.name = "GitError";
  }
}

export async function runGit(
  cwd: string,
  args: string[],
  opts?: { env?: Record<string, string> },
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("git", args, {
      cwd,
      env: { ...process.env, ...opts?.env, GIT_TERMINAL_PROMPT: "0" },
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("error", (err) => reject(new GitError("Failed to run git", err.message)));
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(new GitError(stderr.trim() || stdout.trim() || `git exited with ${code}`, stderr.trim()));
    });
  });
}

export async function detectGit() {
  try {
    const { stdout } = await runGit(process.cwd(), ["--version"]);
    const version = stdout.trim().replace(/^git version\s+/i, "") || null;
    return {
      installed: true,
      version,
      executablePath: "git",
      error: null as string | null,
    };
  } catch (err) {
    return {
      installed: false,
      version: null as string | null,
      executablePath: null as string | null,
      error: err instanceof Error ? err.message : "Git not found",
    };
  }
}

export async function assertGitRepo(path: string): Promise<void> {
  try {
    await access(join(path, ".git"), constants.R_OK);
  } catch {
    // bare repos or worktrees: ask git
    try {
      await runGit(path, ["rev-parse", "--git-dir"]);
    } catch {
      throw new GitError("Not a Git repository", path);
    }
  }
}

export function repoDisplayName(path: string, fallback?: string): string {
  return fallback?.trim() || basename(path.replace(/[/\\]+$/, "")) || "repository";
}

export async function readRemoteUrl(path: string): Promise<string | null> {
  try {
    const { stdout } = await runGit(path, ["remote", "get-url", "origin"]);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export function parseStatusPorcelainV2(stdout: string) {
  const lines = stdout.split("\n").filter(Boolean);
  let head: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  let detached = false;
  let oid: string | null = null;
  const entries: Array<{
    kind: string;
    xy: string;
    path: string;
    origPath?: string | null;
  }> = [];

  for (const line of lines) {
    if (line.startsWith("# branch.head ")) {
      const value = line.slice("# branch.head ".length).trim();
      if (value === "(detached)") {
        detached = true;
        head = null;
      } else {
        head = value;
      }
      continue;
    }
    if (line.startsWith("# branch.upstream ")) {
      upstream = line.slice("# branch.upstream ".length).trim() || null;
      continue;
    }
    if (line.startsWith("# branch.ab ")) {
      const match = line.match(/# branch\.ab \+(\d+) -(\d+)/);
      if (match) {
        ahead = Number(match[1]);
        behind = Number(match[2]);
      }
      continue;
    }
    if (line.startsWith("# branch.oid ")) {
      oid = line.slice("# branch.oid ".length).trim() || null;
      continue;
    }
    if (line.startsWith("1 ") || line.startsWith("2 ") || line.startsWith("u ")) {
      const parts = line.split(" ");
      const xy = parts[1] ?? "??";
      const path = parts.at(-1) ?? "";
      const origPath = line.startsWith("2 ") ? (parts.at(-2) ?? null) : null;
      entries.push({
        kind: line.startsWith("2 ") ? "renamed" : line.startsWith("u ") ? "unmerged" : "ordinary",
        xy,
        path,
        origPath,
      });
      continue;
    }
    if (line.startsWith("? ")) {
      entries.push({ kind: "untracked", xy: "??", path: line.slice(2) });
    }
  }

  return {
    branch: { oid, head, upstream, ahead, behind, detached },
    entries,
  };
}

export async function listCommits(
  path: string,
  opts: { limit?: number; cursor?: string | null; search?: string | null },
) {
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const args = [
    "log",
    `--max-count=${limit + 1}`,
    "--format=%H%x00%h%x00%s%x00%b%x00%an%x00%ae%x00%aI%x00%P",
  ];
  if (opts.cursor) args.push(opts.cursor);
  if (opts.search?.trim()) args.push(`--grep=${opts.search.trim()}`, "-i");

  const { stdout } = await runGit(path, args);
  const rows = stdout
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [hash, shortHash, subject, body, authorName, authorEmail, authoredAt, parents] =
        line.split("\0");
      return {
        hash: hash!,
        shortHash: shortHash!,
        subject: subject || "(no subject)",
        body: body || null,
        authorName: authorName || "Unknown",
        authorEmail: authorEmail || "",
        authoredAt: authoredAt || new Date().toISOString(),
        parents: parents ? parents.split(" ").filter(Boolean) : [],
        refs: [] as string[],
      };
    });

  const hasMore = rows.length > limit;
  const commits = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? `${commits.at(-1)!.hash}^` : null;
  return { commits, nextCursor };
}
