import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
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
  onPublish?: (remote: string, branch: string) => void;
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
  onPublish,
}: RemotesModeProps) {
  const { t } = useTranslation();
  const [name, setName] = useState("origin");
  const [url, setUrl] = useState("");
  const [selectedRemote, setSelectedRemote] = useState<string | null>(null);
  const [editRemote, setEditRemote] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState("");
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);

  useEffect(() => {
    if (remotes.length === 0) {
      setSelectedRemote(null);
      return;
    }
    setSelectedRemote((prev) =>
      prev && remotes.some((r) => r.name === prev) ? prev : (remotes[0]?.name ?? null),
    );
  }, [remotes]);

  if (loading) {
    return (
      <section className="flex min-h-0 flex-1 items-center justify-center">
        <LoadingState label={t("remotes.loading")} />
      </section>
    );
  }

  const activeRemote = selectedRemote ?? remotes[0]?.name ?? null;
  const branchForSync = currentBranch.trim() || null;

  return (
    <section className="forge-scroll min-h-0 flex-1 space-y-4 overflow-auto p-3">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder={t("remotes.namePlaceholder")}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            className="min-w-[16rem] flex-1"
            placeholder={t("remotes.urlPlaceholder")}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <Button
            onClick={() => {
              if (name.trim() && url.trim()) onAdd(name.trim(), url.trim());
            }}
          >
            {t("remotes.add")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeRemote ? (
            <span className="text-xs text-[var(--color-text-subtle)]">
              {t("remotes.selected")} <span className="forge-mono">{activeRemote}</span>
            </span>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            disabled={!activeRemote}
            onClick={() => onFetch(activeRemote)}
          >
            {t("common.fetch")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!activeRemote || !branchForSync}
            onClick={() => onPull(activeRemote, branchForSync)}
          >
            {t("common.pull")}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={!activeRemote || !branchForSync}
            onClick={() => {
              if (activeRemote && branchForSync) onPush(activeRemote, branchForSync);
            }}
          >
            {t("common.push")}
          </Button>
          {onPublish ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={!activeRemote || !branchForSync}
              onClick={() => {
                if (activeRemote && branchForSync) onPublish(activeRemote, branchForSync);
              }}
            >
              {t("common.publish")}
            </Button>
          ) : null}
        </div>
      </div>
      <Table
        rows={remotes}
        rowKey={(row) => row.name}
        empty={
          <EmptyState title={t("remotes.emptyTitle")} description={t("remotes.emptyDesc")} />
        }
        columns={[
          {
            id: "name",
            header: t("remotes.name"),
            cell: (row) => (
              <button
                type="button"
                className={`text-start text-sm ${
                  row.name === activeRemote
                    ? "font-medium text-[var(--color-accent)]"
                    : "text-[var(--color-text)]"
                }`}
                onClick={() => setSelectedRemote(row.name)}
              >
                {row.name}
              </button>
            ),
          },
          {
            id: "fetch",
            header: t("remotes.fetchUrl"),
            className: "font-mono text-xs",
            cell: (row) => maskRemoteUrl(row.fetchUrl),
          },
          {
            id: "actions",
            header: "",
            cell: (row) => (
              <div className="flex justify-end gap-1">
                <Button
                  size="sm"
                  variant={row.name === activeRemote ? "secondary" : "ghost"}
                  onClick={() => setSelectedRemote(row.name)}
                >
                  {t("common.select")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onFetch(row.name)}>
                  {t("common.fetch")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditRemote(row.name);
                    setEditUrl(row.fetchUrl);
                  }}
                >
                  {t("remotes.editUrl")}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => setRemoveTarget(row.name)}
                >
                  {t("common.remove")}
                </Button>
              </div>
            ),
          },
        ]}
      />
      <Dialog
        open={Boolean(editRemote)}
        title={t("remotes.editTitle")}
        onClose={() => setEditRemote(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditRemote(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => {
                if (editRemote && editUrl.trim()) {
                  onSetUrl(editRemote, editUrl.trim());
                  setEditRemote(null);
                }
              }}
            >
              {t("common.save")}
            </Button>
          </>
        }
      >
        <Input value={editUrl} onChange={(e) => setEditUrl(e.target.value)} />
      </Dialog>
      <Dialog
        open={Boolean(removeTarget)}
        title={t("remotes.removeTitle")}
        description={
          removeTarget ? t("remotes.removeDesc", { name: removeTarget }) : undefined
        }
        onClose={() => setRemoveTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (removeTarget) onRemove(removeTarget);
                setRemoveTarget(null);
              }}
            >
              {t("common.remove")}
            </Button>
          </>
        }
      />
    </section>
  );
}
