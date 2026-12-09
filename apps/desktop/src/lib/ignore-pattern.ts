/** Build a .gitignore pattern for a single repo-relative path. */
export function ignorePatternForPath(path: string): string {
  const normalized = path.trim().replace(/\\/g, "/").replace(/^\.\//, "");
  if (!normalized) return "";
  // Anchor to repo root so nested same-named files are not over-ignored.
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

/** Build `*.ext` when the file has a useful extension. */
export function ignorePatternForExtension(path: string): string | null {
  const normalized = path.trim().replace(/\\/g, "/");
  const name = normalized.split("/").pop() ?? normalized;
  if (name.startsWith(".") && !name.slice(1).includes(".")) {
    // Dotfile without further extension (.env, .DS_Store)
    return name;
  }
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return null;
  const ext = name.slice(dot + 1);
  if (!/^[A-Za-z0-9_+-]+$/.test(ext)) return null;
  return `*.${ext}`;
}
