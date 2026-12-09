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
  CommitSummary,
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
  GitTag,
  FilePreview,
  GithubAccount,
  GithubAuthStatus,
  GithubProfile,
  GithubIssue,
  GithubPullRequest,
  GitHook,
  GitWorktree,
  CleanupBranch,
  BlameSummary,
  CiCheck,
  CreatedPullRequest,
  LfsStatus,
  SubmoduleInfo,
  HistoryQuery,
  RecentRepository,
  RegisterRepositoryInput,
  Repository,
  RepositoryGroup,
  RepositoryStatus,
  StashEntry,
  UndoCommitResult,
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
  deleteWorkspace: "delete_workspace",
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
  applyRepositoryPatch: "apply_repository_patch",
  commitRepository: "commit_repository",
  undoLastCommitRepository: "undo_last_commit_repository",
  undoUnpushedCommitsRepository: "undo_unpushed_commits_repository",
  revertRepositoryCommit: "revert_repository_commit",
  resetRepositoryToCommit: "reset_repository_to_commit",
  squashUnpushedCommitsRepository: "squash_unpushed_commits_repository",
  listRepositoryBranches: "list_repository_branches",
  createRepositoryBranch: "create_repository_branch",
  checkoutRepositoryBranch: "checkout_repository_branch",
  renameRepositoryBranch: "rename_repository_branch",
  deleteRepositoryBranch: "delete_repository_branch",
  mergeRepositoryBranch: "merge_repository_branch",
  rebaseRepositoryBranch: "rebase_repository_branch",
  listRepositoryCleanupBranches: "list_repository_cleanup_branches",
  listRepositoryWorktrees: "list_repository_worktrees",
  addRepositoryWorktree: "add_repository_worktree",
  removeRepositoryWorktree: "remove_repository_worktree",
  listRepositoryRemotes: "list_repository_remotes",
  addRepositoryRemote: "add_repository_remote",
  setRepositoryRemoteUrl: "set_repository_remote_url",
  removeRepositoryRemote: "remove_repository_remote",
  fetchRepository: "fetch_repository",
  pullRepository: "pull_repository",
  pushRepository: "push_repository",
  listRepositoryStashes: "list_repository_stashes",
  stashPushRepository: "stash_push_repository",
  stashPopRepository: "stash_pop_repository",
  stashApplyRepository: "stash_apply_repository",
  stashDropRepository: "stash_drop_repository",
  listRepositoryCommits: "list_repository_commits",
  listUnpushedRepositoryCommits: "list_unpushed_repository_commits",
  listRepositoryCommitsSince: "list_repository_commits_since",
  getRepositoryBlameSummary: "get_repository_blame_summary",
  listCommitFiles: "list_commit_files",
  listWorkspaceContributorActivity: "list_workspace_contributor_activity",
  diffRepositoryPath: "diff_repository_path",
  initRepository: "init_repository",
  cloneRepository: "clone_repository",
  getRepositoryIdentity: "get_repository_identity",
  setRepositoryIdentity: "set_repository_identity",
  getGlobalIdentity: "get_global_identity",
  setGlobalIdentity: "set_global_identity",
  resolveConflictPaths: "resolve_conflict_paths",
  cherryPickRepositoryCommit: "cherry_pick_repository_commit",
  listRepositoryTags: "list_repository_tags",
  createRepositoryTag: "create_repository_tag",
  deleteRepositoryTag: "delete_repository_tag",
  pushRepositoryTag: "push_repository_tag",
  getRepositoryGitignore: "get_repository_gitignore",
  setRepositoryGitignore: "set_repository_gitignore",
  ignoreRepositoryPaths: "ignore_repository_paths",
  openRepositoryInSystem: "open_repository_in_system",
  readRepositoryFilePreview: "read_repository_file_preview",
  listRepositorySubmodules: "list_repository_submodules",
  getRepositoryLfsStatus: "get_repository_lfs_status",
  listRepositoryPullRequests: "list_repository_pull_requests",
  getGithubAccount: "get_github_account",
  updateGithubProfile: "update_github_profile",
  getGithubAuthStatus: "get_github_auth_status",
  startGithubWebLogin: "start_github_web_login",
  logoutGithub: "logout_github",
  lookupGithubProfile: "lookup_github_profile",
  createRepositoryPullRequest: "create_repository_pull_request",
  checkoutRepositoryPullRequest: "checkout_repository_pull_request",
  listRepositoryCiChecks: "list_repository_ci_checks",
  forkRepositoryOnGithub: "fork_repository_on_github",
  listRepositoryIssues: "list_repository_issues",
  createRepositoryIssue: "create_repository_issue",
  rerunRepositoryCiChecks: "rerun_repository_ci_checks",
  listRepositoryHooks: "list_repository_hooks",
  pullRepositoryLfs: "pull_repository_lfs",
  fetchRepositoryLfs: "fetch_repository_lfs",
} as const;

export type CommandName = (typeof COMMANDS)[keyof typeof COMMANDS];

/** Progress event names emitted by the native core. */
export const EVENTS = {
  discoveryProgress: "discovery-progress",
  gitOperationProgress: "git-operation-progress",
  githubLoginProgress: "github-login-progress",
} as const;

export interface CommandMap {
  get_settings: { args: void; result: ApplicationSettings };
  update_settings: { args: { patch: UpdateSettingsInput }; result: ApplicationSettings };
  detect_git: { args: void; result: GitInstallation };
  get_diagnostics: { args: void; result: AppDiagnostics };
  list_workspaces: { args: void; result: Workspace[] };
  create_workspace: { args: { input: CreateWorkspaceInput }; result: Workspace };
  delete_workspace: { args: { workspaceId: string }; result: void };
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
  apply_repository_patch: {
    args: {
      repositoryId: string;
      patch: string;
      cached?: boolean | null;
      reverse?: boolean | null;
      operationId?: string;
    };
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
  undo_last_commit_repository: {
    args: { repositoryId: string; operationId?: string };
    result: UndoCommitResult;
  };
  undo_unpushed_commits_repository: {
    args: { repositoryId: string; count: number; operationId?: string };
    result: UndoCommitResult;
  };
  revert_repository_commit: {
    args: { repositoryId: string; commitHash: string; operationId?: string };
    result: void;
  };
  reset_repository_to_commit: {
    args: {
      repositoryId: string;
      target: string;
      mode: "soft" | "mixed" | "hard";
      operationId?: string;
    };
    result: void;
  };
  squash_unpushed_commits_repository: {
    args: {
      repositoryId: string;
      count: number;
      message: string;
      operationId?: string;
    };
    result: { commitSha: string };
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
  merge_repository_branch: {
    args: {
      repositoryId: string;
      source: string;
      ffOnly?: boolean;
      operationId?: string;
    };
    result: void;
  };
  rebase_repository_branch: {
    args: {
      repositoryId: string;
      onto?: string | null;
      operationId?: string;
    };
    result: void;
  };
  list_repository_cleanup_branches: {
    args: { repositoryId: string };
    result: CleanupBranch[];
  };
  list_repository_worktrees: {
    args: { repositoryId: string };
    result: GitWorktree[];
  };
  add_repository_worktree: {
    args: {
      repositoryId: string;
      path: string;
      branch?: string | null;
      createBranch?: boolean | null;
      operationId?: string;
    };
    result: void;
  };
  remove_repository_worktree: {
    args: {
      repositoryId: string;
      path: string;
      force?: boolean | null;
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
      strategy?: "ff-only" | "merge" | "rebase" | null;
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
      forceWithLease?: boolean;
      operationId?: string;
    };
    result: void;
  };
  list_repository_stashes: {
    args: { repositoryId: string };
    result: StashEntry[];
  };
  stash_push_repository: {
    args: {
      repositoryId: string;
      message?: string | null;
      includeUntracked?: boolean;
      operationId?: string;
    };
    result: void;
  };
  stash_pop_repository: {
    args: {
      repositoryId: string;
      stashRef?: string | null;
      operationId?: string;
    };
    result: void;
  };
  stash_apply_repository: {
    args: {
      repositoryId: string;
      stashRef?: string | null;
      operationId?: string;
    };
    result: void;
  };
  stash_drop_repository: {
    args: {
      repositoryId: string;
      stashRef: string;
      operationId?: string;
    };
    result: void;
  };
  list_repository_commits: {
    args: HistoryQuery & { repositoryId: string };
    result: CommitHistoryPage;
  };
  list_unpushed_repository_commits: {
    args: { repositoryId: string; limit?: number };
    result: CommitSummary[];
  };
  list_repository_commits_since: {
    args: { repositoryId: string; since: string; limit?: number };
    result: CommitSummary[];
  };
  get_repository_blame_summary: {
    args: { repositoryId: string; path: string };
    result: BlameSummary;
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
  get_global_identity: {
    args: Record<string, never>;
    result: GitIdentity;
  };
  set_global_identity: {
    args: {
      input: { name?: string | null; email?: string | null; global?: boolean };
    };
    result: GitIdentity;
  };
  resolve_conflict_paths: {
    args: {
      repositoryId: string;
      paths: string[];
      strategy: "ours" | "theirs";
      operationId?: string;
    };
    result: void;
  };
  cherry_pick_repository_commit: {
    args: {
      repositoryId: string;
      commitHash: string;
      operationId?: string;
    };
    result: void;
  };
  list_repository_tags: {
    args: { repositoryId: string };
    result: GitTag[];
  };
  create_repository_tag: {
    args: {
      repositoryId: string;
      name: string;
      message?: string | null;
      target?: string | null;
      operationId?: string;
    };
    result: void;
  };
  delete_repository_tag: {
    args: { repositoryId: string; name: string; operationId?: string };
    result: void;
  };
  push_repository_tag: {
    args: {
      repositoryId: string;
      remote: string;
      name: string;
      operationId?: string;
    };
    result: void;
  };
  get_repository_gitignore: {
    args: { repositoryId: string };
    result: string;
  };
  set_repository_gitignore: {
    args: { repositoryId: string; contents: string };
    result: void;
  };
  ignore_repository_paths: {
    args: {
      repositoryId: string;
      patterns: string[];
      paths?: string[] | null;
    };
    result: void;
  };
  open_repository_in_system: {
    args: {
      repositoryId: string;
      action: "reveal" | "terminal" | "editor";
      path?: string | null;
    };
    result: void;
  };
  read_repository_file_preview: {
    args: { repositoryId: string; path: string; commitHash?: string | null };
    result: FilePreview;
  };
  list_repository_submodules: {
    args: { repositoryId: string };
    result: SubmoduleInfo[];
  };
  get_repository_lfs_status: {
    args: { repositoryId: string };
    result: LfsStatus;
  };
  list_repository_pull_requests: {
    args: { repositoryId: string };
    result: GithubPullRequest[];
  };
  get_github_account: {
    args: void;
    result: GithubAccount | null;
  };
  update_github_profile: {
    args: {
      name?: string | null;
      bio?: string | null;
      company?: string | null;
      location?: string | null;
      blog?: string | null;
    };
    result: GithubAccount | null;
  };
  get_github_auth_status: {
    args: void;
    result: GithubAuthStatus;
  };
  start_github_web_login: {
    args: Record<string, never>;
    result: GithubAuthStatus;
  };
  logout_github: {
    args: Record<string, never>;
    result: GithubAuthStatus;
  };
  lookup_github_profile: {
    args: {
      login?: string | null;
      email?: string | null;
    };
    result: GithubProfile | null;
  };
  create_repository_pull_request: {
    args: {
      repositoryId: string;
      title: string;
      body?: string | null;
      base?: string | null;
      draft?: boolean | null;
    };
    result: CreatedPullRequest;
  };
  checkout_repository_pull_request: {
    args: { repositoryId: string; number: number };
    result: void;
  };
  list_repository_ci_checks: {
    args: { repositoryId: string; prNumber?: number | null };
    result: CiCheck[];
  };
  fork_repository_on_github: {
    args: { repositoryId: string };
    result: string;
  };
  list_repository_issues: {
    args: { repositoryId: string; issueState?: string | null };
    result: GithubIssue[];
  };
  create_repository_issue: {
    args: {
      repositoryId: string;
      title: string;
      body?: string | null;
    };
    result: GithubIssue;
  };
  rerun_repository_ci_checks: {
    args: { repositoryId: string; prNumber?: number | null };
    result: void;
  };
  list_repository_hooks: {
    args: { repositoryId: string };
    result: GitHook[];
  };
  pull_repository_lfs: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
  fetch_repository_lfs: {
    args: { repositoryId: string; operationId?: string };
    result: void;
  };
}

// Re-export unused types that keep contracts discoverable for future screens.
export type { CommitInput };
