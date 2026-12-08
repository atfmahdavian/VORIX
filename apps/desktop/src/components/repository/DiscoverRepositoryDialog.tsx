import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { EVENTS } from "@gitmanager/git-contracts";
import type { DiscoveryProgressEvent } from "@gitmanager/shared-types";
import { Button, Dialog, Input, cn } from "@gitmanager/ui";
import { listen } from "@tauri-apps/api/event";
import { useRepositoryGroupsQuery } from "@/hooks/queries";
import { InvokeError, isTauriRuntime, isWebApiRuntime } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";

const DEFAULT_MAX_DEPTH = 8;

export interface DiscoverRepositoryDialogProps {
  open: boolean;
  workspaceId: string | null;
  onClose: () => void;
  onComplete: () => void;
}

type DestinationMode = "new" | "existing" | "root";

function folderNameFromPath(path: string): string {
  const cleaned = path.replace(/[\\/]+$/, "");
  const parts = cleaned.split(/[/\\]/).filter(Boolean);
  return parts.at(-1) || "Imported";
}

/**
 * Import many Git repos from a disk folder, optionally into one VORIX folder
 * from the start (new folder / existing / library root).
 */
export function DiscoverRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: DiscoverRepositoryDialogProps) {
  const showFeedback = useFeedbackStore((s) => s.show);
  const groupsQuery = useRepositoryGroupsQuery(workspaceId);
  const started = useRef(false);
  const [rootPath, setRootPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DiscoveryProgressEvent | null>(null);
  const [operationId, setOperationId] = useState<string | null>(null);
  const [destination, setDestination] = useState<DestinationMode>("new");
  const [newFolderName, setNewFolderName] = useState("");
  const [existingGroupId, setExistingGroupId] = useState<string | null>(null);

  const rootGroups = useMemo(
    () => (groupsQuery.data ?? []).filter((group) => group.parentGroupId == null),
    [groupsQuery.data],
  );

  useEffect(() => {
    if (!open || (!isTauriRuntime() && !isWebApiRuntime())) return;
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void listen<DiscoveryProgressEvent>(EVENTS.discoveryProgress, (event) => {
      setProgress(event.payload);
      setOperationId(event.payload.operationId);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [open]);

  useEffect(() => {
    if (!open) {
      started.current = false;
      setRootPath(null);
      setError(null);
      setProgress(null);
      setBusy(false);
      setPicking(false);
      setOperationId(null);
      setDestination("new");
      setNewFolderName("");
      setExistingGroupId(null);
      return;
    }
    if (!workspaceId) return;
    if (started.current) return;
    started.current = true;
    void pickFolder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, workspaceId]);

  const pickFolder = async () => {
    if (!workspaceId) {
      showFeedback("error", "Create a workspace first");
      onClose();
      return;
    }
    setPicking(true);
    setError(null);
    setProgress(null);
    try {
      const path = await nativeApi.selectDirectory(
        "Select a folder — VORIX will import every Git repo inside it",
      );
      if (!path) {
        onClose();
        return;
      }
      setRootPath(path);
      setNewFolderName(folderNameFromPath(path));
      setDestination("new");
      if (rootGroups[0]) setExistingGroupId(rootGroups[0].id);
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Could not open the folder picker.";
      setError(details);
      showFeedback("error", "Import failed", details);
    } finally {
      setPicking(false);
      started.current = false;
    }
  };

  const runImport = async () => {
    if (!workspaceId || !rootPath) return;
    if (destination === "new" && !newFolderName.trim()) {
      showFeedback("error", "Folder name required", "Enter a name for the VORIX folder.");
      return;
    }
    if (destination === "existing" && !existingGroupId) {
      showFeedback("error", "Choose a folder", "Pick an existing VORIX folder, or create a new one.");
      return;
    }

    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const result = await nativeApi.discoverRepositories({
        workspaceId,
        rootPath,
        maxDepth: DEFAULT_MAX_DEPTH,
        autoRegister: true,
        groupId: destination === "existing" ? existingGroupId : null,
        createGroupName: destination === "new" ? newFolderName.trim() : null,
      });
      const count = result.registeredIds.length;
      const found = result.discovered.length;
      await onComplete();
      onClose();
      if (count === 0 && found === 0) {
        showFeedback(
          "info",
          "No repositories found",
          `Nothing with a .git folder under ${rootPath}`,
        );
        return;
      }
      const where =
        destination === "root"
          ? "library root"
          : destination === "new"
            ? `folder “${newFolderName.trim()}”`
            : `folder “${rootGroups.find((g) => g.id === existingGroupId)?.name ?? "selected"}”`;
      showFeedback(
        "success",
        count === 1 ? "1 repository imported" : `${count} repositories imported`,
        found > count
          ? `${found} found · ${count} registered into ${where}`
          : `Added to ${where}`,
      );
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Could not import repositories from that folder.";
      setError(details);
      showFeedback("error", "Import failed", details);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (operationId) await nativeApi.cancelDiscovery(operationId);
    onClose();
  };

  const waitingForPath = picking || (open && !rootPath && !error);
  const readyToConfigure = Boolean(rootPath) && !busy;

  return (
    <Dialog
      open={open}
      title={
        busy
          ? "Importing repositories…"
          : readyToConfigure
            ? "Put imports in a folder"
            : "Import folder"
      }
      description={
        busy
          ? "Scanning for Git repositories and adding them to your library."
          : readyToConfigure
            ? "Choose where these repositories should live in VORIX before importing."
            : "Choose a parent folder on disk. Every Git repo inside it can be placed into one VORIX folder."
      }
      className="gm-import-dialog max-w-md"
      onClose={() => {
        if (busy) void cancel();
        else onClose();
      }}
      footer={
        error && !rootPath ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              onClick={() => {
                started.current = true;
                void pickFolder();
              }}
            >
              Choose another folder
            </Button>
          </>
        ) : readyToConfigure ? (
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setRootPath(null);
                void pickFolder();
              }}
            >
              Change disk folder
            </Button>
            <Button loading={busy} onClick={() => void runImport()}>
              Import into VORIX
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => void cancel()} disabled={!busy && !error}>
            {busy ? "Cancel scan" : "Close"}
          </Button>
        )
      }
    >
      <div className="space-y-3">
        {rootPath ? (
          <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 forge-mono text-[11px] text-[var(--color-text-muted)]">
            {rootPath}
          </p>
        ) : waitingForPath ? (
          <p className="text-xs text-[var(--color-text-subtle)]">
            Waiting for folder selection…
          </p>
        ) : null}

        {readyToConfigure ? (
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-subtle)]">
              VORIX destination
            </p>

            <DestinationOption
              active={destination === "new"}
              title="New folder"
              hint="Create one VORIX folder and put every imported repo inside it"
              onSelect={() => setDestination("new")}
            >
              {destination === "new" ? (
                <Input
                  autoFocus
                  label="Folder name"
                  value={newFolderName}
                  onChange={(event) => setNewFolderName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") void runImport();
                  }}
                />
              ) : null}
            </DestinationOption>

            <DestinationOption
              active={destination === "existing"}
              title="Existing folder"
              hint={
                rootGroups.length === 0
                  ? "No VORIX folders yet — create one above"
                  : "Add all imports into a folder you already have"
              }
              disabled={rootGroups.length === 0}
              onSelect={() => setDestination("existing")}
            >
              {destination === "existing" && rootGroups.length > 0 ? (
                <div className="gm-import-folder-list" role="listbox" aria-label="Existing folder">
                  {rootGroups.map((group) => {
                    const active = existingGroupId === group.id;
                    return (
                      <button
                        key={group.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={cn(
                          "gm-import-folder-row",
                          active && "gm-import-folder-row--active",
                        )}
                        onClick={() => setExistingGroupId(group.id)}
                      >
                        <span className="truncate text-xs font-medium">{group.name}</span>
                        {active ? (
                          <span className="text-[10px] font-semibold text-[var(--color-accent)]">
                            Selected
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </DestinationOption>

            <DestinationOption
              active={destination === "root"}
              title="Library root"
              hint="Import without a VORIX folder (organize later)"
              onSelect={() => setDestination("root")}
            />
          </div>
        ) : null}

        {busy && rootPath ? (
          <div className="space-y-1.5">
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-muted)]">
              <div
                className="h-full w-1/3 animate-pulse rounded-full"
                style={{ background: "var(--gradient-brand)" }}
              />
            </div>
            <p className="forge-mono text-[11px] text-[var(--color-text-subtle)]">
              {progress
                ? `Scanned ${progress.scanned} dirs · found ${progress.found}${
                    progress.currentPath ? ` · ${progress.currentPath}` : ""
                  }`
                : "Scanning for .git folders…"}
            </p>
          </div>
        ) : null}

        {error ? (
          <p className="text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}

function DestinationOption({
  active,
  title,
  hint,
  disabled,
  onSelect,
  children,
}: {
  active: boolean;
  title: string;
  hint: string;
  disabled?: boolean;
  onSelect: () => void;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-md)] border px-3 py-2.5 transition-colors",
        active
          ? "border-[color-mix(in_srgb,var(--color-accent)_40%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]"
          : "border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_70%,transparent)]",
        disabled && "opacity-50",
      )}
    >
      <button
        type="button"
        disabled={disabled}
        className="flex w-full items-start gap-2.5 text-start"
        onClick={onSelect}
      >
        <span
          className={cn(
            "mt-0.5 flex size-3.5 shrink-0 items-center justify-center rounded-full border",
            active
              ? "border-[var(--color-accent)] bg-[var(--color-accent)]"
              : "border-[var(--color-border-strong)]",
          )}
          aria-hidden
        >
          {active ? <span className="size-1.5 rounded-full bg-white" /> : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold text-[var(--color-text)]">{title}</span>
          <span className="mt-0.5 block text-[11px] leading-snug text-[var(--color-text-muted)]">
            {hint}
          </span>
        </span>
      </button>
      {children ? <div className="mt-2 ps-6">{children}</div> : null}
    </div>
  );
}
