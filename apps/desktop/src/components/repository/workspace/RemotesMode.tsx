import { useState } from "react";
import type { GitRemote } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState, Table } from "@gitmanager/ui";
import { maskRemoteUrl } from "@/lib/remote-url";

export interface RemotesModeProps {
  loading: boolean;
  remotes: GitRemote[];
  currentBranch: string;
  onAdd: (name: string, url: string) => void;
  onSetUrl: (name: string, url: string) => void;
  onRemove: (name: string) => void;
  onFetch: (remote: string | null) => void;
  onPull: (remote: string | null, branch: string | null) => void;
  onPush: (remote: string, branch: string) => void;
}

export function RemotesMode({
  loading,
  remotes,
  currentBranch,
  onAdd,
  onSetUrl,
  onRemove,
  onFetch,
  onPull,
  onPush,
}: RemotesModeProps) {
  const [name, setName] = useState("origin");
  const [url, setUrl] = useState("");
  const [editRemote, setEditRemote] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading remotes…" />
      </section>
    );
  }

  const defaultRemote = remotes[0]?.name ?? "origin";

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Remote name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            className="min-w-[16rem] flex-1"
            placeholder="URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <Button
            onClick={() => {
              if (name.trim() && url.trim()) onAdd(name.trim(), url.trim());
            }}
          >
            Add remote
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => onFetch(null)}>
            Fetch
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onPull(null, currentBranch)}>
            Pull
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPush(name.trim() || defaultRemote, currentBranch)}
          >
            Push
          </Button>
        </div>
      </div>
      <Table
        rows={remotes}
        rowKey={(row) => row.name}
        empty={<EmptyState title="No remotes" description="Add a remote to push or pull." />}
        columns={[
          { id: "name", header: "Name", cell: (row) => row.name },
          {
            id: "fetch",
            header: "Fetch URL",
            className: "font-mono text-xs",
            cell: (row) => maskRemoteUrl(row.fetchUrl),
          },
          {
            id: "actions",
            header: "",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => onFetch(row.name)}>
                  Fetch
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditRemote(row.name);
                    setEditUrl(row.fetchUrl);
                  }}
                >
                  Edit URL
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (window.confirm(`Remove remote ${row.name}?`)) onRemove(row.name);
                  }}
                >
                  Remove
                </Button>
              </div>
            ),
          },
        ]}
      />
      <Dialog
        open={Boolean(editRemote)}
        title="Edit remote URL"
        onClose={() => setEditRemote(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditRemote(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (editRemote && editUrl.trim()) {
                  onSetUrl(editRemote, editUrl.trim());
                  setEditRemote(null);
                }
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} />
      </Dialog>
    </section>
  );
}