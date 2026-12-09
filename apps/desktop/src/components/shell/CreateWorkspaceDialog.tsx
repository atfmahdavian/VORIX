import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog, Input } from "@gitmanager/ui";
import { queryKeys } from "@/hooks/queries";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";

/**
 * Create a workspace from anywhere. A workspace is only a named group of
 * repositories, so a name is enough. Nothing on disk is touched.
 */
export function CreateWorkspaceDialog() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.createWorkspaceOpen);
  const setOpen = useUiStore((s) => s.setCreateWorkspaceOpen);
  const setActiveWorkspaceId = useUiStore((s) => s.setActiveWorkspaceId);
  const setView = useUiStore((s) => s.setView);
  const showFeedback = useFeedbackStore((s) => s.show);
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) return;
    setName("");
    setError(null);
  }, [open]);

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const workspace = await nativeApi.createWorkspace({ name: trimmed });
      // Remember the choice, so the app opens it after a restart.
      await nativeApi.updateSettings({ defaultWorkspaceId: workspace.id });
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces });
      await queryClient.invalidateQueries({ queryKey: queryKeys.settings });
      setActiveWorkspaceId(workspace.id);
      setView("dashboard");
      showFeedback(
        "success",
        t("workspaceCreated", { defaultValue: "Workspace created" }),
        workspace.name,
      );
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : t("welcome.createFailed", {
              defaultValue: "Could not create the workspace.",
            }),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={t("newWorkspace", { defaultValue: "New workspace" })}
      description={t("newWorkspaceBody", {
        defaultValue:
          "A workspace is a named group of repositories. Add repositories to it after you create it.",
      })}
      className="max-w-md"
      onClose={() => {
        if (!busy) setOpen(false);
      }}
      footer={
        <>
          <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} disabled={!name.trim()} onClick={() => void create()}>
            {t("welcome.createWorkspace", { defaultValue: "Create workspace" })}
          </Button>
        </>
      }
    >
      <Input
        label={t("common.name", { defaultValue: "Name" })}
        value={name}
        autoFocus
        placeholder="Backend"
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") void create();
        }}
      />
      {error ? (
        <p className="mt-2 text-[11px] text-[var(--color-danger)]" role="alert">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
