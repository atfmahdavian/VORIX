import { Dialog, EmptyState, Input } from "@gitmanager/ui";
import { useUiStore } from "@/stores/ui-store";

export function GlobalSearch() {
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);

  return (
    <Dialog
      open={open}
      title="Global search"
      description="Foundation for searching repositories, commits, and files across workspaces."
      onClose={() => setOpen(false)}
    >
      <Input placeholder="Search repositories, paths, remotes…" autoFocus />
      <div className="mt-4">
        <EmptyState
          title="Search index not built yet"
          description="Phase 1 ships the surface and keyboard entry points. Indexing and results arrive in Phase 2."
        />
      </div>
    </Dialog>
  );
}
