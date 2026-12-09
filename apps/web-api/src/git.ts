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
  opts?: { env?: Record<string, string>; allowExitCodes?: number[] },
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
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
      const exitCode = code ?? -1;
      if (exitCode === 0 || opts?.allowExitCodes?.includes(exitCode)) {
        resolve({ stdout, stderr, exitCode });
        return;
      }
      reject(new GitError(stderr.trim() || stdout.trim() || `git exited with ${exitCode}`, stderr.trim()));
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
    // Leading RS so multiline commit bodies do not break record splitting.
    "--format=%x1e%H%x00%h%x00%s%x00%b%x00%an%x00%ae%x00%aI%x00%P",
  ];
  if (opts.cursor) args.push(opts.cursor);
  if (opts.search?.trim()) args.push(`--grep=${opts.search.trim()}`, "-i");

  const { stdout } = await runGit(path, args);
  const rows = stdout
    .split("\u{1e}")
    .map((line) => line.replace(/^[\r\n]+|[\r\n]+$/g, ""))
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
    })
    .filter((row) => Boolean(row.hash) && /^[0-9a-f]{7,}$/i.test(row.hash));

  const hasMore = rows.length > limit;
  const commits = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? `${commits.at(-1)!.hash}^` : null;
  return { commits, nextCursor };
}

export async function listUnpushedCommits(path: string, limit = 100) {
  const capped = Math.min(Math.max(limit, 1), 200);
  try {
    await runGit(path, ["rev-parse", "--verify", "--quiet", "@{upstream}"]);
  } catch {
    return [];
  }
  try {
    const { stdout } = await runGit(path, [
      "log",
      "@{upstream}..HEAD",
      `--max-count=${capped}`,
      "--format=%x1e%H%x00%h%x00%s%x00%b%x00%an%x00%ae%x00%aI%x00%P",
    ]);
    return stdout
      .split("\u{1e}")
      .map((line) => line.replace(/^[\r\n]+|[\r\n]+$/g, ""))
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
      })
      .filter((row) => Boolean(row.hash) && /^[0-9a-f]{7,}$/i.test(row.hash));
  } catch {
    return [];
  }
}

export type ContributorActivity = {
  name: string;
  email: string;
  commits: number;
  additions: number;
  deletions: number;
  changes: number;
};

export async function contributorStats(
  path: string,
  maxCommits = 2000,
): Promise<ContributorActivity[]> {
  const limit = Math.min(Math.max(maxCommits, 50), 8000);
  const { stdout } = await runGit(path, [
    "log",
    "--all",
    `--max-count=${limit}`,
    "--no-merges",
    "--pretty=format:%x1e%aN%x1f%aE",
    "--numstat",
  ]);
  return parseContributorNumstat(stdout);
}

function parseContributorNumstat(stdout: string): ContributorActivity[] {
  type Acc = {
    name: string;
    email: string;
    commits: number;
    additions: number;
    deletions: number;
  };
  const byEmail = new Map<string, Acc>();
  let current: string | null = null;

  for (const raw of stdout.split("\n")) {
    const line = raw.replace(/\r$/, "");
    if (!line) continue;

    if (line.startsWith("\x1e")) {
      const rest = line.slice(1);
      const [nameRaw, emailRaw] = rest.split("\x1f");
      const name = (nameRaw ?? "Unknown").trim() || "Unknown";
      const email = (emailRaw ?? "").trim();
      const key = (email || name).toLowerCase();
      let entry = byEmail.get(key);
      if (!entry) {
        entry = { name, email, commits: 0, additions: 0, deletions: 0 };
        byEmail.set(key, entry);
      } else {
        if (!entry.name) entry.name = name;
        if (!entry.email && email) entry.email = email;
      }
      entry.commits += 1;
      current = key;
      continue;
    }

    if (!current) continue;
    const entry = byEmail.get(current);
    if (!entry) continue;
    const [addS = "0", delS = "0"] = line.split("\t");
    if (addS === "-" || delS === "-") continue;
    entry.additions += Number.parseInt(addS, 10) || 0;
    entry.deletions += Number.parseInt(delS, 10) || 0;
  }

  return [...byEmail.values()]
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
    );
}
