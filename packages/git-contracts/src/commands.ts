/**
 * Typed contracts for Tauri IPC commands.
 * Keep in sync with Rust `commands` modules.
 */
import type {
  AppDiagnostics,
  ApplicationSettings,
  CloneRepositoryInput,
  CommitHistoryPage,
  CommitInput,
  CreateWorkspaceInput,
  WorkspaceContributorActivity,
  DiffQuery,
  DiscoveryResult,
  FavoriteRepository,
  FileDiff,
  GitBranch,
  GitIdentity,
  GitInstallation,
  GitRemote,
  HistoryQuery,
  RecentRepository,
  RegisterRepositoryInput,
  Repository,
  RepositoryGroup,
  RepositoryStatus,
  UpdateSettingsInput,
  Workspace,
} from "@gitmanager/shared-types";

export const COMMANDS = {
  getSettings: "get_settings",
  updateSettings: "update_settings",
  detectGit: "detect_git",
  getDiagnostics: "get_diagnostics",
  listWorkspaces: "list_workspaces",
  createWorkspace: "create_workspace",
  selectDirectory: "select_directory",
  listRepositories: "list_repositories",
  listRepositoryGroups: "list_repository_groups",
  createRepositoryGroup: "create_repository_group",
  renameRepositoryGroup: "rename_repository_group",
  moveRepositoryGroup: "move_repository_group",
  deleteRepositoryGroup: "delete_repository_group",
  assignRepositoryGroup: "assign_repository_group",
  registerRepository: "register_repository",
  listRecentRepositories: "list_recent_repositories",
  listFavoriteRepositories: "list_favorite_repositories",
  toggleFavoriteRepository: "toggle_favorite_repository",
  markRepositoryOpened: "mark_repository_opened",
  completeOnboarding: "complete_onboarding",
  unregisterRepository: "unregister_repository",
  refreshRepositoryMetadata: "refresh_repository_metadata",
  discoverRepositories: "discover_repositories",
  cancelDiscovery: "cancel_discovery",
  getRepositoryStatus: "get_repository_status",
  stageRepositoryPaths: "stage_repository_paths",
  stageAllRepositoryPaths: "stage_all_repository_paths",
  unstageRepositoryPaths: "unstage_repository_paths",
  unstageAllRepositoryPaths: "unstage_all_repository_paths",
  discardRepositoryPaths: "discard_repository_paths",
  discardAllUnstagedChanges: "discard_all_unstaged_changes",
  commitRepository: "commit_repository",
  listRepositoryBranches: "list_repository_branches",
  createRepositoryBranch: "create_repository_branch",
  checkoutRepositoryBranch: "checkout_repository_branch",
  renameRepositoryBranch: "rename_repository_branch",
  deleteRepositoryBranch: "delete_repository_branch",
  listRepositoryRemotes: "list_repository_remotes",
  addRepositoryRemote: "add_repository_remote",
  setRepositoryRemoteUrl: "set_repository_remote_url",
  removeRepositoryRemote: "remove_repository_remote",
  fetchRepository: "fetch_repository",
  pullRepository: "pull_repository",
  pushRepository: "push_repository",
  stashPushRepository: "stash_push_repository",
  stashPopRepository: "stash_pop_repository",
  listRepositoryCommits: "list_repository_commits",
  listCommitFiles: "list_commit_files",
  listWorkspaceContributorActivity: "list_workspace_contributor_activity",
  diffRepositoryPath: "diff_repository_path",
  initRepository: "init_repository",
  cloneRepository: "clone_repository",
  getRepositoryIdentity: "get_repository_identity",
  setRepositoryIdentity: "set_repository_identity",
} as const;

export type CommandName = (typeof COMMANDS)[keyof typeof COMMANDS];

/** Progress event names emitted by the native core. */
export const EVENTS = {
  discoveryProgress: "discovery-progress",
  gitOperationProgress: "git-operation-progress",
} as const;

export interface CommandMap {
  get_settings: { args: void; result: ApplicationSettings };
  update_settings: { args: { patch: UpdateSettingsInput }; result: ApplicationSettings };
  detect_git: { args: void; result: GitInstallation };
  get_diagnostics: { args: void; result: AppDiagnostics };
  list_workspaces: { args: void; result: Workspace[] };
  create_workspace: { args: { input: CreateWorkspaceInput }; result: Workspace };
  select_directory: {
    args: { title?: string | null };
    result: string | null;
  };
  list_repositories: {
    args: { workspaceId?: string | null };
    result: Repository[];
  };
  list_repository_groups: {
    args: { workspaceId: string };
    result: RepositoryGroup[];
  };
  create_repository_group: {
    args: { workspaceId: string; name: string; parentGroupId?: string | null };
    result: RepositoryGroup;
  };
  rename_repository_group: {
    args: { groupId: string; name: string };
    result: RepositoryGroup;
  };
  move_repository_group: {
    args: { groupId: string; parentGroupId?: string | null };
    result: RepositoryGroup;
  };
  delete_repository_group: {
    args: { groupId: string };
    result: void;
  };
  assign_repository_group: {
    args: { repositoryId: string; groupId?: string | null };
    result: void;
  };
  register_repository: {
    args: { input: RegisterRepositoryInput };
    result: Repository;
  };
  list_recent_repositories: { args: { limit?: number }; result: RecentRepository[] };
  list_favorite_repositories: { args: void; result: FavoriteRepository[] };
  toggle_favorite_repository: {
    args: { repositoryId: string };
    result: boolean;
  };
  mark_repository_opened: { args: { repositoryId: string }; result: void };
  complete_onboarding: { args: void; result: ApplicationSettings };
  unregister_repository: { args: { repositoryId: string }; result: void };
  refresh_repository_metadata: {
    args: { repositoryId: string };
    result: Repository;
  };
  discover_repositories: {
    args: {
      workspaceId: string;
      rootPath: string;
      maxDepth?: number;
      autoRegister?: boolean;
      /** Place every imported repo into this existing VORIX folder. */
      groupId?: string | null;
      /** Create/reuse a root VORIX folder with this name for all imports. */
      createGroupName?: string | null;
    };
    result: DiscoveryResult;
  };
  cancel_discovery: { args: { operationId: string }; result: void };
  get_repository_status: {
    args: { repositoryId: string; operationId?: string };
    result: RepositoryStatus;
  };
  stage_repository_paths: {
    args: { repositoryId: string; paths: string[]; operationId?: string };
    result: void;
  };
  stage_all_repository_paths: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
  unstage_repository_paths: {
    args: { repositoryId: string; paths: string[]; operationId?: string };
    result: void;
  };
  unstage_all_repository_paths: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
  discard_repository_paths: {
    args: { repositoryId: string; paths: string[]; operationId?: string };
    result: void;
  };
  discard_all_unstaged_changes: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
  commit_repository: {
    args: {
      repositoryId: string;
      message: string;
      amend?: boolean;
      operationId?: string;
    };
    result: string;
  };
  list_repository_branches: {
    args: { repositoryId: string };
    result: GitBranch[];
  };
  create_repository_branch: {
    args: {
      repositoryId: string;
      name: string;
      checkout?: boolean;
      operationId?: string;
    };
    result: void;
  };
  checkout_repository_branch: {
    args: { repositoryId: string; name: string; operationId?: string };
    result: void;
  };
  rename_repository_branch: {
    args: {
      repositoryId: string;
      oldName: string;
      newName: string;
      operationId?: string;
    };
    result: void;
  };
  delete_repository_branch: {
    args: {
      repositoryId: string;
      name: string;
      force?: boolean;
      operationId?: string;
    };
    result: void;
  };
  list_repository_remotes: {
    args: { repositoryId: string };
    result: GitRemote[];
  };
  add_repository_remote: {
    args: {
      repositoryId: string;
      name: string;
      url: string;
      operationId?: string;
    };
    result: void;
  };
  set_repository_remote_url: {
    args: {
      repositoryId: string;
      name: string;
      url: string;
      operationId?: string;
    };
    result: void;
  };
  remove_repository_remote: {
    args: { repositoryId: string; name: string; operationId?: string };
    result: void;
  };
  fetch_repository: {
    args: {
      repositoryId: string;
      remote?: string | null;
      operationId?: string;
    };
    result: void;
  };
  pull_repository: {
    args: {
      repositoryId: string;
      remote?: string | null;
      branch?: string | null;
      operationId?: string;
    };
    result: void;
  };
  push_repository: {
    args: {
      repositoryId: string;
      remote: string;
      branch: string;
      setUpstream?: boolean;
      operationId?: string;
    };
    result: void;
  };
  stash_push_repository: {
    args: {
      repositoryId: string;
      message?: string | null;
      operationId?: string;
    };
    result: void;
  };
  stash_pop_repository: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
  list_repository_commits: {
    args: HistoryQuery & { repositoryId: string };
    result: CommitHistoryPage;
  };
  list_commit_files: {
    args: { repositoryId: string; commitHash: string };
    result: { path: string; status: string }[];
  };
  list_workspace_contributor_activity: {
    args: { workspaceId: string; maxCommitsPerRepo?: number };
    result: WorkspaceContributorActivity;
  };
  diff_repository_path: {
    args: DiffQuery & { repositoryId: string; operationId?: string };
    result: FileDiff;
  };
  init_repository: {
    args: {
      workspaceId: string;
      path: string;
      bare?: boolean;
      register?: boolean;
      operationId?: string;
    };
    result: { path: string };
  };
  clone_repository: {
    args: { input: CloneRepositoryInput & Record<string, unknown> };
    result: { path: string };
  };
  get_repository_identity: {
    args: { repositoryId: string };
    result: GitIdentity;
  };
  set_repository_identity: {
    args: {
      repositoryId: string;
      input: { name?: string | null; email?: string | null; global: boolean };
    };
    result: GitIdentity;
  };
}

// Re-export unused types that keep contracts discoverable for future screens.
export type { CommitInput };
