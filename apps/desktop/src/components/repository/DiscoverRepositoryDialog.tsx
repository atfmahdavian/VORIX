import { useEffect, useState } from "react";
import { EVENTS } from "@gitmanager/git-contracts";
import type { DiscoveryProgressEvent } from "@gitmanager/shared-types";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { listen } from "@tauri-apps/api/event";
import { InvokeError, isTauriRuntime } from "@/lib/invoke";
import { nativeApi } from "@/services/native";

export interface DiscoverRepositoryDialogProps {
  open: boolean;
  workspaceId: string | null;
  onClose: () => void;
  onComplete: () => void;
}

export function DiscoverRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: DiscoverRepositoryDialogProps) {
  const [rootPath, setRootPath] = useState("");
  const [maxDepth, setMaxDepth] = useState("6");
  const [autoRegister, setAutoRegister] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DiscoveryProgressEvent | null>(null);
  const [operationId, setOperationId] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    void listen<DiscoveryProgressEvent>(EVENTS.discoveryProgress, (event) => {
      setProgress(event.payload);
      setOperationId(event.payload.operationId);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, [open]);

  const pickRoot = async () => {
    const path = await nativeApi.selectDirectory();
    if (path) setRootPath(path);
  };

  const run = async () => {
    if (!workspaceId || !rootPath.trim()) return;
    setBusy(true);
    setError(null);
    setProgress(null);
    try {
      await nativeApi.discoverRepositories({
        workspaceId,
        rootPath: rootPath.trim(),
        maxDepth: Number.parseInt(maxDepth, 10) || 6,
        autoRegister,
      });
      onComplete();
      onClose();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Discovery failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (operationId) await nativeApi.cancelDiscovery(operationId);
  };

  return (
    <Dialog
      open={open}
      title="Discover repositories"
      description="Scan a directory tree for Git repositories under the active workspace."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={() => void cancel()} disabled={!busy}>
            Cancel scan
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button onClick={() => void run()} loading={busy} disabled={!workspaceId}>
            Discover
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            Root directory
          </label>
          <div className="mt-1 flex gap-2">
            <Input value={rootPath} onChange={(e) => setRootPath(e.target.value)} />
            <Button variant="secondary" onClick={() => void pickRoot()}>
              Browse
            </Button>
          </div>
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            Max depth
          </label>
          <Input
            className="mt-1 max-w-[8rem]"
            value={maxDepth}
            onChange={(e) => setMaxDepth(e.target.value)}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
          <input
            type="checkbox"
            checked={autoRegister}
            onChange={(e) => setAutoRegister(e.target.checked)}
          />
          Automatically register discovered repositories
        </label>
        {progress ? (
          <p className="font-mono text-xs text-[var(--color-text-subtle)]">
            Scanned {progress.scanned} dirs · found {progress.found}
            {progress.currentPath ? ` · ${progress.currentPath}` : ""}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}