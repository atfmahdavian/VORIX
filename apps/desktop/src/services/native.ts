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
import {
  invokeCommand,
  isNativeBackendAvailable,
  isTauriRuntime,
  isWebApiRuntime,
} from "@/lib/invoke";

const memory: { settings: ApplicationSettings } = {
  settings: {
    theme: "system",
    locale: "en",
    gitExecutablePath: null,
    defaultWorkspaceId: null,
    onboardingCompleted: false,
    sidebarCollapsed: false,
  },
};

/** Browser/dev fallback when neither Tauri nor web-api is available. */
async function browserFallback<T>(factory: () => T | Promise<T>): Promise<T> {
  return factory();
}

function requireBackend(action: string): never {
  throw new Error(
    `${action} requires the desktop app or web runtime (\`pnpm web\`).`,
  );
}

export const nativeApi = {
  runtime(): "tauri" | "web" | "preview" {
    if (isTauriRuntime()) return "tauri";
    if (isWebApiRuntime()) return "web";
    return "preview";
  },

  async getSettings() {
    if (!isNativeBackendAvailable()) {
      return browserFallback(() => structuredClone(memory.settings));
    }
    return invokeCommand(COMMANDS.getSettings);
  },

  async updateSettings(patch: UpdateSettingsInput) {
    if (!isNativeBackendAvailable()) {
      memory.settings = { ...memory.settings, ...patch };
      return structuredClone(memory.settings);
    }
    return invokeCommand(COMMANDS.updateSettings, { patch });
  },

  async completeOnboarding() {
    if (!isNativeBackendAvailable()) {
      memory.settings.onboardingCompleted = true;
      return structuredClone(memory.settings);
    }
    return invokeCommand(COMMANDS.completeOnboarding);
  },

  async detectGit() {
    if (!isNativeBackendAvailable()) {
      return {
        installed: false,
        version: null,
        executablePath: null,
        error: "Git detection requires the desktop app or `pnpm web`.",
      };
    }
    return invokeCommand(COMMANDS.detectGit);
  },

  async getDiagnostics() {
    if (!isNativeBackendAvailable()) {
      return {
        appVersion: "0.1.0-preview",
        platform: navigator.platform,
        arch: "unknown",
        git: await this.detectGit(),
        databasePath: "(unavailable in browser preview)",
      };
    }
    return invokeCommand(COMMANDS.getDiagnostics);
  },

  async listWorkspaces() {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listWorkspaces);
  },

  async createWorkspace(input: CreateWorkspaceInput) {
    if (!isNativeBackendAvailable()) requireBackend("Creating a workspace");
    return invokeCommand(COMMANDS.createWorkspace, { input });
  },

  async selectDirectory(title?: string) {
    if (!isNativeBackendAvailable()) return null;
    return invokeCommand(COMMANDS.selectDirectory, { title: title ?? null });
  },

  async listRepositories(workspaceId?: string | null) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositories, { workspaceId });
  },

  async listRepositoryGroups(workspaceId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryGroups, { workspaceId });
  },

  async createRepositoryGroup(
    workspaceId: string,
    name: string,
    parentGroupId?: string | null,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Creating a folder");
    return invokeCommand(COMMANDS.createRepositoryGroup, {
      workspaceId,
      name,
      parentGroupId: parentGroupId ?? null,
    });
  },

  async renameRepositoryGroup(groupId: string, name: string) {
    if (!isNativeBackendAvailable()) requireBackend("Renaming a folder");
    return invokeCommand(COMMANDS.renameRepositoryGroup, { groupId, name });
  },

  async moveRepositoryGroup(groupId: string, parentGroupId?: string | null) {
    if (!isNativeBackendAvailable()) requireBackend("Moving a folder");
    return invokeCommand(COMMANDS.moveRepositoryGroup, {
      groupId,
      parentGroupId: parentGroupId ?? null,
    });
  },

  async deleteRepositoryGroup(groupId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Deleting a folder");
    return invokeCommand(COMMANDS.deleteRepositoryGroup, { groupId });
  },

  async assignRepositoryGroup(repositoryId: string, groupId?: string | null) {
    if (!isNativeBackendAvailable()) requireBackend("Moving a repository");
    return invokeCommand(COMMANDS.assignRepositoryGroup, {
      repositoryId,
      groupId: groupId ?? null,
    });
  },

  async registerRepository(input: RegisterRepositoryInput) {
    if (!isNativeBackendAvailable()) requireBackend("Registering a repository");
    return invokeCommand(COMMANDS.registerRepository, { input });
  },

  async listRecentRepositories(limit = 10) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRecentRepositories, { limit });
  },

  async listFavoriteRepositories() {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listFavoriteRepositories);
  },

  async toggleFavoriteRepository(repositoryId: string) {
    if (!isNativeBackendAvailable()) return false;
    return invokeCommand(COMMANDS.toggleFavoriteRepository, { repositoryId });
  },

  async markRepositoryOpened(repositoryId: string) {
    if (!isNativeBackendAvailable()) return;
    return invokeCommand(COMMANDS.markRepositoryOpened, { repositoryId });
  },

  async unregisterRepository(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Unregistering a repository");
    return invokeCommand(COMMANDS.unregisterRepository, { repositoryId });
  },

  async refreshRepositoryMetadata(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Refreshing repository metadata");
    return invokeCommand(COMMANDS.refreshRepositoryMetadata, { repositoryId });
  },

  async discoverRepositories(args: {
    workspaceId: string;
    rootPath: string;
    maxDepth?: number;
    autoRegister?: boolean;
    groupId?: string | null;
    createGroupName?: string | null;
  }) {
    if (!isNativeBackendAvailable()) requireBackend("Discovering repositories");
    return invokeCommand(COMMANDS.discoverRepositories, args);
  },

  async cancelDiscovery(operationId: string) {
    if (!isNativeBackendAvailable()) return;
    return invokeCommand(COMMANDS.cancelDiscovery, { operationId });
  },

  async getRepositoryStatus(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Reading repository status");
    return invokeCommand(COMMANDS.getRepositoryStatus, { repositoryId, operationId });
  },

  async stageRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Staging files");
    return invokeCommand(COMMANDS.stageRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async stageAllRepositoryPaths(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Staging files");
    return invokeCommand(COMMANDS.stageAllRepositoryPaths, { repositoryId, operationId });
  },

  async unstageRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Unstaging files");
    return invokeCommand(COMMANDS.unstageRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async unstageAllRepositoryPaths(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Unstaging files");
    return invokeCommand(COMMANDS.unstageAllRepositoryPaths, { repositoryId, operationId });
  },

  async discardRepositoryPaths(repositoryId: string, paths: string[], operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Discarding changes");
    return invokeCommand(COMMANDS.discardRepositoryPaths, {
      repositoryId,
      paths,
      operationId,
    });
  },

  async discardAllUnstagedChanges(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Discarding changes");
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
    if (!isNativeBackendAvailable()) requireBackend("Committing");
    return invokeCommand(COMMANDS.commitRepository, {
      repositoryId,
      message,
      amend,
      operationId,
    });
  },

  async listRepositoryBranches(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryBranches, { repositoryId });
  },

  async createRepositoryBranch(
    repositoryId: string,
    name: string,
    checkout?: boolean,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Creating branch");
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
    if (!isNativeBackendAvailable()) requireBackend("Checking out branch");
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
    if (!isNativeBackendAvailable()) requireBackend("Renaming branch");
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
    if (!isNativeBackendAvailable()) requireBackend("Deleting branch");
    return invokeCommand(COMMANDS.deleteRepositoryBranch, {
      repositoryId,
      name,
      force,
      operationId,
    });
  },

  async listRepositoryRemotes(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryRemotes, { repositoryId });
  },

  async addRepositoryRemote(
    repositoryId: string,
    name: string,
    url: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Adding remote");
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
    if (!isNativeBackendAvailable()) requireBackend("Updating remote");
    return invokeCommand(COMMANDS.setRepositoryRemoteUrl, {
      repositoryId,
      name,
      url,
      operationId,
    });
  },

  async removeRepositoryRemote(repositoryId: string, name: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Removing remote");
    return invokeCommand(COMMANDS.removeRepositoryRemote, { repositoryId, name, operationId });
  },

  async fetchRepository(repositoryId: string, remote?: string | null, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Fetching");
    return invokeCommand(COMMANDS.fetchRepository, { repositoryId, remote, operationId });
  },

  async pullRepository(
    repositoryId: string,
    remote?: string | null,
    branch?: string | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Pulling");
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
    if (!isNativeBackendAvailable()) requireBackend("Pushing");
    return invokeCommand(COMMANDS.pushRepository, {
      repositoryId,
      remote,
      branch,
      setUpstream,
      operationId,
    });
  },

  async stashPushRepository(
    repositoryId: string,
    message?: string | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Stashing");
    return invokeCommand(COMMANDS.stashPushRepository, {
      repositoryId,
      message,
      operationId,
    });
  },

  async stashPopRepository(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Applying stash");
    return invokeCommand(COMMANDS.stashPopRepository, { repositoryId, operationId });
  },

  async listRepositoryCommits(repositoryId: string, query?: HistoryQuery) {
    if (!isNativeBackendAvailable()) requireBackend("Loading history");
    return invokeCommand(COMMANDS.listRepositoryCommits, {
      repositoryId,
      ...query,
    });
  },

  async listCommitFiles(repositoryId: string, commitHash: string) {
    if (!isNativeBackendAvailable()) requireBackend("Loading commit files");
    return invokeCommand(COMMANDS.listCommitFiles, { repositoryId, commitHash });
  },

  async listWorkspaceContributorActivity(
    workspaceId: string,
    maxCommitsPerRepo?: number,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Loading contributor activity");
    return invokeCommand(COMMANDS.listWorkspaceContributorActivity, {
      workspaceId,
      maxCommitsPerRepo,
    });
  },

  async diffRepositoryPath(
    repositoryId: string,
    query: DiffQuery,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Loading diff");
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
    if (!isNativeBackendAvailable()) requireBackend("Initializing repository");
    return invokeCommand(COMMANDS.initRepository, args);
  },

  async cloneRepository(input: CloneRepositoryInput) {
    if (!isNativeBackendAvailable()) requireBackend("Cloning repository");
    return invokeCommand(COMMANDS.cloneRepository, { input });
  },

  async getRepositoryIdentity(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Reading Git identity");
    return invokeCommand(COMMANDS.getRepositoryIdentity, { repositoryId });
  },

  async setRepositoryIdentity(
    repositoryId: string,
    input: { name?: string | null; email?: string | null; global: boolean },
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Updating Git identity");
    return invokeCommand(COMMANDS.setRepositoryIdentity, { repositoryId, input });
  },

  async findRepositoryById(
    repositoryId: string,
    workspaceId?: string | null,
  ): Promise<Repository | null> {
    const repos = await this.listRepositories(workspaceId);
    return repos.find((repo) => repo.id === repositoryId) ?? null;
  },
};
