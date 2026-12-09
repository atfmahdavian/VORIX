import type { FileDiff } from "@gitmanager/shared-types";

const MARKER = /\b(TODO|FIXME|HACK|XXX)\b[:\s-]?(.*)$/i;

export interface TodoHit {
  kind: string;
  text: string;
  line: string;
}

/** Scan newly added diff lines for developer markers. */
export function scanDiffTodos(diff: FileDiff | undefined | null): TodoHit[] {
  if (!diff) return [];
  const hits: TodoHit[] = [];
  for (const line of diff.lines) {
    if (line.kind !== "add") continue;
    const match = line.text.match(MARKER);
    if (!match) continue;
    hits.push({
      kind: (match[1] ?? "TODO").toUpperCase(),
      text: (match[2] ?? "").trim(),
      line: line.text.trim(),
    });
  }
  return hits.slice(0, 20);
}
