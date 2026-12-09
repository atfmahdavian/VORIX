import type { DiffLine, FileDiff } from "@gitmanager/shared-types";

export type HunkRange = {
  index: number;
  header: string;
  /** 1-based inclusive start in the new file */
  newStart: number;
  /** 1-based inclusive end in the new file */
  newEnd: number;
  /** Index into diff.lines of the @@ header */
  headerLineIndex: number;
};

export type CollapsedGap = {
  id: string;
  /** 1-based inclusive lines in the new file that are hidden */
  start: number;
  end: number;
  /** Insert expand control before this diff.lines index (hunk header), or after last line */
  beforeLineIndex: number | null;
  afterLast: boolean;
};

const HUNK_RE = /^@@\s+-(\d+)(?:,(\d+))?\s+\+(\d+)(?:,(\d+))?\s+@@/;

export function parseHunkHeader(header: string): { newStart: number; newCount: number } | null {
  const match = header.match(HUNK_RE);
  if (!match) return null;
  const newStart = Number(match[3]);
  const newCount = match[4] === undefined ? 1 : Number(match[4]);
  if (!Number.isFinite(newStart) || !Number.isFinite(newCount)) return null;
  return { newStart, newCount };
}

export function collectHunkRanges(diff: FileDiff): HunkRange[] {
  const ranges: HunkRange[] = [];
  let hunkIndex = 0;
  for (let i = 0; i < diff.lines.length; i++) {
    const line = diff.lines[i]!;
    if (!(line.kind === "hunk" || line.kind === "meta" || line.text.startsWith("@@"))) continue;
    if (!line.text.startsWith("@@")) continue;
    const parsed = parseHunkHeader(line.text);
    if (!parsed) continue;
    const newEnd =
      parsed.newCount === 0 ? parsed.newStart - 1 : parsed.newStart + parsed.newCount - 1;
    ranges.push({
      index: hunkIndex,
      header: line.text,
      newStart: parsed.newStart,
      newEnd: Math.max(parsed.newStart - 1, newEnd),
      headerLineIndex: i,
    });
    hunkIndex += 1;
  }
  return ranges;
}

export function collectCollapsedGaps(
  ranges: HunkRange[],
  fileLineCount: number,
): CollapsedGap[] {
  const gaps: CollapsedGap[] = [];
  if (fileLineCount <= 0) return gaps;

  if (ranges.length === 0) {
    gaps.push({
      id: `all-1-${fileLineCount}`,
      start: 1,
      end: fileLineCount,
      beforeLineIndex: null,
      afterLast: true,
    });
    return gaps;
  }

  const first = ranges[0]!;
  if (first.newStart > 1) {
    gaps.push({
      id: `pre-1-${first.newStart - 1}`,
      start: 1,
      end: first.newStart - 1,
      beforeLineIndex: first.headerLineIndex,
      afterLast: false,
    });
  }

  for (let i = 0; i < ranges.length - 1; i++) {
    const cur = ranges[i]!;
    const next = ranges[i + 1]!;
    const start = cur.newEnd + 1;
    const end = next.newStart - 1;
    if (end >= start) {
      gaps.push({
        id: `mid-${start}-${end}`,
        start,
        end,
        beforeLineIndex: next.headerLineIndex,
        afterLast: false,
      });
    }
  }

  const last = ranges[ranges.length - 1]!;
  if (last.newEnd < fileLineCount) {
    gaps.push({
      id: `post-${last.newEnd + 1}-${fileLineCount}`,
      start: last.newEnd + 1,
      end: fileLineCount,
      beforeLineIndex: null,
      afterLast: true,
    });
  }

  return gaps;
}

export function fileLinesFromText(text: string): string[] {
  if (!text) return [];
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  // Keep trailing empty line behavior similar to editors: split keeps final empty if file ends with \n
  const lines = normalized.split("\n");
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

export function contextLinesFromFile(
  fileLines: string[],
  start: number,
  end: number,
): DiffLine[] {
  const out: DiffLine[] = [];
  for (let n = start; n <= end; n++) {
    const text = fileLines[n - 1];
    if (text === undefined) break;
    out.push({
      kind: "context",
      text,
      oldLineNumber: null,
      newLineNumber: n,
    });
  }
  return out;
}

export function findSearchHits(
  fileLines: string[],
  query: string,
): { line: number; column: number }[] {
  const q = query.trim();
  if (!q) return [];
  const lower = q.toLowerCase();
  const hits: { line: number; column: number }[] = [];
  for (let i = 0; i < fileLines.length; i++) {
    const hay = fileLines[i]!.toLowerCase();
    let from = 0;
    while (from <= hay.length) {
      const at = hay.indexOf(lower, from);
      if (at < 0) break;
      hits.push({ line: i + 1, column: at });
      from = at + Math.max(1, lower.length);
    }
  }
  return hits;
}
