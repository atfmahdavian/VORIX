import { COMMANDS } from "@gitmanager/git-contracts";
import type {
  ApplicationSettings,
  CloneRepositoryInput,
  CreateWorkspaceInput,
  DiffQuery,
  HistoryQuery,
  RegisterRepositoryInput,
  Repository,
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

function requireTauri(action: string): never {
  throw new Error(`${action} requires the desktop runtime.`);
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
    if (!isTauriRuntime()) requireTauri("Creating a workspace");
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

  async listRepositoryGroups(workspaceId: string) {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listRepositoryGroups, { workspaceId });
  },

  async createRepositoryGroup(
    workspaceId: string,
    name: string,
    parentGroupId?: string | null,
  ) {
    if (!isTauriRuntime()) requireTauri("Creating a folder");
    return invokeCommand(COMMANDS.createRepositoryGroup, {
      workspaceId,
      name,
      parentGroupId: parentGroupId ?? null,
    });
  },

  async renameRepositoryGroup(groupId: string, name: string) {
    if (!isTauriRuntime()) requireTauri("Renaming a folder");
    return invokeCommand(COMMANDS.renameRepositoryGroup, { groupId, name });
  },

  async moveRepositoryGroup(groupId: string, parentGroupId?: string | null) {
    if (!isTauriRuntime()) requireTauri("Moving a folder");
    return invokeCommand(COMMANDS.moveRepositoryGroup, {
      groupId,
      parentGroupId: parentGroupId ?? null,
    });
  },

  async deleteRepositoryGroup(groupId: string) {
    if (!isTauriRuntime()) requireTauri("Deleting a folder");
    return invokeCommand(COMMANDS.deleteRepositoryGroup, { groupId });
  },

  async assignRepositoryGroup(repositoryId: string, groupId?: string | null) {
    if (!isTauriRuntime()) requireTauri("Moving a repository");
    return invokeCommand(COMMANDS.assignRepositoryGroup, {
      repositoryId,
      groupId: groupId ?? null,
    });
  },

  async registerRepository(input: RegisterRepositoryInput) {
    if (!isTauriRuntime()) requireTauri("Registering a repository");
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

  async unregisterRepository(repositoryId: string) {
    if (!isTauriRuntime()) requireTauri("Unregistering a repository");
    return invokeCommand(COMMANDS.unregisterRepository, { repositoryId });
  },

  async refreshRepositoryMetadata(repositoryId: string) {
    if (!isTauriRuntime()) requireTauri("Refreshing repository metadata");
    return invokeCommand(COMMANDS.refreshRepositoryMetadata, { repositoryId });
  },

  async discoverRepositories(args: {
    workspaceId: string;
    rootPath: string;
    maxDepth?: number;
    autoRegister?: boolean;
  }) {
    if (!isTauriRuntime()) requireTauri("Discovering repositories");
    return invokeCommand(COMMANDS.discoverRepositories, args);
  },

  async cancelDiscovery(operationId: string) {
    if (!isTauriRuntime()) return;
    return invokeCommand(COMMANDS.cancelDiscovery, { operationId });
  },

  async getRepositoryStatus(repositoryId: string, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Reading repository status");
    return invokeCommand(COMMANDS.getRepositoryStatus, { repositoryId, operationId });
  },

  async stageRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Staging files");
    return invokeCommand(COMMANDS.stageRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async stageAllRepositoryPaths(repositoryId: string, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Staging files");
    return invokeCommand(COMMANDS.stageAllRepositoryPaths, { repositoryId, operationId });
  },

  async unstageRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Unstaging files");
    return invokeCommand(COMMANDS.unstageRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async unstageAllRepositoryPaths(repositoryId: string, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Unstaging files");
    return invokeCommand(COMMANDS.unstageAllRepositoryPaths, { repositoryId, operationId });
  },

  async discardRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Discarding changes");
    return invokeCommand(COMMANDS.discardRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async discardAllUnstagedChanges(repositoryId: string, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Discarding changes");
    return invokeCommand(COMMANDS.discardAllUnstagedChanges, {
      repositoryId,
      operationId,
    });
  },

  async commitRepository(
    repositoryId: string,
    message: string,
    amend?: boolean,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Committing");
    return invokeCommand(COMMANDS.commitRepository, {
      repositoryId,
      message,
      amend,
      operationId,
    });
  },

  async listRepositoryBranches(repositoryId: string) {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listRepositoryBranches, { repositoryId });
  },

  async createRepositoryBranch(
    repositoryId: string,
    name: string,
    checkout?: boolean,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Creating branch");
    return invokeCommand(COMMANDS.createRepositoryBranch, {
      repositoryId,
      name,
      checkout,
      operationId,
    });
  },

  async checkoutRepositoryBranch(
    repositoryId: string,
    name: string,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Checking out branch");
    return invokeCommand(COMMANDS.checkoutRepositoryBranch, {
      repositoryId,
      name,
      operationId,
    });
  },

  async renameRepositoryBranch(
    repositoryId: string,
    oldName: string,
    newName: string,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Renaming branch");
    return invokeCommand(COMMANDS.renameRepositoryBranch, {
      repositoryId,
      oldName,
      newName,
      operationId,
    });
  },

  async deleteRepositoryBranch(
    repositoryId: string,
    name: string,
    force?: boolean,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Deleting branch");
    return invokeCommand(COMMANDS.deleteRepositoryBranch, {
      repositoryId,
      name,
      force,
      operationId,
    });
  },

  async listRepositoryRemotes(repositoryId: string) {
    if (!isTauriRuntime()) return [];
    return invokeCommand(COMMANDS.listRepositoryRemotes, { repositoryId });
  },

  async addRepositoryRemote(
    repositoryId: string,
    name: string,
    url: string,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Adding remote");
    return invokeCommand(COMMANDS.addRepositoryRemote, {
      repositoryId,
      name,
      url,
      operationId,
    });
  },

  async setRepositoryRemoteUrl(
    repositoryId: string,
    name: string,
    url: string,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Updating remote");
    return invokeCommand(COMMANDS.setRepositoryRemoteUrl, {
      repositoryId,
      name,
      url,
      operationId,
    });
  },

  async removeRepositoryRemote(repositoryId: string, name: string, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Removing remote");
    return invokeCommand(COMMANDS.removeRepositoryRemote, { repositoryId, name, operationId });
  },

  async fetchRepository(repositoryId: string, remote?: string | null, operationId?: string) {
    if (!isTauriRuntime()) requireTauri("Fetching");
    return invokeCommand(COMMANDS.fetchRepository, { repositoryId, remote, operationId });
  },

  async pullRepository(
    repositoryId: string,
    remote?: string | null,
    branch?: string | null,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Pulling");
    return invokeCommand(COMMANDS.pullRepository, {
      repositoryId,
      remote,
      branch,
      operationId,
    });
  },

  async pushRepository(
    repositoryId: string,
    remote: string,
    branch: string,
    setUpstream?: boolean,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Pushing");
    return invokeCommand(COMMANDS.pushRepository, {
      repositoryId,
      remote,
      branch,
      setUpstream,
      operationId,
    });
  },

  async listRepositoryCommits(
    repositoryId: string,
    query?: HistoryQuery,
  ) {
    if (!isTauriRuntime()) requireTauri("Loading history");
    return invokeCommand(COMMANDS.listRepositoryCommits, {
      repositoryId,
      ...query,
    });
  },

  async listCommitFiles(repositoryId: string, commitHash: string) {
    if (!isTauriRuntime()) requireTauri("Loading commit files");
    return invokeCommand(COMMANDS.listCommitFiles, { repositoryId, commitHash });
  },

  async diffRepositoryPath(
    repositoryId: string,
    query: DiffQuery,
    operationId?: string,
  ) {
    if (!isTauriRuntime()) requireTauri("Loading diff");
    return invokeCommand(COMMANDS.diffRepositoryPath, {
      repositoryId,
      ...query,
      operationId,
    });
  },

  async initRepository(args: {
    workspaceId: string;
    path: string;
    bare?: boolean;
    register?: boolean;
    operationId?: string;
  }) {
    if (!isTauriRuntime()) requireTauri("Initializing repository");
    return invokeCommand(COMMANDS.initRepository, args);
  },

  async cloneRepository(input: CloneRepositoryInput) {
    if (!isTauriRuntime()) requireTauri("Cloning repository");
    return invokeCommand(COMMANDS.cloneRepository, { input });
  },

  async getRepositoryIdentity(repositoryId: string) {
    if (!isTauriRuntime()) requireTauri("Reading Git identity");
    return invokeCommand(COMMANDS.getRepositoryIdentity, { repositoryId });
  },

  async setRepositoryIdentity(
    repositoryId: string,
    input: { name?: string | null; email?: string | null; global: boolean },
  ) {
    if (!isTauriRuntime()) requireTauri("Updating Git identity");
    return invokeCommand(COMMANDS.setRepositoryIdentity, { repositoryId, input });
  },

  /** Resolve repository record from list cache helper (desktop only). */
  async findRepositoryById(
    repositoryId: string,
    workspaceId?: string | null,
  ): Promise<Repository | null> {
    const repos = await this.listRepositories(workspaceId);
    return repos.find((repo) => repo.id === repositoryId) ?? null;
  },
};