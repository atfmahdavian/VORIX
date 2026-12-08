/** Turn raw Git stderr into a recoverable explanation. The original text is kept. */
export function explainGitFailure(details: string): string {
  const text = details.toLowerCase();
  const hint = gitFailureHint(text);
  if (!hint) return details;
  return `${details}\n\n${hint}`;
}

/** Local uncommitted changes are blocking pull/checkout — stash can unblock. */
export function isLocalChangesBlockingPull(details: string): boolean {
  const text = details.toLowerCase();
  return (
    text.includes("would be overwritten") ||
    text.includes("please commit your changes or stash") ||
    (text.includes("your local changes") && text.includes("overwritten")) ||
    text.includes("uncommitted changes")
  );
}

function gitFailureHint(text: string): string | null {
  if (
    text.includes("authentication") ||
    text.includes("could not read username") ||
    text.includes("terminal prompts disabled") ||
    text.includes("permission denied (publickey)") ||
    text.includes("authentication failed")
  ) {
    return "Git could not authenticate. Sign in through the system credential helper or SSH agent, then retry.";
  }
  if (isLocalChangesBlockingPull(text)) {
    return "Local changes would be overwritten. Stash them, then pull — VORIX can do this for you.";
  }
  if (text.includes("no upstream") || text.includes("has no upstream branch")) {
    return "This branch has no upstream. Use Publish to push it and set the upstream.";
  }
  if (
    text.includes("please tell me who you are") ||
    text.includes("unable to auto-detect email") ||
    (text.includes("user.email") && text.includes("user.name"))
  ) {
    return "Set a name and email in Settings → Commit identity, then retry the commit.";
  }
  if (
    text.includes("not possible to fast-forward") ||
    text.includes("diverged") ||
    text.includes("conflict")
  ) {
    return "Histories diverged or files conflict. Resolve conflicted files in Changes, then continue.";
  }
  if (text.includes("non-fast-forward") || text.includes("rejected")) {
    return "The remote has commits you do not have. Fetch and pull before pushing. VORIX does not force-push.";
  }
  return null;
}
