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
    const selected = await nativeApi.selectDirectory("Choose the project folder");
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
        err instanceof InvokeError ? (err.appError.details ?? err.message) : "Init failed.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title="Start a repository here"
      description="VORIX runs git init in this folder and adds it to the workspace. Files that are already inside stay where they are."
      className="max-w-lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void run()} loading={busy} disabled={!workspaceId || !path.trim()}>
            Initialize
          </Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">Folder</label>
          <div className="mt-1 flex gap-2">
            <Input
              value={path}
              placeholder="/Users/you/project"
              onChange={(e) => setPath(e.target.value)}
            />
            <Button variant="secondary" onClick={() => void pickPath()}>
              Browse
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
            Choose the folder that holds the project files. A folder that is not empty is fine. The
            dialog stops only if the folder already has a <code>.git</code> directory.
          </p>
        </div>

        <label className="flex items-start gap-2 text-sm text-[var(--color-text-muted)]">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={bare}
            onChange={(e) => setBare(e.target.checked)}
          />
          <span>
            Bare repository
            <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--color-text-subtle)]">
              No working files, history only. Use it to keep a copy on a server. It needs an empty
              folder. Most projects do not need this.
            </span>
          </span>
        </label>

        {error ? (
          <p
            className="rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_35%,var(--color-border))] bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] px-2.5 py-2 text-[12px] leading-relaxed text-[var(--color-danger)]"
            role="alert"
          >
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
