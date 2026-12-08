import { create } from "zustand";

export type AppView = "welcome" | "dashboard" | "settings" | "search" | "notifications";

interface UiState {
  currentView: AppView;
  commandPaletteOpen: boolean;
  searchOpen: boolean;
  notificationsOpen: boolean;
  activeWorkspaceId: string | null;
  setView: (view: AppView) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setActiveWorkspaceId: (id: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  currentView: "welcome",
  commandPaletteOpen: false,
  searchOpen: false,
  notificationsOpen: false,
  activeWorkspaceId: null,
  setView: (view) => set({ currentView: view }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
}));
