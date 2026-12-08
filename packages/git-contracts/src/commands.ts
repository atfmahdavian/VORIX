/**
 * Typed contracts for Tauri IPC commands.
 * Keep in sync with Rust `commands` modules.
 */
import type {
  AppDiagnostics,
  ApplicationSettings,
  CreateWorkspaceInput,
  FavoriteRepository,
  GitInstallation,
  RecentRepository,
  RegisterRepositoryInput,
  Repository,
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
  registerRepository: "register_repository",
  listRecentRepositories: "list_recent_repositories",
  listFavoriteRepositories: "list_favorite_repositories",
  toggleFavoriteRepository: "toggle_favorite_repository",
  markRepositoryOpened: "mark_repository_opened",
  completeOnboarding: "complete_onboarding",
} as const;

export type CommandName = (typeof COMMANDS)[keyof typeof COMMANDS];

export interface CommandMap {
  get_settings: { args: void; result: ApplicationSettings };
  update_settings: { args: { patch: UpdateSettingsInput }; result: ApplicationSettings };
  detect_git: { args: void; result: GitInstallation };
  get_diagnostics: { args: void; result: AppDiagnostics };
  list_workspaces: { args: void; result: Workspace[] };
  create_workspace: { args: { input: CreateWorkspaceInput }; result: Workspace };
  select_directory: { args: void; result: string | null };
  list_repositories: {
    args: { workspaceId?: string | null };
    result: Repository[];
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
}
