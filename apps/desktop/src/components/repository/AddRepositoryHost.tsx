import { useQueryClient } from "@tanstack/react-query";
import { Button, Dialog } from "@gitmanager/ui";
import { CloneRepositoryDialog } from "@/components/repository/CloneRepositoryDialog";
import { DiscoverRepositoryDialog } from "@/components/repository/DiscoverRepositoryDialog";
import { InitRepositoryDialog } from "@/components/repository/InitRepositoryDialog";
import { queryKeys, useWorkspacesQuery } from "@/hooks/queries";
import { InvokeError } from "@/lib/invoke";
import { nativeApi } from "@/services/native";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useUiStore } from "@/stores/ui-store";
import { useState } from "react";

export function AddRepositoryHost() {
  const open = useUiStore((s) => s.addRepositoryOpen);
  const action = useUiStore((s) => s.addRepositoryAction);
  const close = useUiStore((s) => s.closeAddRepository);
  const openAddRepository = useUiStore((s) => s.openAddRepository);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const openRepository = useUiStore((s) => s.openRepository);
  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.recent }),
    ]);
  };

  const openRepositoryAtPath = async (path: string, successTitle: string) => {
    await invalidate();
    const repos = await nativeApi.listRepositories(workspaceId);
    const repo =
      repos.find((entry) => entry.path === path) ??
      repos.find(
        (entry) =>
          entry.path.replace(/\/$/, "") === path.replace(/\/$/, ""),
      ) ??
      null;
    close();
    if (repo) {
      await nativeApi.markRepositoryOpened(repo.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.recent });
      openRepository(repo.id);
      showFeedback("success", successTitle);
      return;
    }
    showFeedback("success", successTitle);
  };

  const registerExisting = async () => {
    if (!workspaceId) {
      setError("Create a workspace before registering repositories.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const path = await nativeApi.selectDirectory();
      if (!path) return;
      const repo = await nativeApi.registerRepository({ path, workspaceId });
      await nativeApi.markRepositoryOpened(repo.id);
      await invalidate();
      close();
      openRepository(repo.id);
      showFeedback("success", "Repository registered");
    } catch (err) {
      setError(
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Failed to register repository.",
      );
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  if (action === "clone") {
    return (
      <CloneRepositoryDialog
        open
        workspaceId={workspaceId}
        onClose={close}
        onComplete={(path) => {
          void openRepositoryAtPath(path, "Repository cloned");
        }}
      />
    );
  }

  if (action === "init") {
    return (
      <InitRepositoryDialog
        open
        workspaceId={workspaceId}
        onClose={close}
        onComplete={(path) => {
          void openRepositoryAtPath(path, "Repository initialized");
        }}
      />
    );
  }

  if (action === "discover") {
    return (
      <DiscoverRepositoryDialog
        open
        workspaceId={workspaceId}
        onClose={close}
        onComplete={() => {
          void invalidate();
        }}
      />
    );
  }

  return (
    <Dialog
      open
      title="Add repository"
      description="Open an existing local repository, or choose another method."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button loading={busy} disabled={!workspaceId} onClick={() => void registerExisting()}>
            Choose directory
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <Button
          className="w-full justify-start"
          variant="secondary"
          onClick={() => openAddRepository("clone")}
        >
          Clone repository
        </Button>
        <Button
          className="w-full justify-start"
          variant="secondary"
          onClick={() => openAddRepository("init")}
        >
          Initialize new repository
        </Button>
        <Button
          className="w-full justify-start"
          variant="secondary"
          onClick={() => openAddRepository("discover")}
        >
          Discover repositories
        </Button>
        {error ? (
          <p className="text-xs text-[var(--color-danger)]" role="alert">
            {error}
          </p>
        ) : null}
        {!workspaceId ? (
          <p className="text-xs text-[var(--color-warning)]">
            Create a workspace first from the welcome flow.
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}