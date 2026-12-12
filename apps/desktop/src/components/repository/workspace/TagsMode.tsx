import { useState } from "react";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label={t("tags.loading")} />
      </section>
    );
  }

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">{t("workspace.tags")}</h2>
          <p className="mt-0.5 text-micro text-[var(--color-text-muted)]">
            {t("tags.desc", { remote: defaultRemote ?? "origin" })}
          </p>
        </div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={onRefresh}>
          {t("common.refresh")}
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
        <Input
          placeholder="v1.2.0"
          value={name}
          onChange={(e) => setName(e.target.value)}
          label={t("tags.tagName")}
        />
        <Input
          placeholder={t("tags.messagePlaceholder")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          label={t("tags.message")}
        />
        <Button
          disabled={busy || !name.trim()}
          onClick={() => {
            onCreate(name.trim(), message.trim());
            setName("");
            setMessage("");
          }}
        >
          {t("tags.create")}
        </Button>
      </div>

      {tags.length === 0 ? (
        <EmptyState compact title={t("tags.emptyTitle")} description={t("tags.emptyDesc")} />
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
                    <span className="ms-2 text-micro font-normal text-[var(--color-accent)]">
                      {t("tags.annotated")}
                    </span>
                  ) : null}
                </p>
                <p className="truncate forge-mono text-micro text-[var(--color-text-subtle)]">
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
                  {t("common.push")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setDeleteTarget(tag.name)}
                >
                  {t("common.delete")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog
        open={deleteTarget !== null}
        title={t("tags.deleteTitle")}
        description={deleteTarget ? t("tags.deleteDesc", { name: deleteTarget }) : undefined}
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
              {t("common.delete")}
            </Button>
          </>
        }
      />
    </section>
  );
}
