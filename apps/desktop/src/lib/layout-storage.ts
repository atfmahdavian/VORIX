const PREFIX = "vorix.layout.";

export function readLayoutSizes(key: string): number[] | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || !parsed.every((n) => typeof n === "number" && Number.isFinite(n))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLayoutSizes(key: string, sizes: number[]): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(sizes));
  } catch {
    // ignore quota / private mode
  }
}
