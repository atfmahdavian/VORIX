import { useState } from "react";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";

export interface InitRepositoryDialogProps {
  open: boolean;
  workspaceId: string | null;
  onClose: () => void;
  onComplete: (path: string) => void;
}

export function InitRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: InitRepositoryDialogProps) {
  const [path, setPath] = useState("");
  const [bare, setBare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickPath = async () => {
    const selected = await nativeApi.selectDirectory();
    if (selected) setPath(selected);
  };

  const run = async () => {
    if (!workspaceId || !path.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await nativeApi.initRepository({
        workspaceId,
        path: path.trim(),
        bare,
        register: true,
      });
      onComplete(result.path);
      onClose();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Init failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title="Initialize repository"
      description="Create a new Git repository at a local path. Non-empty directories are rejected by Git."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void run()} loading={busy} disabled={!workspaceId}>
            Initialize
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            Directory
          </label>
          <div className="mt-1 flex gap-2">
            <Input value={path} onChange={(e) => setPath(e.target.value)} />
            <Button variant="secondary" onClick={() => void pickPath()}>
              Browse
            </Button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
          <input type="checkbox" checked={bare} onChange={(e) => setBare(e.target.checked)} />
          Bare repository
        </label>
        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}