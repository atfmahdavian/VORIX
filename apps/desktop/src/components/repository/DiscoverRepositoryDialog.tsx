import { useEffect, useState } from "react";
import { EVENTS } from "@gitmanager/git-contracts";
import type { DiscoveredRepository, DiscoveryProgressEvent } from "@gitmanager/shared-types";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { useQueryClient } from "@tanstack/react-query";
import { listen } from "@tauri-apps/api/event";
import { queryKeys } from "@/hooks/queries";
import { InvokeError, isTauriRuntime } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";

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
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);
  const [rootPath, setRootPath] = useState("");
  const [maxDepth, setMaxDepth] = useState("6");
  const [autoRegister, setAutoRegister] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DiscoveryProgressEvent | null>(null);
  const [operationId, setOperationId] = useState<string | null>(null);
  const [discovered, setDiscovered] = useState<DiscoveredRepository[]>([]);
  const [registeringPath, setRegisteringPath] = useState<string | null>(null);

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

  useEffect(() => {
    if (!open) {
      setDiscovered([]);
      setError(null);
      setProgress(null);
    }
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
    setDiscovered([]);
    try {
      const result = await nativeApi.discoverRepositories({
        workspaceId,
        rootPath: rootPath.trim(),
        maxDepth: Number.parseInt(maxDepth, 10) || 6,
        autoRegister,
      });
      if (autoRegister) {
        showFeedback(
          "success",
          "Discovery complete",
          `${result.registeredIds.length} repositor${result.registeredIds.length === 1 ? "y" : "ies"} registered`,
        );
        onComplete();
        onClose();
        return;
      }
      setDiscovered(result.discovered);
      if (result.discovered.length === 0) {
        showFeedback("info", "No repositories found");
      }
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

  const registerDiscovered = async (path: string) => {
    if (!workspaceId) return;
    setRegisteringPath(path);
    setError(null);
    try {
      await nativeApi.registerRepository({ path, workspaceId });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.repositories(workspaceId),
      });
      setDiscovered((prev) => prev.filter((entry) => entry.path !== path));
      showFeedback("success", "Repository registered");
      onComplete();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Registration failed.",
      );
    } finally {
      setRegisteringPath(null);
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
          <p className="forge-mono text-xs text-[var(--color-text-subtle)]">
            Scanned {progress.scanned} dirs · found {progress.found}
            {progress.currentPath ? ` · ${progress.currentPath}` : ""}
          </p>
        ) : null}
        {discovered.length > 0 ? (
          <ul className="max-h-48 divide-y divide-[var(--color-border)] overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)] forge-scroll">
            {discovered.map((entry) => (
              <li
                key={entry.path}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate forge-mono text-[11px]">{entry.path}</p>
                  <p className="text-[11px] text-[var(--color-text-subtle)]">
                    {entry.isBare ? "bare" : "worktree"}
                  </p>
                </div>
                <Button
                  size="sm"
                  loading={registeringPath === entry.path}
                  onClick={() => void registerDiscovered(entry.path)}
                >
                  Register
                </Button>
              </li>
            ))}
          </ul>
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