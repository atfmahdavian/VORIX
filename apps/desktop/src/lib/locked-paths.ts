const PREFIX = "vorix.locked-paths.";

function normalizePath(path: string): string {
  return path.trim().replace(/\\/g, "/").replace(/^\.\//, "");
}

export function readLockedPaths(repositoryId: string): string[] {
  if (!repositoryId) return [];
  try {
    const raw = localStorage.getItem(PREFIX + repositoryId);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return [
      ...new Set(
        parsed
          .filter((value): value is string => typeof value === "string")
          .map(normalizePath)
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export function writeLockedPaths(repositoryId: string, paths: string[]): void {
  if (!repositoryId) return;
  try {
    const unique = [
      ...new Set(paths.map(normalizePath).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));
    localStorage.setItem(PREFIX + repositoryId, JSON.stringify(unique));
  } catch {
    // ignore quota / private mode
  }
}

export function lockPaths(repositoryId: string, paths: string[]): string[] {
  const current = new Set(readLockedPaths(repositoryId));
  for (const path of paths) {
    const normalized = normalizePath(path);
    if (normalized) current.add(normalized);
  }
  const next = [...current].sort((a, b) => a.localeCompare(b));
  writeLockedPaths(repositoryId, next);
  return next;
}

export function unlockPaths(repositoryId: string, paths: string[]): string[] {
  const remove = new Set(paths.map(normalizePath).filter(Boolean));
  const next = readLockedPaths(repositoryId).filter((path) => !remove.has(path));
  writeLockedPaths(repositoryId, next);
  return next;
}

export function isPathLocked(lockedPaths: Iterable<string>, path: string): boolean {
  const normalized = normalizePath(path);
  for (const locked of lockedPaths) {
    if (normalizePath(locked) === normalized) return true;
  }
  return false;
}
