import type { BranchStatus } from "@gitmanager/shared-types";

export type SafeShipTone = "ready" | "caution" | "blocked";

export interface SafeShipInput {
  branch?: BranchStatus | null;
  dirty?: boolean;
  conflictCount?: number;
  /** Open PR CI failures, if known. */
  failingChecks?: number;
  /** Branch has no upstream yet. */
  needsPublish?: boolean;
}

export interface SafeShipScore {
  score: number;
  tone: SafeShipTone;
  label: string;
  reasons: string[];
}

/** VORIX-unique pre-push health score (0–100). Not a GitHub Desktop concept. */
export function computeSafeShip(input: SafeShipInput): SafeShipScore {
  const reasons: string[] = [];
  let score = 100;
  const branch = input.branch;
  const detached = Boolean(branch?.detached);
  const ahead = branch && !detached ? Math.max(0, branch.ahead) : 0;
  const behind = branch && !detached ? Math.max(0, branch.behind) : 0;
  const conflicts = input.conflictCount ?? 0;
  const dirty = Boolean(input.dirty);
  const failing = input.failingChecks ?? 0;
  const needsPublish = Boolean(input.needsPublish);

  if (detached) {
    score -= 40;
    reasons.push("HEAD is detached");
  }
  if (conflicts > 0) {
    score -= 50;
    reasons.push(
      `${conflicts} conflicted path${conflicts === 1 ? "" : "s"}`,
    );
  }
  if (behind > 0) {
    score -= Math.min(30, 10 + behind * 4);
    reasons.push(`${behind} behind upstream — pull before push`);
  }
  if (dirty && ahead > 0) {
    score -= 10;
    reasons.push("Uncommitted changes alongside unpushed commits");
  } else if (dirty) {
    score -= 5;
    reasons.push("Working tree has uncommitted changes");
  }
  if (failing > 0) {
    score -= Math.min(25, failing * 8);
    reasons.push(`${failing} failing CI check${failing === 1 ? "" : "s"}`);
  }
  if (needsPublish) {
    score -= 5;
    reasons.push("Branch is not published yet");
  }
  if (ahead === 0 && !needsPublish && reasons.length === 0) {
    reasons.push("Nothing to ship — already in sync");
  } else if (ahead > 0 && reasons.length === 0) {
    reasons.push(`${ahead} commit${ahead === 1 ? "" : "s"} ready to push`);
  }

  score = Math.max(0, Math.min(100, score));
  const tone: SafeShipTone =
    conflicts > 0 || detached || score < 45
      ? "blocked"
      : score < 75
        ? "caution"
        : "ready";
  const label =
    tone === "ready"
      ? "Safe to ship"
      : tone === "caution"
        ? "Ship with care"
        : "Blocked";

  return { score, tone, label, reasons };
}
