import { useEffect, useRef, useState } from "react";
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

export function AddRepositoryHost() {
  const open = useUiStore((s) => s.addRepositoryOpen);
  const action = useUiStore((s) => s.addRepositoryAction);
  const close = useUiStore((s) => s.closeAddRepository);
  const openAddRepository = useUiStore((s) => s.openAddRepository);
  const activeWorkspaceId = useUiStore((s) => s.activeWorkspaceId);
  const openRepository = useUiStore((s) => s.openRepository);
  const setView = useUiStore((s) => s.setView);
  const workspacesQuery = useWorkspacesQuery();
  const workspaceId = activeWorkspaceId ?? workspacesQuery.data?.[0]?.id ?? null;
  const queryClient = useQueryClient();
  const showFeedback = useFeedbackStore((s) => s.show);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const registerStarted = useRef(false);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.repositoryGroups(workspaceId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.recent }),
    ]);
  };

  const openRepositoryAtPath = async (path: string, successTitle: string) => {
    await invalidate();
    const repos = await nativeApi.listRepositories(workspaceId);
    const repo =
      repos.find((entry) => entry.path === path) ??
      repos.find(
        (entry) => entry.path.replace(/\/$/, "") === path.replace(/\/$/, ""),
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
      showFeedback(
        "error",
        "Create a workspace first",
        "Choose a folder on the welcome screen, then open a repository.",
      );
      close();
      setView("welcome");
      registerStarted.current = false;
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const path = await nativeApi.selectDirectory("Select a Git repository folder");
      if (!path) {
        close();
        return;
      }
      try {
        const repo = await nativeApi.registerRepository({ path, workspaceId });
        await nativeApi.markRepositoryOpened(repo.id);
        await invalidate();
        close();
        openRepository(repo.id);
        showFeedback("success", "Repository opened");
        return;
      } catch (registerErr) {
        // Folder is not a single repo — import every Git repo under it into one VORIX folder.
        const folderName =
          path.replace(/[\\/]+$/, "").split(/[/\\]/).filter(Boolean).at(-1) || "Imported";
        const result = await nativeApi.discoverRepositories({
          workspaceId,
          rootPath: path,
          maxDepth: 8,
          autoRegister: true,
          createGroupName: folderName,
        });
        await invalidate();
        close();
        const count = result.registeredIds.length;
        if (count === 0) {
          const details =
            registerErr instanceof InvokeError
              ? (registerErr.appError.details ?? registerErr.message)
              : "Not a Git repository, and no nested repos were found.";
          setError(details);
          showFeedback("error", "Could not open repository", details);
          return;
        }
        showFeedback(
          "success",
          count === 1 ? "1 repository imported" : `${count} repositories imported`,
          `Grouped under VORIX folder “${folderName}”`,
        );
        setView("dashboard");
      }
    } catch (err) {
      const details =
        err instanceof InvokeError
          ? (err.appError.details ?? err.message)
          : "Failed to open repository.";
      setError(details);
      showFeedback("error", "Could not open repository", details);
    } finally {
      setBusy(false);
      registerStarted.current = false;
    }
  };

  useEffect(() => {
    if (!open) {
      registerStarted.current = false;
      setError(null);
      setBusy(false);
      return;
    }
    if (action !== "register") return;
    if (registerStarted.current) return;
    registerStarted.current = true;
    void registerExisting();
    // Intentionally run once per open/register; registerExisting closes over latest workspaceId.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, action, workspaceId]);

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

  if (!error && busy) {
    return (
      <Dialog
        open
        title="Open repository"
        description="Select a folder in the system dialog…"
        onClose={close}
      >
        <p className="text-xs text-[var(--color-text-subtle)]">
          Waiting for folder selection…
        </p>
      </Dialog>
    );
  }

  if (!error) return null;

  return (
    <Dialog
      open
      title="Could not open repository"
      description="Pick another folder, or try a different add method."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            loading={busy}
            onClick={() => {
              registerStarted.current = true;
              void registerExisting();
            }}
          >
            Choose folder
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        <p className="text-xs text-[var(--color-danger)]" role="alert">
          {error}
        </p>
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
          Import folder (all repos inside)
        </Button>
      </div>
    </Dialog>
  );
}
