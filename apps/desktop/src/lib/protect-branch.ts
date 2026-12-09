const PROTECTED = new Set(["main", "master", "trunk", "production", "prod"]);

export function isProtectedBranch(name: string | null | undefined): boolean {
  if (!name) return false;
  return PROTECTED.has(name.trim().toLowerCase());
}

export const CONVENTIONAL_TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
] as const;

export type ConventionalType = (typeof CONVENTIONAL_TYPES)[number];

/** Prefix or replace the type in a conventional subject. */
export function applyConventionalType(message: string, type: ConventionalType): string {
  const trimmed = message.trim();
  if (!trimmed) return `${type}: `;
  const match = trimmed.match(/^[a-z]+(\([^)]*\))?:\s*/i);
  if (match) {
    const rest = trimmed.slice(match[0].length);
    const scope = match[1] ?? "";
    return `${type}${scope}: ${rest}`;
  }
  return `${type}: ${trimmed}`;
}
