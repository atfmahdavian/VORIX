import { z } from "zod";

export const WorkspaceSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  rootPath: z.string().min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Workspace = z.infer<typeof WorkspaceSchema>;

export const RepositoryGroupSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  name: z.string().min(1),
  parentGroupId: z.string().uuid().nullable(),
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type RepositoryGroup = z.infer<typeof RepositoryGroupSchema>;

export const RepositorySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  path: z.string().min(1),
  remoteUrl: z.string().nullable(),
  groupId: z.string().uuid().nullable(),
  isBare: z.boolean().optional(),
  lastScannedAt: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Repository = z.infer<typeof RepositorySchema>;

export const RecentRepositorySchema = z.object({
  repositoryId: z.string().uuid(),
  openedAt: z.string(),
  repository: RepositorySchema.optional(),
});

export type RecentRepository = z.infer<typeof RecentRepositorySchema>;

export const FavoriteRepositorySchema = z.object({
  repositoryId: z.string().uuid(),
  createdAt: z.string(),
  repository: RepositorySchema.optional(),
});

export type FavoriteRepository = z.infer<typeof FavoriteRepositorySchema>;

export const CreateWorkspaceInputSchema = z.object({
  name: z.string().min(1).max(120),
  /** Optional folder. A workspace only groups repositories. */
  rootPath: z.string().min(1).optional(),
});

export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceInputSchema>;

export const RegisterRepositoryInputSchema = z.object({
  path: z.string().min(1),
  workspaceId: z.string().uuid(),
  groupId: z.string().uuid().nullable().optional(),
  name: z.string().min(1).max(200).optional(),
});

export type RegisterRepositoryInput = z.infer<
  typeof RegisterRepositoryInputSchema
>;
