import { useEffect, useRef, useState } from "react";
import { EVENTS } from "@gitmanager/git-contracts";
import type { DiscoveryProgressEvent } from "@gitmanager/shared-types";
import { Button, Dialog } from "@gitmanager/ui";
import { listen } from "@tauri-apps/api/event";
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

/**
 * One-shot folder import: pick a system directory, scan for Git repos,
 * and register them all into the workspace.
 */
export function DiscoverRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: DiscoverRepositoryDialogProps) {
  const showFeedback = useFeedbackStore((s) => s.show);
  const started = useRef(false);
  const [rootPath, setRootPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DiscoveryProgressEvent | null>(null);
  const [operationId, setOperationId] = useState<string | null>(null);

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
      setOperationId(null);
      return;
    }
    if (!workspaceId) return;
    if (started.current) return;
    started.current = true;
    void importFolder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, workspaceId]);

  const importFolder = async () => {
    if (!workspaceId) {
      showFeedback("error", "Create a workspace first");
      onClose();
      return;
    }
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      const path = await nativeApi.selectDirectory(
        "Select a folder — Helix will import every Git repo inside it",
      );
      if (!path) {
        onClose();
        return;
      }
      setRootPath(path);
      const result = await nativeApi.discoverRepositories({
        workspaceId,
        rootPath: path,
        maxDepth: DEFAULT_MAX_DEPTH,
        autoRegister: true,
      });
      const count = result.registeredIds.length;
      const found = result.discovered.length;
      await onComplete();
      onClose();
      if (count === 0 && found === 0) {
        showFeedback(
          "info",
          "No repositories found",
          `Nothing with a .git folder under ${path}`,
        );
        return;
      }
      showFeedback(
        "success",
        count === 1 ? "1 repository imported" : `${count} repositories imported`,
        found > count
          ? `${found} found · ${count} newly registered (others may already be in the library)`
          : path,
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
      started.current = false;
    }
  };

  const cancel = async () => {
    if (operationId) await nativeApi.cancelDiscovery(operationId);
    onClose();
  };

  return (
    <Dialog
      open={open}
      title={busy ? "Importing repositories…" : "Import folder"}
      description={
        busy
          ? "Scanning the selected folder for Git repositories and adding them to your library."
          : "Choose a parent folder on disk. Every Git repo inside it will be registered automatically."
      }
      onClose={() => {
        if (busy) void cancel();
        else onClose();
      }}
      footer={
        error ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              onClick={() => {
                started.current = true;
                void importFolder();
              }}
            >
              Choose another folder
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
        ) : busy ? (
          <p className="text-xs text-[var(--color-text-subtle)]">
            Waiting for folder selection…
          </p>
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
