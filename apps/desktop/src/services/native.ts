import { COMMANDS } from "@gitmanager/git-contracts";
import type {
  ApplicationSettings,
  CreateWorkspaceInput,
  RegisterRepositoryInput,
  UpdateSettingsInput,
} from "@gitmanager/shared-types";
import { invokeCommand, isTauriRuntime } from "@/lib/invoke";

const memory: { settings: ApplicationSettings } = {
  settings: {
    theme: "system",
    gitExecutablePath: null,
    defaultWorkspaceId: null,
    onboardingCompleted: false,
    sidebarCollapsed: false,
  },
};

/** Browser/dev fallback when not running inside Tauri. */
async function browserFallback<T>(factory: () => T | Promise<T>): Promise<T> {
  return factory();
}

export const nativeApi = {
  async getSettings() {
    if (!isTauriRuntime()) {
      return browserFallback(() => structuredClone(memory.settings));
    }
    return invokeCommand(COMMANDS.getSettings);
  },

  async updateSettings(patch: UpdateSettingsInput) {
    if (!isTauriRuntime()) {
      memory.settings = { ...memory.settings, ...patch };
      return structuredClone(memory.settings);
    }
    return invokeCommand(COMMANDS.updateSettings, { patch });
  },

  async completeOnboarding() {
    if (!isTauriRuntime()) {
      memory.settings.onboardingCompleted = true;
      return structuredClone(memory.settings);
    }
    return invokeCommand(COMMANDS.completeOnboarding);
  },

  async detectGit() {
    if (!isTauriRuntime()) {
      return {
        installed: false,
        version: null,
        executablePath: null,
        error: "Git detection requires the desktop runtime.",
      };
    }
    return invokeCommand(COMMANDS.detectGit);
  },

  async getDiagnostics() {
    if (!isTauriRuntime()) {
      return {
        appVersion: "0.1.0-web",
        platform: navigator.platform,
        arch: "unknown",
        git: await this.detectGit(),
        databasePath: "(unavailable in browser preview)",
      };
    }
    return invokeCommand(COMMANDS.getDiagnostics);
  },

  async listWorkspaces() {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listWorkspaces);
  },

  async createWorkspace(input: CreateWorkspaceInput) {
    if (!isTauriRuntime()) {
      throw new Error("Creating a workspace requires the desktop runtime.");
    }
    return invokeCommand(COMMANDS.createWorkspace, { input });
  },

  async selectDirectory() {
    if (!isTauriRuntime()) return null;
    return invokeCommand(COMMANDS.selectDirectory);
  },

  async listRepositories(workspaceId?: string | null) {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listRepositories, { workspaceId });
  },

  async registerRepository(input: RegisterRepositoryInput) {
    if (!isTauriRuntime()) {
      throw new Error("Registering a repository requires the desktop runtime.");
    }
    return invokeCommand(COMMANDS.registerRepository, { input });
  },

  async listRecentRepositories(limit = 10) {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listRecentRepositories, { limit });
  },

  async listFavoriteRepositories() {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listFavoriteRepositories);
  },

  async toggleFavoriteRepository(repositoryId: string) {
    if (!isTauriRuntime()) return false;
    return invokeCommand(COMMANDS.toggleFavoriteRepository, { repositoryId });
  },

  async markRepositoryOpened(repositoryId: string) {
    if (!isTauriRuntime()) return;
    return invokeCommand(COMMANDS.markRepositoryOpened, { repositoryId });
  },
};
