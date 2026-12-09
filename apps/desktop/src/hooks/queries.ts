import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DiffQuery, RepositoryStatus, UpdateSettingsInput } from "@gitmanager/shared-types";
import { groupStatusEntries, isWorkingTreeClean } from "@/lib/repository-status";
import { nativeApi } from "@/services/native";
import { useUiStore } from "@/stores/ui-store";

export const queryKeys = {
  settings: ["settings"] as const,
  git: ["git"] as const,
  diagnostics: ["diagnostics"] as const,
  workspaces: ["workspaces"] as const,
  repositories: (workspaceId?: string | null) =>
    ["repositories", workspaceId ?? "all"] as const,
  repositoryGroups: (workspaceId?: string | null) =>
    ["repository-groups", workspaceId ?? "none"] as const,
  recent: ["recent-repositories"] as const,
  favorites: ["favorite-repositories"] as const,
  repositoryStatus: (repositoryId: string) =>
    ["repository-status", repositoryId] as const,
  repositoryBranches: (repositoryId: string) =>
    ["repository-branches", repositoryId] as const,
  repositoryRemotes: (repositoryId: string) =>
    ["repository-remotes", repositoryId] as const,
  repositoryIdentity: (repositoryId: string) =>
    ["repository-identity", repositoryId] as const,
  globalIdentity: ["global-identity"] as const,
  repositoryHistory: (repositoryId: string, search?: string | null) =>
    ["repository-history", repositoryId, search ?? ""] as const,
  repositoryUnpushed: (repositoryId: string) =>
    ["repository-unpushed", repositoryId] as const,
  repositoryStashes: (repositoryId: string) =>
    ["repository-stashes", repositoryId] as const,
  workspaceContributors: (workspaceId?: string | null) =>
    ["workspace-contributors", workspaceId ?? "none"] as const,
  commitFiles: (repositoryId: string, commitHash: string) =>
    ["commit-files", repositoryId, commitHash] as const,
  repositoryDiff: (
    repositoryId: string,
    kind: string,
    path: string | null | undefined,
    commitHash?: string | null,
  ) => ["repository-diff", repositoryId, kind, path ?? "", commitHash ?? ""] as const,
  githubProfile: (login?: string | null, email?: string | null) =>
    ["github-profile", login?.trim().toLowerCase() ?? "", email?.trim().toLowerCase() ?? ""] as const,
  githubAccount: () => ["github-account"] as const,
};

export function useSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => nativeApi.getSettings(),
  });
}

export function useUpdateSettingsMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateSettingsInput) => nativeApi.updateSettings(patch),
    onSuccess: (data) => {
      client.setQueryData(queryKeys.settings, data);
    },
  });
}

export function useGitQuery() {
  return useQuery({
    queryKey: queryKeys.git,
    queryFn: () => nativeApi.detectGit(),
  });
}

export function useDiagnosticsQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.diagnostics,
    queryFn: () => nativeApi.getDiagnostics(),
    enabled,
  });
}

export function useWorkspacesQuery() {
  return useQuery({
    queryKey: queryKeys.workspaces,
    queryFn: () => nativeApi.listWorkspaces(),
  });
}

export function useRepositoryGroupsQuery(workspaceId?: string | null) {
  return useQuery({
    queryKey: queryKeys.repositoryGroups(workspaceId),
    queryFn: () => nativeApi.listRepositoryGroups(workspaceId!),
    enabled: Boolean(workspaceId),
  });
}

export function useRepositoriesQuery(workspaceId?: string | null) {
  return useQuery({
    queryKey: queryKeys.repositories(workspaceId),
    queryFn: () => nativeApi.listRepositories(workspaceId),
  });
}

export function useWorkspaceContributorActivityQuery(workspaceId?: string | null) {
  return useQuery({
    queryKey: queryKeys.workspaceContributors(workspaceId),
    queryFn: () => nativeApi.listWorkspaceContributorActivity(workspaceId!),
    enabled: Boolean(workspaceId),
    staleTime: 60_000,
  });
}

export function useRecentRepositoriesQuery() {
  return useQuery({
    queryKey: queryKeys.recent,
    queryFn: () => nativeApi.listRecentRepositories(8),
  });
}

export function useFavoriteRepositoriesQuery() {
  return useQuery({
    queryKey: queryKeys.favorites,
    queryFn: () => nativeApi.listFavoriteRepositories(),
  });
}

function statusHasConflicts(status: RepositoryStatus | undefined): boolean {
  if (!status) return false;
  return groupStatusEntries(status.entries).conflicted.length > 0;
}

export function useRepositoryStatusQuery(repositoryId: string | null) {
  const currentView = useUiStore((s) => s.currentView);
  const enabled = Boolean(repositoryId);

  return useQuery({
    queryKey: queryKeys.repositoryStatus(repositoryId ?? ""),
    queryFn: () => nativeApi.getRepositoryStatus(repositoryId!),
    enabled,
    refetchInterval: (query) => {
      if (!enabled) return false;
      if (statusHasConflicts(query.state.data)) return 2_000;
      if (currentView === "repository") return 5_000;
      return false;
    },
  });
}

export type LibraryRepoSync = {
  branch: string | null;
  dirty: boolean;
  ahead: number;
  behind: number;
  conflicted: number;
};

/** Lightweight sync badges for every library repo (after fetch/pull). */
export function useLibrarySyncStatuses(repositoryIds: string[]) {
  const queries = useQueries({
    queries: repositoryIds.map((repositoryId) => ({
      queryKey: queryKeys.repositoryStatus(repositoryId),
      queryFn: () => nativeApi.getRepositoryStatus(repositoryId),
      staleTime: 12_000,
      refetchOnWindowFocus: true,
    })),
  });

  const byId: Record<string, LibraryRepoSync> = {};
  repositoryIds.forEach((id, index) => {
    const data = queries[index]?.data;
    if (!data) return;
    const grouped = groupStatusEntries(data.entries);
    byId[id] = {
      branch: data.branch.head ?? null,
      dirty: !isWorkingTreeClean(data),
      ahead: data.branch.ahead,
      behind: data.branch.behind,
      conflicted: grouped.conflicted.length,
    };
  });

  const behindCount = Object.values(byId).filter((s) => s.behind > 0).length;
  const conflictCount = Object.values(byId).filter((s) => s.conflicted > 0).length;

  return { byId, behindCount, conflictCount, queries };
}

export function useRepositoryBranchesQuery(repositoryId: string | null) {
  return useQuery({
    queryKey: queryKeys.repositoryBranches(repositoryId ?? ""),
    queryFn: () => nativeApi.listRepositoryBranches(repositoryId!),
    enabled: Boolean(repositoryId),
  });
}

export function useRepositoryRemotesQuery(repositoryId: string | null) {
  return useQuery({
    queryKey: queryKeys.repositoryRemotes(repositoryId ?? ""),
    queryFn: () => nativeApi.listRepositoryRemotes(repositoryId!),
    enabled: Boolean(repositoryId),
  });
}

export function useRepositoryIdentityQuery(repositoryId: string | null) {
  return useQuery({
    queryKey: queryKeys.repositoryIdentity(repositoryId ?? ""),
    queryFn: () => nativeApi.getRepositoryIdentity(repositoryId!),
    enabled: Boolean(repositoryId),
  });
}

export function useGlobalIdentityQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.globalIdentity,
    queryFn: () => nativeApi.getGlobalIdentity(),
    enabled,
  });
}

export function useRepositoryHistoryQuery(
  repositoryId: string | null,
  search?: string | null,
) {
  return useQuery({
    queryKey: queryKeys.repositoryHistory(repositoryId ?? "", search),
    queryFn: () =>
      nativeApi.listRepositoryCommits(repositoryId!, {
        limit: 50,
        search: search?.trim() ? search.trim() : null,
      }),
    enabled: Boolean(repositoryId),
  });
}

export function useRepositoryUnpushedQuery(
  repositoryId: string | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.repositoryUnpushed(repositoryId ?? ""),
    queryFn: () => nativeApi.listUnpushedRepositoryCommits(repositoryId!, 100),
    enabled: Boolean(repositoryId) && enabled,
    refetchInterval: enabled ? 8_000 : false,
  });
}

export function useRepositoryStashesQuery(repositoryId: string | null) {
  return useQuery({
    queryKey: queryKeys.repositoryStashes(repositoryId ?? ""),
    queryFn: () => nativeApi.listRepositoryStashes(repositoryId!),
    enabled: Boolean(repositoryId),
    refetchInterval: 15_000,
  });
}

export function useCommitFilesQuery(repositoryId: string | null, commitHash: string | null) {
  return useQuery({
    queryKey: queryKeys.commitFiles(repositoryId ?? "", commitHash ?? ""),
    queryFn: () => nativeApi.listCommitFiles(repositoryId!, commitHash!),
    enabled: Boolean(repositoryId && commitHash),
  });
}

export function useRepositoryDiffQuery(
  repositoryId: string | null,
  query: DiffQuery | null,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.repositoryDiff(
      repositoryId ?? "",
      query?.kind ?? "unstaged",
      query?.path,
      query?.commitHash,
    ),
    queryFn: () => nativeApi.diffRepositoryPath(repositoryId!, query!),
    enabled: Boolean(repositoryId && query && enabled),
  });
}

export function useGithubAccountQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.githubAccount(),
    queryFn: () => nativeApi.getGithubAccount(),
    enabled,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUpdateGithubProfileMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: {
      name?: string | null;
      bio?: string | null;
      company?: string | null;
      location?: string | null;
      blog?: string | null;
    }) => nativeApi.updateGithubProfile(patch),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: queryKeys.githubAccount() });
    },
  });
}

export function useGithubProfileQuery(input: {
  login?: string | null;
  email?: string | null;
  enabled?: boolean;
}) {
  const login = input.login?.trim() || null;
  const email = input.email?.trim() || null;
  return useQuery({
    queryKey: queryKeys.githubProfile(login, email),
    queryFn: () => nativeApi.lookupGithubProfile({ login, email }),
    enabled: (input.enabled ?? true) && Boolean(login || email),
    staleTime: 60 * 60 * 1000,
    gcTime: 6 * 60 * 60 * 1000,
    retry: false,
  });
}

export function useInvalidateRepositoryQueries() {
  const client = useQueryClient();
  return async (repositoryId: string, workspaceId?: string | null) => {
    await Promise.all([
      client.invalidateQueries({ queryKey: queryKeys.repositoryStatus(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryBranches(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryRemotes(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryIdentity(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryHistory(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryUnpushed(repositoryId) }),
      client.invalidateQueries({ queryKey: queryKeys.repositoryStashes(repositoryId) }),
      client.invalidateQueries({ queryKey: ["repository-diff", repositoryId] }),
      client.invalidateQueries({ queryKey: ["commit-files", repositoryId] }),
      client.invalidateQueries({ queryKey: queryKeys.repositories(workspaceId) }),
      client.invalidateQueries({ queryKey: queryKeys.recent }),
    ]);
  };
}