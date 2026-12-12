import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import type { DiffLine, FileDiff, FilePreview } from "@gitmanager/shared-types";
import { Button, Input, LoadingState, cn } from "@gitmanager/ui";
import {
  collectCollapsedGaps,
  collectHunkRanges,
  contextLinesFromFile,
  fileLinesFromText,
  findSearchHits,
  type CollapsedGap,
} from "@/lib/diff-expand";
import { extractHunkPatches } from "@/lib/diff-hunks";
import { nativeApi } from "@/services/native";

export interface DiffViewerProps {
  diff: FileDiff | undefined;
  isLoading: boolean;
  error: string | null;
  sideBySide?: boolean;
  /** Worktree image/binary preview when text diff is unavailable. */
  filePreview?: FilePreview | null;
  filePreviewLoading?: boolean;
  /** Enable hunk stage/unstage controls for Changes mode. */
  stagingMode?: "staged" | "unstaged" | null;
  busy?: boolean;
  onStageHunk?: (patch: string) => void;
  onUnstageHunk?: (patch: string) => void;
  /** Load full file text so gaps between hunks can expand + whole-file search. */
  repositoryId?: string | null;
  commitHash?: string | null;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

export function DiffViewer({
  diff,
  isLoading,
  error,
  sideBySide,
  filePreview,
  filePreviewLoading,
  stagingMode = null,
  busy,
  onStageHunk,
  onUnstageHunk,
  repositoryId = null,
  commitHash = null,
}: DiffViewerProps) {
  const { t } = useTranslation();
  const hunks = useMemo(
    () => (diff?.raw && stagingMode ? extractHunkPatches(diff.raw) : []),
    [diff?.raw, stagingMode],
  );

  const [fileText, setFileText] = useState<string | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [expandedGaps, setExpandedGaps] = useState<Set<string>>(() => new Set());
  const [showFullFile, setShowFullFile] = useState(false);
  const [search, setSearch] = useState("");
  const [hitIndex, setHitIndex] = useState(0);
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  useEffect(() => {
    setExpandedGaps(new Set());
    setShowFullFile(false);
    setSearch("");
    setHitIndex(0);
    setFileText(null);
  }, [diff?.path, commitHash, repositoryId, stagingMode]);

  useEffect(() => {
    if (!repositoryId || !diff?.path || diff.isBinary || IMAGE_EXT.test(diff.path)) {
      return;
    }
    let cancelled = false;
    setFileLoading(true);
    void nativeApi
      .readRepositoryFilePreview(repositoryId, diff.path, commitHash)
      .then((preview) => {
        if (cancelled) return;
        setFileText(preview.text ?? null);
      })
      .catch(() => {
        if (!cancelled) setFileText(null);
      })
      .finally(() => {
        if (!cancelled) setFileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [repositoryId, diff?.path, diff?.isBinary, commitHash]);

  const fileLines = useMemo(
    () => (fileText ? fileLinesFromText(fileText) : []),
    [fileText],
  );

  const hunkRanges = useMemo(
    () => (diff && !diff.isBinary ? collectHunkRanges(diff) : []),
    [diff],
  );

  const gaps = useMemo(
    () => collectCollapsedGaps(hunkRanges, fileLines.length),
    [hunkRanges, fileLines.length],
  );

  const searchHits = useMemo(
    () => findSearchHits(fileLines, search),
    [fileLines, search],
  );

  useEffect(() => {
    setHitIndex(0);
  }, [search, diff?.path]);

  useEffect(() => {
    if (searchHits.length === 0) return;
    const hit = searchHits[Math.min(hitIndex, searchHits.length - 1)];
    if (!hit) return;
    // Ensure the hit's region is visible.
    const covering = gaps.find((gap) => hit.line >= gap.start && hit.line <= gap.end);
    if (covering && !expandedGaps.has(covering.id) && !showFullFile) {
      setExpandedGaps((prev) => new Set(prev).add(covering.id));
    }
    requestAnimationFrame(() => {
      lineRefs.current.get(hit.line)?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    });
  }, [hitIndex, searchHits, gaps, expandedGaps, showFullFile]);

  const hitLineSet = useMemo(
    () => new Set(searchHits.map((hit) => hit.line)),
    [searchHits],
  );
  const activeHitLine =
    searchHits.length > 0
      ? searchHits[Math.min(hitIndex, searchHits.length - 1)]?.line ?? null
      : null;

  if (isLoading) {
    return (
      <div className="flex h-full min-h-[12rem] items-center justify-center">
        <LoadingState label={t("diff.loading")} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex h-full min-h-[12rem] items-center px-4">
        <p className="text-sm text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      </div>
    );
  }
  if (!diff) {
    return (
      <div className="flex h-full min-h-[12rem] items-center justify-center px-4">
        <p className="text-sm text-[var(--color-text-muted)]">
          {t("diff.selectFile")}
        </p>
      </div>
    );
  }
  if (diff.isBinary || IMAGE_EXT.test(diff.path)) {
    if (filePreviewLoading) {
      return (
        <div className="flex h-full min-h-[12rem] items-center justify-center">
          <LoadingState label={t("diff.loadingPreview")} />
        </div>
      );
    }
    if (filePreview?.isImage && filePreview.base64) {
      return (
        <div className="flex h-full min-h-0 flex-col">
          <DiffHeader diff={diff} />
          <div className="forge-scroll flex min-h-0 flex-1 items-start justify-center overflow-auto p-4">
            <img
              src={`data:${filePreview.mime};base64,${filePreview.base64}`}
              alt={diff.path}
              className="max-h-full max-w-full rounded-[var(--radius-md)] border border-[var(--color-border)] object-contain"
            />
          </div>
          <p className="shrink-0 px-3 py-2 text-micro text-[var(--color-text-subtle)]">
            {t("diff.worktreePreview", { size: (filePreview.size / 1024).toFixed(1) })}
          </p>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-[12rem] flex-col justify-center gap-1 px-4">
        <p className="text-sm text-[var(--color-text)]">
          {IMAGE_EXT.test(diff.path) ? t("diff.imageFile") : t("diff.binaryFile")}
        </p>
        <p className="forge-mono text-xs text-[var(--color-text-muted)]">{diff.path}</p>
        <p className="text-xs text-[var(--color-text-subtle)]">
          {filePreview?.text ?? t("diff.noTextDiff")}
        </p>
      </div>
    );
  }

  if (sideBySide) {
    const deletions = diff.lines.filter((line) => line.kind === "delete");
    const additions = diff.lines.filter((line) => line.kind === "add");
    if (deletions.length === 0 && additions.length === 0 && !diff.isBinary) {
      return (
        <div className="flex h-full min-h-0 flex-col">
          <DiffHeader diff={diff} />
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-sm font-medium text-[var(--color-text)]">
              {t("diff.noTextChanges")}
            </p>
            <p className="max-w-sm text-xs leading-relaxed text-[var(--color-text-muted)]">
              {t("diff.splitEmpty")}
            </p>
          </div>
        </div>
      );
    }
    return (
      <div className="flex h-full min-h-0 flex-col">
        <DiffHeader diff={diff} />
        <p className="shrink-0 px-3 py-1.5 text-micro text-[var(--color-text-subtle)]">
          {t("diff.splitHint")}
        </p>
        <div className="grid min-h-0 flex-1 grid-cols-2 gap-px overflow-hidden bg-[var(--color-border)]">
          <LineColumn title={t("diff.removed")} lines={deletions} tone="delete" />
          <LineColumn title={t("diff.added")} lines={additions} tone="add" />
        </div>
      </div>
    );
  }

  const contentLines = diff.lines.filter(
    (line) => line.kind === "add" || line.kind === "delete" || line.kind === "context",
  );
  const isEmptyDiff =
    !diff.isBinary &&
    diff.additions === 0 &&
    diff.deletions === 0 &&
    contentLines.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <DiffHeader
        diff={diff}
        search={search}
        onSearchChange={setSearch}
        searchCount={searchHits.length}
        searchIndex={searchHits.length === 0 ? 0 : hitIndex + 1}
        onSearchPrev={() =>
          setHitIndex((i) =>
            searchHits.length === 0 ? 0 : (i - 1 + searchHits.length) % searchHits.length,
          )
        }
        onSearchNext={() =>
          setHitIndex((i) => (searchHits.length === 0 ? 0 : (i + 1) % searchHits.length))
        }
        showFullFile={showFullFile}
        onToggleFullFile={() => setShowFullFile((v) => !v)}
        canExpand={fileLines.length > 0}
        fileLoading={fileLoading}
      />
      {isEmptyDiff && !showFullFile && fileLines.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
          <p className="text-sm font-medium text-[var(--color-text)]">
            {t("diff.noTextChanges")}
          </p>
          <p className="max-w-sm text-xs leading-relaxed text-[var(--color-text-muted)]">
            {stagingMode === "staged"
              ? t("diff.nothingStaged")
              : stagingMode === "unstaged"
                ? t("diff.noWorktreeDiff")
                : t("diff.emptyDiff")}
          </p>
        </div>
      ) : (
        <div className="forge-scroll min-h-0 flex-1 overflow-auto">
          <div className="min-w-full pb-3 forge-mono text-caption leading-5">
            {showFullFile && fileLines.length > 0
              ? fileLines.map((text, index) => {
                  const lineNo = index + 1;
                  return (
                    <DiffLine
                      key={`full-${lineNo}`}
                      line={{
                        kind: "context",
                        text,
                        oldLineNumber: null,
                        newLineNumber: lineNo,
                      }}
                      highlight={hitLineSet.has(lineNo)}
                      active={activeHitLine === lineNo}
                      searchQuery={search}
                      lineRef={(node) => {
                        if (node) lineRefs.current.set(lineNo, node);
                        else lineRefs.current.delete(lineNo);
                      }}
                    />
                  );
                })
              : renderExpandableDiff({
                  diff,
                  hunks,
                  stagingMode,
                  busy,
                  onStageHunk,
                  onUnstageHunk,
                  gaps,
                  expandedGaps,
                  onExpandGap: (id) =>
                    setExpandedGaps((prev) => {
                      const next = new Set(prev);
                      next.add(id);
                      return next;
                    }),
                  onCollapseGap: (id) =>
                    setExpandedGaps((prev) => {
                      const next = new Set(prev);
                      next.delete(id);
                      return next;
                    }),
                  fileLines,
                  hitLineSet,
                  activeHitLine,
                  searchQuery: search,
                  lineRefs,
                })}
          </div>
        </div>
      )}
    </div>
  );
}

function renderExpandableDiff({
  diff,
  hunks,
  stagingMode,
  busy,
  onStageHunk,
  onUnstageHunk,
  gaps,
  expandedGaps,
  onExpandGap,
  onCollapseGap,
  fileLines,
  hitLineSet,
  activeHitLine,
  searchQuery,
  lineRefs,
}: {
  diff: FileDiff;
  hunks: { header: string; patch: string }[];
  stagingMode: "staged" | "unstaged" | null;
  busy?: boolean;
  onStageHunk?: (patch: string) => void;
  onUnstageHunk?: (patch: string) => void;
  gaps: CollapsedGap[];
  expandedGaps: Set<string>;
  onExpandGap: (id: string) => void;
  onCollapseGap: (id: string) => void;
  fileLines: string[];
  hitLineSet: Set<number>;
  activeHitLine: number | null;
  searchQuery: string;
  lineRefs: React.MutableRefObject<Map<number, HTMLDivElement>>;
}) {
  const { t } = useTranslation();
  const gapsBefore = new Map<number, CollapsedGap[]>();
  const gapsAfter: CollapsedGap[] = [];
  for (const gap of gaps) {
    if (gap.afterLast || gap.beforeLineIndex === null) gapsAfter.push(gap);
    else {
      const list = gapsBefore.get(gap.beforeLineIndex) ?? [];
      list.push(gap);
      gapsBefore.set(gap.beforeLineIndex, list);
    }
  }

  const nodes: ReactNode[] = [];
  let hunkIndex = -1;

  const pushGap = (gap: CollapsedGap) => {
    const count = gap.end - gap.start + 1;
    if (expandedGaps.has(gap.id)) {
      nodes.push(
        <div key={`expanded-${gap.id}`}>
          <ExpandBar
            label={t("diff.hideLines", { count })}
            onClick={() => onCollapseGap(gap.id)}
          />
          {contextLinesFromFile(fileLines, gap.start, gap.end).map((line) => (
            <DiffLine
              key={`${gap.id}-${line.newLineNumber}`}
              line={line}
              highlight={
                line.newLineNumber != null ? hitLineSet.has(line.newLineNumber) : false
              }
              active={line.newLineNumber != null && activeHitLine === line.newLineNumber}
              searchQuery={searchQuery}
              lineRef={(node) => {
                if (line.newLineNumber == null) return;
                if (node) lineRefs.current.set(line.newLineNumber, node);
                else lineRefs.current.delete(line.newLineNumber);
              }}
            />
          ))}
        </div>,
      );
      return;
    }
    nodes.push(
      <ExpandBar
        key={`gap-${gap.id}`}
        label={t("diff.showLines", { count })}
        detail={`${gap.start}–${gap.end}`}
        onClick={() => onExpandGap(gap.id)}
      />,
    );
  };

  for (let i = 0; i < diff.lines.length; i++) {
    const before = gapsBefore.get(i);
    if (before) before.forEach(pushGap);

    const line = diff.lines[i]!;
    const isHunkHeader =
      (line.kind === "hunk" || line.kind === "meta" || line.text.startsWith("@@")) &&
      line.text.startsWith("@@");

    if (isHunkHeader) {
      hunkIndex += 1;
      const hunk = hunks[hunkIndex];
      nodes.push(
        <div
          key={`hunk-bar-${hunkIndex}`}
          className="flex items-center justify-between gap-2 bg-[var(--color-bg-subtle)] px-3 py-0.5 text-[var(--color-diff-hunk)]"
        >
          <span className="min-w-0 truncate">{line.text}</span>
          {stagingMode && hunk ? (
            <span className="flex shrink-0 gap-1">
              {stagingMode === "unstaged" && onStageHunk ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onStageHunk(hunk.patch)}
                >
                  Stage hunk
                </Button>
              ) : null}
              {stagingMode === "staged" && onUnstageHunk ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => onUnstageHunk(hunk.patch)}
                >
                  Unstage hunk
                </Button>
              ) : null}
            </span>
          ) : null}
        </div>,
      );
      continue;
    }

    const lineNo = line.newLineNumber ?? null;
    nodes.push(
      <DiffLine
        key={`${line.kind}-${i}`}
        line={line}
        highlight={lineNo != null ? hitLineSet.has(lineNo) : false}
        active={lineNo != null && activeHitLine === lineNo}
        searchQuery={searchQuery}
        lineRef={
          lineNo != null
            ? (node) => {
                if (node) lineRefs.current.set(lineNo, node);
                else lineRefs.current.delete(lineNo);
              }
            : undefined
        }
      />,
    );
  }

  gapsAfter.forEach(pushGap);
  return nodes;
}

function ExpandBar({
  label,
  detail,
  onClick,
}: {
  label: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="flex w-full items-center justify-center gap-2 border-y border-dashed border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-accent)_6%,transparent)] px-3 py-1.5 text-micro font-medium text-[var(--color-accent)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)]"
      onClick={onClick}
    >
      <span aria-hidden>···</span>
      <span>{label}</span>
      {detail ? (
        <span className="forge-mono font-normal text-[var(--color-text-subtle)]">{detail}</span>
      ) : null}
      <span aria-hidden>···</span>
    </button>
  );
}

function DiffHeader({
  diff,
  search,
  onSearchChange,
  searchCount,
  searchIndex,
  onSearchPrev,
  onSearchNext,
  showFullFile,
  onToggleFullFile,
  canExpand,
  fileLoading,
}: {
  diff: FileDiff;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchCount?: number;
  searchIndex?: number;
  onSearchPrev?: () => void;
  onSearchNext?: () => void;
  showFullFile?: boolean;
  onToggleFullFile?: () => void;
  canExpand?: boolean;
  fileLoading?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div className="shrink-0 space-y-2 border-b border-[var(--color-border)] px-3 py-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-body-sm text-[var(--color-text)]">{diff.path}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-micro">
            {diff.oldPath && diff.oldPath !== diff.path ? (
              <span className="text-[var(--color-text-muted)]">
                {t("diff.renamedFrom", { path: diff.oldPath })}
              </span>
            ) : null}
            <span className="text-[var(--color-success)]">
              {t("diff.addedCount", { count: diff.additions })}
            </span>
            <span className="text-[var(--color-danger)]">
              {t("diff.removedCount", { count: diff.deletions })}
            </span>
            {diff.isTruncated ? (
              <span className="text-[var(--color-warning)]">{t("diff.truncated")}</span>
            ) : null}
            {fileLoading ? (
              <span className="text-[var(--color-text-subtle)]">{t("diff.loadingFile")}</span>
            ) : null}
          </div>
        </div>
        {canExpand && onToggleFullFile ? (
          <Button size="sm" variant="ghost" onClick={onToggleFullFile}>
            {showFullFile ? t("diff.showDiff") : t("diff.wholeFile")}
          </Button>
        ) : null}
      </div>
      {onSearchChange ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Input
            aria-label={t("diff.searchAria")}
            placeholder={t("diff.searchPlaceholder")}
            value={search ?? ""}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-7 min-w-[12rem] flex-1 border-[var(--color-border)] bg-[var(--color-bg)] text-micro"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (event.shiftKey) onSearchPrev?.();
                else onSearchNext?.();
              }
            }}
          />
          <span className="forge-mono text-micro text-[var(--color-text-subtle)]">
            {search?.trim()
              ? searchCount
                ? `${searchIndex}/${searchCount}`
                : "0"
              : ""}
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={!searchCount}
            onClick={onSearchPrev}
            title={t("diff.prevMatch")}
          >
            ↑
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!searchCount}
            onClick={onSearchNext}
            title={t("diff.nextMatch")}
          >
            ↓
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function highlightText(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let key = 0;
  while (from < text.length) {
    const at = lower.indexOf(needle, from);
    if (at < 0) {
      parts.push(text.slice(from));
      break;
    }
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark
        key={key++}
        className="rounded-[2px] bg-[color-mix(in_srgb,var(--color-warning)_45%,transparent)] text-inherit"
      >
        {text.slice(at, at + q.length)}
      </mark>,
    );
    from = at + q.length;
  }
  return parts;
}

function DiffLine({
  line,
  highlight,
  active,
  searchQuery,
  lineRef,
}: {
  line: DiffLine;
  highlight?: boolean;
  active?: boolean;
  searchQuery?: string;
  lineRef?: (node: HTMLDivElement | null) => void;
}) {
  if (line.kind === "hunk" || (line.kind === "meta" && line.text.startsWith("@@"))) {
    return (
      <div className="bg-[var(--color-bg-subtle)] px-3 py-0.5 text-[var(--color-diff-hunk)]">
        {line.text}
      </div>
    );
  }

  if (line.kind === "meta" && (line.text.startsWith("---") || line.text.startsWith("+++"))) {
    return (
      <div className="px-3 py-0.5 text-micro text-[var(--color-text-subtle)]">{line.text}</div>
    );
  }

  const marker = line.kind === "add" ? "+" : line.kind === "delete" ? "−" : " ";
  const row =
    line.kind === "add"
      ? "bg-[var(--color-diff-add-bg)] text-[var(--color-text)]"
      : line.kind === "delete"
        ? "bg-[var(--color-diff-del-bg)] text-[var(--color-text)]"
        : "text-[var(--color-text-muted)]";
  const mark =
    line.kind === "add"
      ? "text-[var(--color-success)]"
      : line.kind === "delete"
        ? "text-[var(--color-danger)]"
        : "text-[var(--color-text-subtle)]";

  return (
    <div
      ref={lineRef}
      className={cn(
        `grid grid-cols-[2.75rem_2.75rem_1.25rem_minmax(0,1fr)]`,
        row,
        highlight && "outline outline-1 outline-[color-mix(in_srgb,var(--color-warning)_55%,transparent)]",
        active && "bg-[color-mix(in_srgb,var(--color-warning)_18%,transparent)]",
      )}
    >
      <span className="select-none px-1 text-end text-[var(--color-text-subtle)] tabular-nums">
        {line.oldLineNumber ?? ""}
      </span>
      <span className="select-none px-1 text-end text-[var(--color-text-subtle)] tabular-nums">
        {line.newLineNumber ?? ""}
      </span>
      <span className={`select-none text-center ${mark}`} aria-hidden>
        {marker}
      </span>
      <span className="whitespace-pre pe-3">
        {searchQuery?.trim() ? highlightText(line.text, searchQuery) : line.text}
      </span>
    </div>
  );
}

function LineColumn({
  title,
  lines,
  tone,
}: {
  title: string;
  lines: FileDiff["lines"];
  tone: "add" | "delete";
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-0 flex-col bg-[var(--color-bg)]">
      <p className="shrink-0 border-b border-[var(--color-border)] px-2 py-1 text-micro text-[var(--color-text-muted)]">
        {title}
      </p>
      <div
        className={`forge-scroll min-h-0 flex-1 overflow-auto p-2 forge-mono text-caption leading-5 ${
          tone === "add" ? "bg-[var(--color-diff-add-bg)]" : "bg-[var(--color-diff-del-bg)]"
        }`}
      >
        {lines.length === 0 ? (
          <span className="text-[var(--color-text-subtle)]">{t("diff.none")}</span>
        ) : (
          lines.map((line, index) => (
            <div key={index} className="whitespace-pre">
              {line.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
