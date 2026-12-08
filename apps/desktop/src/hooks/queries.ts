import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UpdateSettingsInput } from "@gitmanager/shared-types";
import { nativeApi } from "@/services/native";

export const queryKeys = {
  settings: ["settings"] as const,
  git: ["git"] as const,
  diagnostics: ["diagnostics"] as const,
  workspaces: ["workspaces"] as const,
  repositories: (workspaceId?: string | null) =>
    ["repositories", workspaceId ?? "all"] as const,
  recent: ["recent-repositories"] as const,
  favorites: ["favorite-repositories"] as const,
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

export function useRepositoriesQuery(workspaceId?: string | null) {
  return useQuery({
    queryKey: queryKeys.repositories(workspaceId),
    queryFn: () => nativeApi.listRepositories(workspaceId),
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
