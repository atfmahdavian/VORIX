import type { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { StatusBar } from "./StatusBar";
import { TitleBar } from "./TitleBar";
import { CommandPalette } from "./CommandPalette";
import { GlobalSearch } from "./GlobalSearch";
import { ActionFeedback } from "./ActionFeedback";
import { AddRepositoryHost } from "@/components/repository/AddRepositoryHost";

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]">
      <TitleBar />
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
    </div>
  );
}
