import { useState } from "react";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";

export interface CloneRepositoryDialogProps {
  open: boolean;
  workspaceId: string | null;
  onClose: () => void;
  onComplete: (path: string) => void;
}

export function CloneRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: CloneRepositoryDialogProps) {
  const [sourceUrl, setSourceUrl] = useState("");
  const [targetPath, setTargetPath] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickTarget = async () => {
    const path = await nativeApi.selectDirectory();
    if (path) setTargetPath(path);
  };

  const run = async () => {
    if (!workspaceId || !sourceUrl.trim() || !targetPath.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await nativeApi.cloneRepository({
        workspaceId,
        sourceUrl: sourceUrl.trim(),
        targetPath: targetPath.trim(),
        register: true,
      });
      onComplete(result.path);
      onClose();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Clone failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title="Clone repository"
      description="Clone a remote URL into a local directory and register it with the workspace."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void run()} loading={busy} disabled={!workspaceId}>
            Clone
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            Source URL
          </label>
          <Input
            className="mt-1"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://github.com/org/repo.git"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            Destination directory
          </label>
          <div className="mt-1 flex gap-2">
            <Input value={targetPath} onChange={(e) => setTargetPath(e.target.value)} />
            <Button variant="secondary" onClick={() => void pickTarget()}>
              Browse
            </Button>
          </div>
        </div>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}