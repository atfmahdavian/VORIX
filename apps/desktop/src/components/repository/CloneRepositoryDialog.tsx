import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";

export interface CloneRepositoryDialogProps {
  open: boolean;
  workspaceId: string | null;
  onClose: () => void;
  onComplete: (path: string) => void;
}

function repoNameFromUrl(url: string): string {
  const cleaned = url
    .trim()
    .replace(/[\\/]+$/, "")
    .replace(/\.git$/i, "");
  if (!cleaned) return "repository";
  const parts = cleaned.split(/[/:]/).filter(Boolean);
  const name = parts.at(-1) ?? "repository";
  return name.replace(/[<>:"|?*\u0000-\u001f]/g, "-") || "repository";
}

function joinPath(parent: string, name: string): string {
  const base = parent.replace(/[\\/]+$/, "");
  const sep = parent.includes("\\") && !parent.includes("/") ? "\\" : "/";
  return `${base}${sep}${name}`;
}

export function CloneRepositoryDialog({
  open,
  workspaceId,
  onClose,
  onComplete,
}: CloneRepositoryDialogProps) {
  const { t } = useTranslation();
  const [sourceUrl, setSourceUrl] = useState("");
  const [parentPath, setParentPath] = useState("");
  const [folderName, setFolderName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestedName = useMemo(() => repoNameFromUrl(sourceUrl), [sourceUrl]);
  const effectiveName = (nameTouched ? folderName : folderName || suggestedName).trim();
  const targetPath =
    parentPath.trim() && effectiveName ? joinPath(parentPath.trim(), effectiveName) : "";

  const pickParent = async () => {
    setError(null);
    const path = await nativeApi.selectDirectory(t("clone.pickParent"));
    if (path) setParentPath(path);
  };

  const run = async () => {
    if (!workspaceId) {
      setError(t("workspace.noRepo"));
      return;
    }
    if (!sourceUrl.trim()) {
      setError(t("clone.needUrl"));
      return;
    }
    if (!parentPath.trim()) {
      setError(t("clone.needParent"));
      return;
    }
    if (!effectiveName) {
      setError(t("clone.needName"));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const result = await nativeApi.cloneRepository({
        workspaceId,
        sourceUrl: sourceUrl.trim(),
        targetPath,
        register: true,
      });
      onComplete(result.path);
      onClose();
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : t("clone.cloning"),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={t("clone.title")}
      description={t("clone.parentHint")}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={() => void run()} loading={busy} disabled={busy}>
            {busy ? t("clone.cloning") : t("clone.cloneAction")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            {t("clone.sourceUrl")}
          </label>
          <Input
            className="mt-1"
            value={sourceUrl}
            onChange={(e) => {
              setSourceUrl(e.target.value);
              setError(null);
              if (!nameTouched) setFolderName("");
            }}
            placeholder={t("clone.sourcePlaceholder")}
            autoFocus
            onKeyDown={(event) => {
              if (event.key === "Enter") void run();
            }}
          />
        </div>

        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            {t("clone.parentFolder")}
          </label>
          <div className="mt-1 flex gap-2">
            <Input
              value={parentPath}
              onChange={(e) => {
                setParentPath(e.target.value);
                setError(null);
              }}
              placeholder={t("clone.pickParent")}
            />
            <Button variant="secondary" disabled={busy} onClick={() => void pickParent()}>
              {t("common.browse")}
            </Button>
          </div>
          <p className="mt-1 text-[11px] text-[var(--color-text-subtle)]">
            {t("clone.parentHint")}
          </p>
        </div>

        <div>
          <label className="text-xs font-medium text-[var(--color-text-muted)]">
            {t("clone.folderName")}
          </label>
          <Input
            className="mt-1"
            value={nameTouched ? folderName : folderName || suggestedName}
            onChange={(e) => {
              setNameTouched(true);
              setFolderName(e.target.value);
              setError(null);
            }}
            placeholder="repository"
            onKeyDown={(event) => {
              if (event.key === "Enter") void run();
            }}
          />
          <p className="mt-1 text-[11px] text-[var(--color-text-subtle)]">
            {t("clone.folderHint")}
          </p>
        </div>

        {targetPath ? (
          <p className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2 forge-mono text-[11px] text-[var(--color-text-muted)]">
            {t("clone.finalPath")}: {targetPath}
          </p>
        ) : (
          <p className="text-[11px] text-[var(--color-text-subtle)]">
            {t("clone.parentHint")}
          </p>
        )}

        {error ? (
          <p className="text-sm text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
