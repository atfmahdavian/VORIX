import { z } from "zod";

export const DiscoverRepositoriesInputSchema = z.object({
  rootPath: z.string().min(1),
  maxDepth: z.number().int().min(1).max(32).default(6),
  excludeNames: z.array(z.string()).optional(),
  workspaceId: z.string().uuid().nullable().optional(),
});
export type DiscoverRepositoriesInput = z.infer<
  typeof DiscoverRepositoriesInputSchema
>;

export const CloneRepositoryInputSchema = z.object({
  workspaceId: z.string().uuid(),
  sourceUrl: z.string().min(1),
  targetPath: z.string().min(1),
  bare: z.boolean().optional(),
  register: z.boolean().optional(),
  operationId: z.string().optional(),
});
export type CloneRepositoryInput = z.infer<typeof CloneRepositoryInputSchema>;

export const InitRepositoryInputSchema = z.object({
  path: z.string().min(1),
  bare: z.boolean().default(false),
  workspaceId: z.string().uuid(),
  allowNonEmpty: z.boolean().default(false),
  name: z.string().optional(),
});
export type InitRepositoryInput = z.infer<typeof InitRepositoryInputSchema>;

export const CommitInputSchema = z.object({
  repositoryPath: z.string().min(1),
  message: z.string().min(1),
  amend: z.boolean().default(false),
});
export type CommitInput = z.infer<typeof CommitInputSchema>;

export const BranchCreateInputSchema = z.object({
  repositoryPath: z.string().min(1),
  name: z.string().min(1),
  checkout: z.boolean().default(true),
});
export type BranchCreateInput = z.infer<typeof BranchCreateInputSchema>;

export const HistoryQuerySchema = z.object({
  limit: z.number().int().min(1).max(200).optional(),
  cursor: z.string().nullable().optional(),
  search: z.string().nullable().optional(),
});
export type HistoryQuery = z.infer<typeof HistoryQuerySchema>;

export const DiffQuerySchema = z.object({
  kind: z.enum(["unstaged", "staged", "commit"]),
  path: z.string().nullable().optional(),
  commitHash: z.string().nullable().optional(),
  maxBytes: z.number().int().optional(),
});
export type DiffQuery = z.infer<typeof DiffQuerySchema>;

export const RemoteMutationSchema = z.object({
  repositoryPath: z.string().min(1),
  name: z.string().min(1),
  url: z.string().min(1).optional(),
});
export type RemoteMutation = z.infer<typeof RemoteMutationSchema>;
