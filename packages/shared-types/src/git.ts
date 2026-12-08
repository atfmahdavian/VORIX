import { z } from "zod";

export const BranchStatusSchema = z.object({
  oid: z.string().nullable().optional(),
  head: z.string().nullable().optional(),
  upstream: z.string().nullable().optional(),
  ahead: z.number().int().default(0),
  behind: z.number().int().default(0),
  detached: z.boolean().default(false),
});
export type BranchStatus = z.infer<typeof BranchStatusSchema>;

export const StatusEntryKindSchema = z.enum([
  "ordinary",
  "renamed",
  "copied",
  "unmerged",
  "untracked",
  "ignored",
]);
export type StatusEntryKind = z.infer<typeof StatusEntryKindSchema>;

export const StatusEntrySchema = z.object({
  kind: StatusEntryKindSchema,
  xy: z.string(),
  path: z.string(),
  origPath: z.string().nullable().optional(),
});
export type StatusEntry = z.infer<typeof StatusEntrySchema>;

export const RepositoryStatusSchema = z.object({
  branch: BranchStatusSchema,
  entries: z.array(StatusEntrySchema),
});
export type RepositoryStatus = z.infer<typeof RepositoryStatusSchema>;

export const GitBranchSchema = z.object({
  name: z.string(),
  isCurrent: z.boolean(),
  isRemote: z.boolean(),
  upstream: z.string().nullable().optional(),
});
export type GitBranch = z.infer<typeof GitBranchSchema>;

export const GitRemoteSchema = z.object({
  name: z.string(),
  fetchUrl: z.string(),
  pushUrl: z.string().nullable().optional(),
});
export type GitRemote = z.infer<typeof GitRemoteSchema>;

export const CommitSummarySchema = z.object({
  hash: z.string(),
  shortHash: z.string(),
  subject: z.string(),
  body: z.string().nullable().optional(),
  authorName: z.string(),
  authorEmail: z.string(),
  authoredAt: z.string(),
  parents: z.array(z.string()),
  refs: z.array(z.string()).optional(),
});
export type CommitSummary = z.infer<typeof CommitSummarySchema>;

export const CommitHistoryPageSchema = z.object({
  commits: z.array(CommitSummarySchema),
  nextCursor: z.string().nullable(),
});
export type CommitHistoryPage = z.infer<typeof CommitHistoryPageSchema>;

export const CommitFileChangeSchema = z.object({
  path: z.string(),
  status: z.string(),
});
export type CommitFileChange = z.infer<typeof CommitFileChangeSchema>;

export const ContributorActivitySchema = z.object({
  name: z.string(),
  email: z.string(),
  commits: z.number().int().nonnegative(),
  additions: z.number().int().nonnegative(),
  deletions: z.number().int().nonnegative(),
  changes: z.number().int().nonnegative(),
});
export type ContributorActivity = z.infer<typeof ContributorActivitySchema>;

export const WorkspaceContributorActivitySchema = z.object({
  contributors: z.array(ContributorActivitySchema),
  repositoryCount: z.number().int().nonnegative(),
  scannedRepositoryCount: z.number().int().nonnegative(),
  maxCommitsPerRepo: z.number().int().nonnegative(),
});
export type WorkspaceContributorActivity = z.infer<
  typeof WorkspaceContributorActivitySchema
>;

export const DiffLineSchema = z.object({
  kind: z.string(),
  text: z.string(),
  oldLineNumber: z.number().int().nullable().optional(),
  newLineNumber: z.number().int().nullable().optional(),
});
export type DiffLine = z.infer<typeof DiffLineSchema>;

export const FileDiffSchema = z.object({
  path: z.string(),
  oldPath: z.string().nullable().optional(),
  isBinary: z.boolean(),
  isTruncated: z.boolean(),
  additions: z.number().int(),
  deletions: z.number().int(),
  lines: z.array(DiffLineSchema),
  raw: z.string().optional(),
});
export type FileDiff = z.infer<typeof FileDiffSchema>;

export const DiscoveredRepositorySchema = z.object({
  path: z.string(),
  isBare: z.boolean(),
});
export type DiscoveredRepository = z.infer<typeof DiscoveredRepositorySchema>;

export const DiscoveryResultSchema = z.object({
  discovered: z.array(DiscoveredRepositorySchema),
  registeredIds: z.array(z.string()),
});
export type DiscoveryResult = z.infer<typeof DiscoveryResultSchema>;

export const DiscoveryProgressEventSchema = z.object({
  operationId: z.string(),
  scanned: z.number().int(),
  found: z.number().int(),
  currentPath: z.string().nullable().optional(),
});
export type DiscoveryProgressEvent = z.infer<typeof DiscoveryProgressEventSchema>;

export const GitIdentitySchema = z.object({
  name: z.string().nullable(),
  email: z.string().nullable(),
  scope: z.string(),
});
export type GitIdentity = z.infer<typeof GitIdentitySchema>;

export const OperationProgressSchema = z.object({
  operationId: z.string(),
  kind: z.string(),
  message: z.string(),
  percent: z.number().nullable().optional(),
  done: z.boolean().optional(),
});
export type OperationProgress = z.infer<typeof OperationProgressSchema>;
