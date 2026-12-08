import { useState } from "react";
import type { GitBranch } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState, Table } from "@gitmanager/ui";

export interface BranchesModeProps {
  loading: boolean;
  branches: GitBranch[];
  currentBranch?: string | null;
  onCheckout: (name: string) => void;
  onCreate: (name: string, checkout: boolean) => void;
  onRename: (oldName: string, newName: string) => void;
  onDelete: (name: string) => void;
}

export function BranchesMode({
  loading,
  branches,
  currentBranch,
  onCheckout,
  onCreate,
  onRename,
  onDelete,
}: BranchesModeProps) {
  const [newName, setNewName] = useState("");
  const [renameTarget, setRenameTarget] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<string | null>(null);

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
          onClick={() => {
            if (!newName.trim()) return;
            onCreate(newName.trim(), true);
            setNewName("");
          }}
        >
          Create and checkout
        </Button>
      </div>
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