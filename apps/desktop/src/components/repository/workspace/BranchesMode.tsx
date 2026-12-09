import { useState } from "react";
import type { CleanupBranch, GitBranch, GitWorktree } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState, Table } from "@gitmanager/ui";

export interface BranchesModeProps {
  loading: boolean;
  branches: GitBranch[];
  worktrees?: GitWorktree[];
  cleanupBranches?: CleanupBranch[];
  currentBranch?: string | null;
  upstream?: string | null;
  busy?: boolean;
  onCheckout: (name: string) => void;
  onCreate: (name: string, checkout: boolean) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
  onMerge: (source: string, ffOnly: boolean) => void;
  onRebase: (onto?: string | null) => void;
  onRefreshWorktrees?: () => void;
  onRefreshCleanup?: () => void;
  onAddWorktree?: (input: {
    path: string;
    branch: string;
    createBranch: boolean;
  }) => void;
  onRemoveWorktree?: (path: string) => void;
}

export function BranchesMode({
  loading,
  branches,
  worktrees = [],
  cleanupBranches = [],
  currentBranch,
  upstream,
  busy,
  onCheckout,
  onCreate,
  onRename,
  onDelete,
  onMerge,
  onRebase,
  onRefreshWorktrees,
  onRefreshCleanup,
  onAddWorktree,
  onRemoveWorktree,
}: BranchesModeProps) {
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<string | null>(null);
  const [mergeSource, setMergeSource] = useState("");
  const [mergeFfOnly, setMergeFfOnly] = useState(false);
  const [rebaseOnto, setRebaseOnto] = useState("");
  const [wtPath, setWtPath] = useState("");
  const [wtBranch, setWtBranch] = useState("");
  const [wtCreate, setWtCreate] = useState(true);

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading branches…" />
      </section>
    );
  }

  const local = branches.filter((b) => !b.isRemote);
  const remote = branches.filter((b) => b.isRemote);

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Input
          placeholder="New branch name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <Button
          disabled={busy}
          onClick={() => {
            if (!newName.trim()) return;
            onCreate(newName.trim(), true);
            setNewName("");
          }}
        >
          Create and checkout
        </Button>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <p className="text-xs font-semibold text-[var(--color-text)]">
          Merge into {currentBranch ?? "current branch"}
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
          Bring another branch into HEAD. Conflicts stay in Changes for Ours/Theirs.
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1 text-[11px] text-[var(--color-text-muted)]">
            Source branch
            <select
              className="mt-1 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-2 text-sm text-[var(--color-text)]"
              value={mergeSource}
              onChange={(e) => setMergeSource(e.target.value)}
            >
              <option value="">Select…</option>
              {local
                .filter((b) => b.name !== currentBranch)
                .map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2 text-xs text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={mergeFfOnly}
              onChange={(e) => setMergeFfOnly(e.target.checked)}
            />
            Fast-forward only
          </label>
          <Button
            disabled={busy || !mergeSource}
            onClick={() => {
              if (!mergeSource) return;
              onMerge(mergeSource, mergeFfOnly);
            }}
          >
            Merge
          </Button>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <p className="text-xs font-semibold text-[var(--color-text)]">
          Rebase onto upstream
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
          Replay {currentBranch ?? "current branch"} onto{" "}
          {upstream ?? "@{upstream}"} (or another ref). Conflicts stay in Changes.
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1 text-[11px] text-[var(--color-text-muted)]">
            Onto (optional)
            <select
              className="mt-1 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-2 text-sm text-[var(--color-text)]"
              value={rebaseOnto}
              onChange={(e) => setRebaseOnto(e.target.value)}
            >
              <option value="">
                {upstream ? `Upstream (${upstream})` : "Tracked upstream"}
              </option>
              {local
                .filter((b) => b.name !== currentBranch)
                .map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              {remote.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={busy}
            onClick={() => onRebase(rebaseOnto.trim() || null)}
          >
            Rebase
          </Button>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text)]">
              Branch cleanup
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
              Merged into HEAD or upstream deleted — safe candidates only (not
              main/master).
            </p>
          </div>
          {onRefreshCleanup ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onRefreshCleanup}
            >
              Scan
            </Button>
          ) : null}
        </div>
        {cleanupBranches.length === 0 ? (
          <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
            No cleanup candidates.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {cleanupBranches.map((branch) => (
              <li
                key={branch.name}
                className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
              >
                <div className="min-w-0">
                  <p className="truncate forge-mono text-[var(--color-text)]">
                    {branch.name}
                  </p>
                  <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                    {branch.reason}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => onDelete(branch.name)}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {onAddWorktree ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--color-text)]">Worktrees</p>
              <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
                Extra working directories linked to this repository.
              </p>
            </div>
            {onRefreshWorktrees ? (
              <Button size="sm" variant="secondary" disabled={busy} onClick={onRefreshWorktrees}>
                Refresh
              </Button>
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="min-w-[12rem] flex-1 text-[11px] text-[var(--color-text-muted)]">
              Path
              <Input
                className="mt-1"
                value={wtPath}
                onChange={(e) => setWtPath(e.target.value)}
                placeholder="../repo-hotfix"
              />
            </label>
            <label className="min-w-[10rem] flex-1 text-[11px] text-[var(--color-text-muted)]">
              Branch
              <Input
                className="mt-1"
                value={wtBranch}
                onChange={(e) => setWtBranch(e.target.value)}
                placeholder="hotfix"
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-xs text-[var(--color-text-muted)]">
              <input
                type="checkbox"
                checked={wtCreate}
                onChange={(e) => setWtCreate(e.target.checked)}
              />
              Create branch
            </label>
            <Button
              disabled={busy || !wtPath.trim() || !wtBranch.trim()}
              onClick={() => {
                onAddWorktree({
                  path: wtPath.trim(),
                  branch: wtBranch.trim(),
                  createBranch: wtCreate,
                });
                setWtPath("");
                setWtBranch("");
              }}
            >
              Add worktree
            </Button>
          </div>
          {worktrees.length === 0 ? (
            <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
              Only the main worktree is linked.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
              {worktrees.map((wt, index) => (
                <li
                  key={wt.path}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
                >
                  <div className="min-w-0">
                    <p className="truncate forge-mono text-[var(--color-text)]">{wt.path}</p>
                    <p className="truncate text-[11px] text-[var(--color-text-muted)]">
                      {wt.branch ?? (wt.isDetached ? "detached" : "—")}
                      {wt.head ? ` · ${wt.head.slice(0, 7)}` : ""}
                      {index === 0 ? " · main" : ""}
                    </p>
                  </div>
                  {onRemoveWorktree && index > 0 ? (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={() => onRemoveWorktree(wt.path)}
                    >
                      Remove
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      <BranchTable
        title="Local"
        branches={local}
        currentBranch={currentBranch}
        onCheckout={onCheckout}
        onRename={(name) => {
          setRenameTarget(name);
          setRenameValue(name);
        }}
        onDelete={setDeleteTarget}
      />
      <BranchTable
        title="Remote"
        branches={remote}
        currentBranch={currentBranch}
        onCheckout={setCheckoutTarget}
        onRename={() => undefined}
        onDelete={() => undefined}
        remoteMode
      />
      <Dialog
        open={Boolean(renameTarget)}
        title="Rename branch"
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (renameTarget && renameValue.trim()) {
                  onRename(renameTarget, renameValue.trim());
                  setRenameTarget(null);
                }
              }}
            >
              Rename
            </Button>
          </>
        }
      >
        <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
      </Dialog>
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete branch?"
        description={
          deleteTarget
            ? `Delete local branch ${deleteTarget}. This uses a safe delete and fails if the branch is unmerged.`
            : undefined
        }
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) onDelete(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              Delete
            </Button>
          </>
        }
      />
      <Dialog
        open={Boolean(checkoutTarget)}
        title="Check out remote branch?"
        description={
          checkoutTarget
            ? `Create or switch to a local branch that tracks ${checkoutTarget}.`
            : undefined
        }
        onClose={() => setCheckoutTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCheckoutTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (checkoutTarget) onCheckout(checkoutTarget);
                setCheckoutTarget(null);
              }}
            >
              Check out
            </Button>
          </>
        }
      />
    </section>
  );
}

function BranchTable({
  title,
  branches,
  currentBranch,
  onCheckout,
  onRename,
  onDelete,
  remoteMode,
}: {
  title: string;
  branches: GitBranch[];
  currentBranch?: string | null;
  onCheckout: (name: string) => void;
  onRename: (name: string) => void;
  onDelete: (name: string) => void;
  remoteMode?: boolean;
}) {
  return (
    <Table
      rows={branches}
      rowKey={(row) => row.name}
      empty={<EmptyState title={`No ${title.toLowerCase()} branches`} description="" />}
      columns={[
        {
          id: "name",
          header: title,
          cell: (row) => (
            <span className="forge-mono text-xs">
              {row.name}
              {row.isCurrent ? " · current" : ""}
            </span>
          ),
        },
        {
          id: "actions",
          header: "",
          cell: (row) => (
            <div className="flex justify-end gap-1">
              {!row.isCurrent ? (
                <Button size="sm" variant="ghost" onClick={() => onCheckout(row.name)}>
                  Checkout
                </Button>
              ) : null}
              {!remoteMode ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => onRename(row.name)}>
                    Rename
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={row.isCurrent || row.name === currentBranch}
                    onClick={() => {
                      if (row.isCurrent || row.name === currentBranch) return;
                      onDelete(row.name);
                    }}
                  >
                    Delete
                  </Button>
                </>
              ) : null}
            </div>
          ),
        },
      ]}
    />
  );
}