import { create } from "zustand";

export type AppView =
  | "welcome"
  | "dashboard"
  | "repository"
  | "settings"
  | "search"
  | "notifications";

export type RepositoryMode =
  | "changes"
  | "history"
  | "branches"
  | "remotes"
  | "tags"
  | "github";

export type AddRepositoryAction = "register" | "clone" | "init" | "discover";

interface UiState {
  currentView: AppView;
  commandPaletteOpen: boolean;
  searchOpen: boolean;
  notificationsOpen: boolean;
  addRepositoryOpen: boolean;
  addRepositoryAction: AddRepositoryAction | null;
  activeWorkspaceId: string | null;
  activeRepositoryId: string | null;
  repositoryMode: RepositoryMode;
  /** When opening History from elsewhere (e.g. Home activity), select this commit. */
  pendingHistoryCommitHash: string | null;
  guidedTourActive: boolean;
  guidedTourStep: number;
  setView: (view: AppView) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setNotificationsOpen: (open: boolean) => void;
  setAddRepositoryOpen: (open: boolean) => void;
  openAddRepository: (action?: AddRepositoryAction) => void;
  closeAddRepository: () => void;
  setActiveWorkspaceId: (id: string | null) => void;
  setActiveRepositoryId: (id: string | null) => void;
  setRepositoryMode: (mode: RepositoryMode) => void;
  openRepository: (
    repositoryId: string,
    mode?: RepositoryMode,
    commitHash?: string | null,
  ) => void;
  consumePendingHistoryCommit: () => string | null;
  startGuidedTour: () => void;
  endGuidedTour: () => void;
  nextGuidedTourStep: (totalSteps: number) => void;
  prevGuidedTourStep: () => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  currentView: "welcome",
  commandPaletteOpen: false,
  searchOpen: false,
  notificationsOpen: false,
  addRepositoryOpen: false,
  addRepositoryAction: null,
  activeWorkspaceId: null,
  activeRepositoryId: null,
  repositoryMode: "changes",
  pendingHistoryCommitHash: null,
  guidedTourActive: false,
  guidedTourStep: 0,
  setView: (view) => set({ currentView: view }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  setNotificationsOpen: (open) => set({ notificationsOpen: open }),
  setAddRepositoryOpen: (open) => set({ addRepositoryOpen: open }),
  openAddRepository: (action = "register") =>
    set({ addRepositoryOpen: true, addRepositoryAction: action }),
  closeAddRepository: () =>
    set({ addRepositoryOpen: false, addRepositoryAction: null }),
  setActiveWorkspaceId: (id) => set({ activeWorkspaceId: id }),
  setActiveRepositoryId: (id) => set({ activeRepositoryId: id }),
  setRepositoryMode: (mode) => set({ repositoryMode: mode }),
  openRepository: (repositoryId, mode = "changes", commitHash = null) =>
    set({
      activeRepositoryId: repositoryId,
      currentView: "repository",
      repositoryMode: mode,
      pendingHistoryCommitHash:
        mode === "history" && commitHash ? commitHash : null,
    }),
  consumePendingHistoryCommit: () => {
    const hash = get().pendingHistoryCommitHash;
    if (hash) set({ pendingHistoryCommitHash: null });
    return hash;
  },
  startGuidedTour: () =>
    set({
      guidedTourActive: true,
      guidedTourStep: 0,
      commandPaletteOpen: false,
      searchOpen: false,
      addRepositoryOpen: false,
      currentView: "dashboard",
    }),
  endGuidedTour: () => set({ guidedTourActive: false, guidedTourStep: 0 }),
  nextGuidedTourStep: (totalSteps) =>
    set((state) => {
      if (!state.guidedTourActive) return state;
      if (state.guidedTourStep >= totalSteps - 1) {
        return { guidedTourActive: false, guidedTourStep: 0 };
      }
      return { guidedTourStep: state.guidedTourStep + 1 };
    }),
  prevGuidedTourStep: () =>
    set((state) => ({
      guidedTourStep: Math.max(0, state.guidedTourStep - 1),
    })),
}));
