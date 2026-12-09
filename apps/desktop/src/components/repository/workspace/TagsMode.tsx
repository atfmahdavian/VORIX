import { useState } from "react";
import type { GitTag } from "@gitmanager/shared-types";
import { Button, Dialog, EmptyState, Input, LoadingState } from "@gitmanager/ui";

export interface TagsModeProps {
  loading: boolean;
  tags: GitTag[];
  defaultRemote?: string | null;
  busy?: boolean;
  onCreate: (name: string, message: string) => void;
  onDelete: (name: string) => void;
  onPush: (name: string) => void;
  onRefresh: () => void;
}

export function TagsMode({
  loading,
  tags,
  defaultRemote,
  busy,
  onCreate,
  onDelete,
  onPush,
  onRefresh,
}: TagsModeProps) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label="Loading tags…" />
      </section>
    );
  }

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">Tags</h2>
          <p className="mt-0.5 text-[11px] text-[var(--color-text-muted)]">
            Create annotated or lightweight tags, then push to {defaultRemote ?? "origin"}.
          </p>
        </div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={onRefresh}>
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <Input
          placeholder="v1.2.0"
          value={name}
          onChange={(e) => setName(e.target.value)}
          label="Tag name"
        />
        <Input
          placeholder="Optional annotation"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          label="Message"
        />
        <Button
          disabled={busy || !name.trim()}
          onClick={() => {
            onCreate(name.trim(), message.trim());
            setName("");
            setMessage("");
          }}
        >
          Create tag
        </Button>
      </div>

      {tags.length === 0 ? (
        <EmptyState
          compact
          title="No tags yet"
          description="Tag a release version from the tip commit."
        />
      ) : (
        <ul className="divide-y divide-[var(--color-border)] rounded-[var(--radius-md)] border border-[var(--color-border)]">
          {tags.map((tag) => (
            <li
              key={tag.name}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--color-text)]">
                  {tag.name}
                  {tag.isAnnotated ? (
                    <span className="ms-2 text-[10px] font-normal text-[var(--color-accent)]">
                      annotated
                    </span>
                  ) : null}
                </p>
                <p className="truncate forge-mono text-[11px] text-[var(--color-text-subtle)]">
                  {tag.target}
                  {tag.message ? ` · ${tag.message}` : ""}
                </p>
              </div>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => onPush(tag.name)}
                >
                  Push
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setDeleteTarget(tag.name)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={deleteTarget !== null}
        title="Delete tag?"
        description={
          deleteTarget
            ? `Delete local tag ${deleteTarget}. Remote tags are not removed unless you push a delete separately.`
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
    </section>
  );
}
