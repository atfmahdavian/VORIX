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
        onDelete={onDelete}
      />
      <BranchTable
        title="Remote"
        branches={remote}
        currentBranch={currentBranch}
        onCheckout={onCheckout}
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
          cell: (row) =>
            remoteMode ? null : (
              <div className="flex justify-end gap-1">
                {!row.isCurrent ? (
                  <Button size="sm" variant="ghost" onClick={() => onCheckout(row.name)}>
                    Checkout
                  </Button>
                ) : null}
                <Button size="sm" variant="ghost" onClick={() => onRename(row.name)}>
                  Rename
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={row.isCurrent || row.name === currentBranch}
                  onClick={() => {
                    if (row.isCurrent || row.name === currentBranch) return;
                    if (window.confirm(`Delete branch ${row.name}?`)) {
                      onDelete(row.name);
                    }
                  }}
                >
                  Delete
                </Button>
              </div>
            ),
        },
      ]}
    />
  );
}