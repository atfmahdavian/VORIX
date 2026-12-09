import type { ReactNode } from "react";
import { GuidedTour } from "@/components/guide/GuidedTour";
import { AddRepositoryHost } from "@/components/repository/AddRepositoryHost";
import { ProfileEditorDialog } from "@/components/settings/ProfileEditorDialog";
import { ActionFeedback } from "./ActionFeedback";
import { CommandPalette } from "./CommandPalette";
import { CreateWorkspaceDialog } from "./CreateWorkspaceDialog";
import { GlobalSearch } from "./GlobalSearch";
import { OperationOverlay } from "./OperationOverlay";
import { Sidebar } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { UpdateBanner } from "./UpdateBanner";

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]">
      <TitleBar />
      <UpdateBanner />
      <div className="flex min-h-0 flex-1">
        <Sidebar />
        <main className="relative min-w-0 flex-1 overflow-hidden">
          {children}
          <ActionFeedback />
        </main>
      </div>
      <StatusBar />
      <CommandPalette />
      <GlobalSearch />
      <AddRepositoryHost />
      <ProfileEditorDialog />
      <CreateWorkspaceDialog />
      <OperationOverlay />
      <GuidedTour />
    </div>
  );
}
