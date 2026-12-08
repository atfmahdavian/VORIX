import { Dialog, EmptyState } from "@gitmanager/ui";
import { useUiStore } from "@/stores/ui-store";

export function NotificationsCenter() {
  const open = useUiStore((s) => s.notificationsOpen);
  const setOpen = useUiStore((s) => s.setNotificationsOpen);

  return (
    <Dialog
      open={open}
      title="Notifications"
      description="Operation feedback and collaboration alerts will appear here."
      onClose={() => setOpen(false)}
    >
      <EmptyState
        title="No notifications"
        description="When Git operations, bulk jobs, or team events occur, they will be listed in this center."
      />
    </Dialog>
  );
}
