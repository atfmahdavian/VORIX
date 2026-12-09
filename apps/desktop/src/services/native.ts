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
import { withOperation } from "@/stores/operation-store";

const memory: { settings: ApplicationSettings } = {
  settings: {
    theme: "system",
    locale: "en",
    gitExecutablePath: null,
    defaultWorkspaceId: null,
    onboardingCompleted: false,
    sidebarCollapsed: false,
    pullStrategy: "ff-only",
    externalEditorPath: null,
    avatarDataUrl: null,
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

  async deleteWorkspace(workspaceId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Deleting a workspace");
    return invokeCommand(COMMANDS.deleteWorkspace, { workspaceId });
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

  async undoLastCommitRepository(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Undoing commit");
    return invokeCommand(COMMANDS.undoLastCommitRepository, {
      repositoryId,
      operationId,
    });
  },

  async undoUnpushedCommitsRepository(
    repositoryId: string,
    count: number,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Undoing commits");
    return invokeCommand(COMMANDS.undoUnpushedCommitsRepository, {
      repositoryId,
      count,
      operationId,
    });
  },

  async revertRepositoryCommit(
    repositoryId: string,
    commitHash: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Reverting commit");
    return invokeCommand(COMMANDS.revertRepositoryCommit, {
      repositoryId,
      commitHash,
      operationId,
    });
  },

  async resetRepositoryToCommit(
    repositoryId: string,
    target: string,
    mode: "soft" | "mixed" | "hard",
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Resetting");
    return invokeCommand(COMMANDS.resetRepositoryToCommit, {
      repositoryId,
      target,
      mode,
      operationId,
    });
  },

  async squashUnpushedCommitsRepository(
    repositoryId: string,
    count: number,
    message: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Squashing commits");
    return invokeCommand(COMMANDS.squashUnpushedCommitsRepository, {
      repositoryId,
      count,
      message,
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
    return withOperation("fetch", () =>
      invokeCommand(COMMANDS.fetchRepository, { repositoryId, remote, operationId }),
    );
  },

  async pullRepository(
    repositoryId: string,
    remote?: string | null,
    branch?: string | null,
    strategy?: "ff-only" | "merge" | "rebase" | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Pulling");
    return withOperation("pull", () =>
      invokeCommand(COMMANDS.pullRepository, {
        repositoryId,
        remote,
        branch,
        strategy,
        operationId,
      }),
    );
  },

  async pushRepository(
    repositoryId: string,
    remote: string,
    branch: string,
    setUpstream?: boolean,
    forceWithLease?: boolean,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Pushing");
    return withOperation("push", () =>
      invokeCommand(COMMANDS.pushRepository, {
        repositoryId,
        remote,
        branch,
        setUpstream,
        forceWithLease,
        operationId,
      }),
    );
  },

  async listRepositoryStashes(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Loading stashes");
    return invokeCommand(COMMANDS.listRepositoryStashes, { repositoryId });
  },

  async stashPushRepository(
    repositoryId: string,
    message?: string | null,
    operationId?: string,
    includeUntracked = true,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Stashing");
    return invokeCommand(COMMANDS.stashPushRepository, {
      repositoryId,
      message,
      includeUntracked,
      operationId,
    });
  },

  async stashPopRepository(
    repositoryId: string,
    operationId?: string,
    stashRef?: string | null,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Applying stash");
    return invokeCommand(COMMANDS.stashPopRepository, {
      repositoryId,
      stashRef,
      operationId,
    });
  },

  async stashApplyRepository(
    repositoryId: string,
    stashRef?: string | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Applying stash");
    return invokeCommand(COMMANDS.stashApplyRepository, {
      repositoryId,
      stashRef,
      operationId,
    });
  },

  async stashDropRepository(
    repositoryId: string,
    stashRef: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Dropping stash");
    return invokeCommand(COMMANDS.stashDropRepository, {
      repositoryId,
      stashRef,
      operationId,
    });
  },

  async listRepositoryCommits(repositoryId: string, query?: HistoryQuery) {
    if (!isNativeBackendAvailable()) requireBackend("Loading history");
    return invokeCommand(COMMANDS.listRepositoryCommits, {
      repositoryId,
      ...query,
    });
  },

  async listUnpushedRepositoryCommits(repositoryId: string, limit?: number) {
    if (!isNativeBackendAvailable()) requireBackend("Loading unpushed commits");
    return invokeCommand(COMMANDS.listUnpushedRepositoryCommits, {
      repositoryId,
      limit,
    });
  },

  async listRepositoryCommitsSince(
    repositoryId: string,
    since: string,
    limit?: number,
  ) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryCommitsSince, {
      repositoryId,
      since,
      limit,
    });
  },

  async getRepositoryBlameSummary(repositoryId: string, path: string) {
    if (!isNativeBackendAvailable()) requireBackend("Blame");
    return invokeCommand(COMMANDS.getRepositoryBlameSummary, {
      repositoryId,
      path,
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
    return withOperation("clone", () => invokeCommand(COMMANDS.cloneRepository, { input }));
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

  async getGlobalIdentity() {
    if (!isNativeBackendAvailable()) requireBackend("Reading Git identity");
    return invokeCommand(COMMANDS.getGlobalIdentity, {});
  },

  async setGlobalIdentity(input: {
    name?: string | null;
    email?: string | null;
    global?: boolean;
  }) {
    if (!isNativeBackendAvailable()) requireBackend("Updating Git identity");
    return invokeCommand(COMMANDS.setGlobalIdentity, {
      input: { ...input, global: true },
    });
  },

  async resolveConflictPaths(
    repositoryId: string,
    paths: string[],
    strategy: "ours" | "theirs",
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Resolving conflicts");
    return invokeCommand(COMMANDS.resolveConflictPaths, {
      repositoryId,
      paths,
      strategy,
      operationId,
    });
  },

  async cherryPickRepositoryCommit(
    repositoryId: string,
    commitHash: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Cherry-picking");
    return invokeCommand(COMMANDS.cherryPickRepositoryCommit, {
      repositoryId,
      commitHash,
      operationId,
    });
  },

  async listRepositoryTags(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryTags, { repositoryId });
  },

  async createRepositoryTag(
    repositoryId: string,
    name: string,
    message?: string | null,
    target?: string | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Creating tag");
    return invokeCommand(COMMANDS.createRepositoryTag, {
      repositoryId,
      name,
      message,
      target,
      operationId,
    });
  },

  async deleteRepositoryTag(repositoryId: string, name: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Deleting tag");
    return invokeCommand(COMMANDS.deleteRepositoryTag, {
      repositoryId,
      name,
      operationId,
    });
  },

  async pushRepositoryTag(
    repositoryId: string,
    remote: string,
    name: string,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Pushing tag");
    return withOperation("tag", () =>
      invokeCommand(COMMANDS.pushRepositoryTag, {
        repositoryId,
        remote,
        name,
        operationId,
      }),
    );
  },

  async getRepositoryGitignore(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Reading .gitignore");
    return invokeCommand(COMMANDS.getRepositoryGitignore, { repositoryId });
  },

  async setRepositoryGitignore(repositoryId: string, contents: string) {
    if (!isNativeBackendAvailable()) requireBackend("Saving .gitignore");
    return invokeCommand(COMMANDS.setRepositoryGitignore, { repositoryId, contents });
  },

  async ignoreRepositoryPaths(
    repositoryId: string,
    patterns: string[],
    paths?: string[],
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Updating .gitignore");
    return invokeCommand(COMMANDS.ignoreRepositoryPaths, {
      repositoryId,
      patterns,
      paths: paths ?? null,
    });
  },

  async openRepositoryInSystem(
    repositoryId: string,
    action: "reveal" | "terminal" | "editor",
    path?: string | null,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Opening repository");
    return invokeCommand(COMMANDS.openRepositoryInSystem, {
      repositoryId,
      action,
      path: path ?? null,
    });
  },

  async mergeRepositoryBranch(
    repositoryId: string,
    source: string,
    ffOnly?: boolean,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Merging branch");
    return invokeCommand(COMMANDS.mergeRepositoryBranch, {
      repositoryId,
      source,
      ffOnly,
      operationId,
    });
  },

  async rebaseRepositoryBranch(
    repositoryId: string,
    onto?: string | null,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Rebasing branch");
    return invokeCommand(COMMANDS.rebaseRepositoryBranch, {
      repositoryId,
      onto: onto ?? null,
      operationId,
    });
  },

  async listRepositoryCleanupBranches(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryCleanupBranches, {
      repositoryId,
    });
  },

  async listRepositoryWorktrees(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryWorktrees, { repositoryId });
  },

  async addRepositoryWorktree(
    repositoryId: string,
    path: string,
    branch?: string | null,
    createBranch?: boolean,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Adding worktree");
    return invokeCommand(COMMANDS.addRepositoryWorktree, {
      repositoryId,
      path,
      branch: branch ?? null,
      createBranch: createBranch ?? false,
      operationId,
    });
  },

  async removeRepositoryWorktree(
    repositoryId: string,
    path: string,
    force?: boolean,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Removing worktree");
    return invokeCommand(COMMANDS.removeRepositoryWorktree, {
      repositoryId,
      path,
      force: force ?? false,
      operationId,
    });
  },

  async applyRepositoryPatch(
    repositoryId: string,
    patch: string,
    cached = true,
    reverse = false,
    operationId?: string,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Applying patch");
    return invokeCommand(COMMANDS.applyRepositoryPatch, {
      repositoryId,
      patch,
      cached,
      reverse,
      operationId,
    });
  },

  async readRepositoryFilePreview(
    repositoryId: string,
    path: string,
    commitHash?: string | null,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Reading file");
    return invokeCommand(COMMANDS.readRepositoryFilePreview, {
      repositoryId,
      path,
      commitHash: commitHash ?? null,
    });
  },

  async listRepositorySubmodules(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositorySubmodules, { repositoryId });
  },

  async getRepositoryLfsStatus(repositoryId: string) {
    if (!isNativeBackendAvailable()) return { tracked: false, filterCount: 0 };
    return invokeCommand(COMMANDS.getRepositoryLfsStatus, { repositoryId });
  },

  async listRepositoryPullRequests(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Listing pull requests");
    return invokeCommand(COMMANDS.listRepositoryPullRequests, { repositoryId });
  },

  async getGithubAccount() {
    if (!isNativeBackendAvailable()) return null;
    try {
      return await invokeCommand(COMMANDS.getGithubAccount);
    } catch {
      return null;
    }
  },

  async updateGithubProfile(input: {
    name?: string | null;
    bio?: string | null;
    company?: string | null;
    location?: string | null;
    blog?: string | null;
  }) {
    if (!isNativeBackendAvailable()) requireBackend("Updating your GitHub profile");
    return invokeCommand(COMMANDS.updateGithubProfile, input);
  },

  async getGithubAuthStatus() {
    if (!isNativeBackendAvailable()) {
      return {
        loggedIn: false,
        account: null,
        protocol: null,
        detail: "Native backend unavailable",
        cliInstalled: false,
      };
    }
    return invokeCommand(COMMANDS.getGithubAuthStatus);
  },

  async startGithubWebLogin() {
    if (!isNativeBackendAvailable()) requireBackend("Signing in to GitHub");
    return invokeCommand(COMMANDS.startGithubWebLogin, {});
  },

  async logoutGithub() {
    if (!isNativeBackendAvailable()) requireBackend("Signing out of GitHub");
    return invokeCommand(COMMANDS.logoutGithub, {});
  },

  async lookupGithubProfile(input: { login?: string | null; email?: string | null }) {
    if (!isNativeBackendAvailable()) return null;
    try {
      return await invokeCommand(COMMANDS.lookupGithubProfile, {
        login: input.login ?? null,
        email: input.email ?? null,
      });
    } catch {
      return null;
    }
  },

  async createRepositoryPullRequest(
    repositoryId: string,
    title: string,
    body?: string | null,
    base?: string | null,
    draft?: boolean,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Creating pull request");
    return invokeCommand(COMMANDS.createRepositoryPullRequest, {
      repositoryId,
      title,
      body: body ?? null,
      base: base ?? null,
      draft: draft ?? false,
    });
  },

  async checkoutRepositoryPullRequest(repositoryId: string, number: number) {
    if (!isNativeBackendAvailable()) requireBackend("Checking out pull request");
    return invokeCommand(COMMANDS.checkoutRepositoryPullRequest, {
      repositoryId,
      number,
    });
  },

  async listRepositoryCiChecks(repositoryId: string, prNumber?: number | null) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryCiChecks, {
      repositoryId,
      prNumber: prNumber ?? null,
    });
  },

  async forkRepositoryOnGithub(repositoryId: string) {
    if (!isNativeBackendAvailable()) requireBackend("Forking repository");
    return invokeCommand(COMMANDS.forkRepositoryOnGithub, { repositoryId });
  },

  async listRepositoryIssues(repositoryId: string, issueState?: string | null) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryIssues, {
      repositoryId,
      issueState: issueState ?? null,
    });
  },

  async createRepositoryIssue(
    repositoryId: string,
    title: string,
    body?: string | null,
  ) {
    if (!isNativeBackendAvailable()) requireBackend("Creating issue");
    return invokeCommand(COMMANDS.createRepositoryIssue, {
      repositoryId,
      title,
      body: body ?? null,
    });
  },

  async rerunRepositoryCiChecks(repositoryId: string, prNumber?: number | null) {
    if (!isNativeBackendAvailable()) requireBackend("Re-running checks");
    return invokeCommand(COMMANDS.rerunRepositoryCiChecks, {
      repositoryId,
      prNumber: prNumber ?? null,
    });
  },

  async listRepositoryHooks(repositoryId: string) {
    if (!isNativeBackendAvailable()) return [];
    return invokeCommand(COMMANDS.listRepositoryHooks, { repositoryId });
  },

  async pullRepositoryLfs(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Pulling LFS");
    return withOperation("lfs", () =>
      invokeCommand(COMMANDS.pullRepositoryLfs, { repositoryId, operationId }),
    );
  },

  async fetchRepositoryLfs(repositoryId: string, operationId?: string) {
    if (!isNativeBackendAvailable()) requireBackend("Fetching LFS");
    return withOperation("lfs", () =>
      invokeCommand(COMMANDS.fetchRepositoryLfs, {
        repositoryId,
        operationId,
      }),
    );
  },

  async findRepositoryById(
    repositoryId: string,
    workspaceId?: string | null,
  ): Promise<Repository | null> {
    const repos = await this.listRepositories(workspaceId);
    return repos.find((repo) => repo.id === repositoryId) ?? null;
  },
};
