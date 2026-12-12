import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
        <LoadingState label={t("branches.loading")} />
      </section>
    );
  }

  const local = branches.filter((b) => !b.isRemote);
  const remote = branches.filter((b) => b.isRemote);
  const headLabel = currentBranch ?? t("branches.currentBranchLabel");

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-wrap items-end gap-2">
        <Input
          placeholder={t("branches.newName")}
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
          {t("branches.createAndCheckout")}
        </Button>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <p className="text-xs font-semibold text-[var(--color-text)]">
          {t("branches.mergeTitle", { branch: headLabel })}
        </p>
        <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
          {t("branches.mergeDesc")}
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1 text-micro text-[var(--color-text-muted)]">
            {t("branches.sourceBranch")}
            <select
              className="gm-field mt-1 w-full text-sm"
              value={mergeSource}
              onChange={(e) => setMergeSource(e.target.value)}
            >
              <option value="">{t("branches.selectBranch")}</option>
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
            {t("branches.ffOnly")}
          </label>
          <Button
            disabled={busy || !mergeSource}
            onClick={() => {
              if (!mergeSource) return;
              onMerge(mergeSource, mergeFfOnly);
            }}
          >
            {t("branches.merge")}
          </Button>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <p className="text-xs font-semibold text-[var(--color-text)]">
          {t("branches.rebaseTitle")}
        </p>
        <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
          {t("branches.rebaseDesc", {
            branch: headLabel,
            upstream: upstream ?? "@{upstream}",
          })}
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="min-w-[12rem] flex-1 text-micro text-[var(--color-text-muted)]">
            {t("branches.onto")}
            <select
              className="gm-field mt-1 w-full text-sm"
              value={rebaseOnto}
              onChange={(e) => setRebaseOnto(e.target.value)}
            >
              <option value="">
                {upstream
                  ? t("branches.upstreamOption", { name: upstream })
                  : t("branches.trackedUpstream")}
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
            {t("branches.rebase")}
          </Button>
        </div>
      </div>

      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text)]">
              {t("branches.cleanupTitle")}
            </p>
            <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
              {t("branches.cleanupDesc")}
            </p>
          </div>
          {onRefreshCleanup ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={onRefreshCleanup}
            >
              {t("branches.scan")}
            </Button>
          ) : null}
        </div>
        {cleanupBranches.length === 0 ? (
          <p className="mt-2 text-micro text-[var(--color-text-muted)]">
            {t("branches.noCleanup")}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {cleanupBranches.map((branch) => (
              <li
                key={branch.name}
                className="flex items-center justify-between gap-2 px-3 py-2 text-caption"
              >
                <div className="min-w-0">
                  <p className="truncate forge-mono text-[var(--color-text)]">
                    {branch.name}
                  </p>
                  <p className="truncate text-micro text-[var(--color-text-muted)]">
                    {branch.reason}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busy}
                  onClick={() => onDelete(branch.name)}
                >
                  {t("branches.delete")}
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
              <p className="text-xs font-semibold text-[var(--color-text)]">
                {t("branches.worktreesTitle")}
              </p>
              <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
                {t("branches.worktreesDesc")}
              </p>
            </div>
            {onRefreshWorktrees ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={onRefreshWorktrees}
              >
                {t("common.refresh")}
              </Button>
            ) : null}
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="min-w-[12rem] flex-1 text-micro text-[var(--color-text-muted)]">
              {t("branches.path")}
              <Input
                className="mt-1"
                value={wtPath}
                onChange={(e) => setWtPath(e.target.value)}
                placeholder="../repo-hotfix"
              />
            </label>
            <label className="min-w-[10rem] flex-1 text-micro text-[var(--color-text-muted)]">
              {t("branches.branch")}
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
              {t("branches.createBranch")}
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
              {t("branches.addWorktree")}
            </Button>
          </div>
          {worktrees.length === 0 ? (
            <p className="mt-2 text-micro text-[var(--color-text-muted)]">
              {t("branches.onlyMainWorktree")}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
              {worktrees.map((wt, index) => (
                <li
                  key={wt.path}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-caption"
                >
                  <div className="min-w-0">
                    <p className="truncate forge-mono text-[var(--color-text)]">{wt.path}</p>
                    <p className="truncate text-micro text-[var(--color-text-muted)]">
                      {wt.branch ?? (wt.isDetached ? t("branches.detached") : "—")}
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
                      {t("common.remove")}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      <BranchTable
        title={t("branches.local")}
        emptyTitle={t("branches.noLocal")}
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
        title={t("branches.remote")}
        emptyTitle={t("branches.noRemote")}
        branches={remote}
        currentBranch={currentBranch}
        onCheckout={setCheckoutTarget}
        onRename={() => undefined}
        onDelete={() => undefined}
        remoteMode
      />
      <Dialog
        open={Boolean(renameTarget)}
        title={t("branches.renameTitle")}
        onClose={() => setRenameTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => {
                if (renameTarget && renameValue.trim()) {
                  onRename(renameTarget, renameValue.trim());
                  setRenameTarget(null);
                }
              }}
            >
              {t("common.rename")}
            </Button>
          </>
        }
      >
        <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
      </Dialog>
      <Dialog
        open={Boolean(deleteTarget)}
        title={t("branches.deleteTitle")}
        description={
          deleteTarget ? t("branches.deleteDesc", { name: deleteTarget }) : undefined
        }
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) onDelete(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              {t("branches.delete")}
            </Button>
          </>
        }
      />
      <Dialog
        open={Boolean(checkoutTarget)}
        title={t("branches.checkoutTitle")}
        description={
          checkoutTarget ? t("branches.checkoutDesc", { name: checkoutTarget }) : undefined
        }
        onClose={() => setCheckoutTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCheckoutTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => {
                if (checkoutTarget) onCheckout(checkoutTarget);
                setCheckoutTarget(null);
              }}
            >
              {t("branches.checkOut")}
            </Button>
          </>
        }
      />
    </section>
  );
}

function BranchTable({
  title,
  emptyTitle,
  branches,
  currentBranch,
  onCheckout,
  onRename,
  onDelete,
  remoteMode,
}: {
  title: string;
  emptyTitle: string;
  branches: GitBranch[];
  currentBranch?: string | null;
  onCheckout: (name: string) => void;
  onRename: (name: string) => void;
  onDelete: (name: string) => void;
  remoteMode?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Table
      rows={branches}
      rowKey={(row) => row.name}
      empty={<EmptyState title={emptyTitle} description="" />}
      columns={[
        {
          id: "name",
          header: title,
          cell: (row) => (
            <span className="forge-mono text-xs">
              {row.name}
              {row.isCurrent ? ` · ${t("branches.current")}` : ""}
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
                  {t("branches.checkout")}
                </Button>
              ) : null}
              {!remoteMode ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => onRename(row.name)}>
                    {t("common.rename")}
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
                    {t("branches.delete")}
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
