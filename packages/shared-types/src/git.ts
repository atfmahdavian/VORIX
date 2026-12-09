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

export const UndoCommitResultSchema = z.object({
  commitSha: z.string(),
  message: z.string(),
});
export type UndoCommitResult = z.infer<typeof UndoCommitResultSchema>;

export const StashEntrySchema = z.object({
  index: z.number().int().nonnegative(),
  reflogSelector: z.string(),
  message: z.string(),
  createdAt: z.string(),
  /** Stable stash commit hash — used for pins/spaces metadata. */
  commitHash: z.string().optional().default(""),
  /** Branch the stash was created on, when Git embeds it in the message. */
  branch: z.string().optional().nullable(),
});
export type StashEntry = z.infer<typeof StashEntrySchema>;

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

export const GitTagSchema = z.object({
  name: z.string(),
  target: z.string(),
  message: z.string().nullable().optional(),
  isAnnotated: z.boolean(),
});
export type GitTag = z.infer<typeof GitTagSchema>;

export const FilePreviewSchema = z.object({
  path: z.string(),
  mime: z.string(),
  isImage: z.boolean(),
  base64: z.string().nullable().optional(),
  text: z.string().nullable().optional(),
  size: z.number().nonnegative(),
});
export type FilePreview = z.infer<typeof FilePreviewSchema>;

export const SubmoduleInfoSchema = z.object({
  name: z.string(),
  path: z.string(),
  url: z.string().nullable().optional(),
  head: z.string().nullable().optional(),
});
export type SubmoduleInfo = z.infer<typeof SubmoduleInfoSchema>;

export const LfsStatusSchema = z.object({
  tracked: z.boolean(),
  filterCount: z.number().int().nonnegative(),
});
export type LfsStatus = z.infer<typeof LfsStatusSchema>;

export const GithubPullRequestSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  url: z.string(),
  author: z.string().nullable().optional(),
  headRef: z.string().nullable().optional(),
  baseRef: z.string().nullable().optional(),
  isDraft: z.boolean(),
});
export type GithubPullRequest = z.infer<typeof GithubPullRequestSchema>;

export const GithubAuthStatusSchema = z.object({
  loggedIn: z.boolean(),
  account: z.string().nullable().optional(),
  protocol: z.string().nullable().optional(),
  detail: z.string().nullable().optional(),
  cliInstalled: z.boolean().optional(),
});
export type GithubAuthStatus = z.infer<typeof GithubAuthStatusSchema>;

export const GithubLoginProgressEventSchema = z.object({
  userCode: z.string().nullable().optional(),
  verificationUri: z.string().nullable().optional(),
  browserOpened: z.boolean(),
  message: z.string(),
});
export type GithubLoginProgressEvent = z.infer<typeof GithubLoginProgressEventSchema>;

export const GithubProfileSchema = z.object({
  login: z.string(),
  name: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  avatarUrl: z.string(),
  htmlUrl: z.string(),
  email: z.string().nullable().optional(),
});
export type GithubProfile = z.infer<typeof GithubProfileSchema>;

export const GithubAccountSchema = z.object({
  login: z.string(),
  name: z.string().nullable().optional(),
  avatarUrl: z.string(),
  htmlUrl: z.string(),
  bio: z.string().nullable().optional(),
  company: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  blog: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  followers: z.number(),
  publicRepos: z.number(),
  createdAt: z.string().nullable().optional(),
  host: z.string(),
});
export type GithubAccount = z.infer<typeof GithubAccountSchema>;

export const CiCheckSchema = z.object({
  name: z.string(),
  state: z.string(),
  bucket: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
});
export type CiCheck = z.infer<typeof CiCheckSchema>;

export const CreatedPullRequestSchema = z.object({
  number: z.number().int().nonnegative(),
  url: z.string(),
  title: z.string(),
});
export type CreatedPullRequest = z.infer<typeof CreatedPullRequestSchema>;

export const GithubIssueSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  url: z.string(),
  author: z.string().nullable().optional(),
  state: z.string(),
});
export type GithubIssue = z.infer<typeof GithubIssueSchema>;

export const GitHookSchema = z.object({
  name: z.string(),
  path: z.string(),
  executable: z.boolean(),
});
export type GitHook = z.infer<typeof GitHookSchema>;

export const GitWorktreeSchema = z.object({
  path: z.string(),
  head: z.string().nullable().optional(),
  branch: z.string().nullable().optional(),
  isBare: z.boolean(),
  isDetached: z.boolean(),
});
export type GitWorktree = z.infer<typeof GitWorktreeSchema>;

export const CleanupBranchSchema = z.object({
  name: z.string(),
  reason: z.string(),
  merged: z.boolean(),
  gone: z.boolean(),
});
export type CleanupBranch = z.infer<typeof CleanupBranchSchema>;

export const BlameAuthorSchema = z.object({
  name: z.string(),
  email: z.string(),
  lines: z.number().int().nonnegative(),
});
export type BlameAuthor = z.infer<typeof BlameAuthorSchema>;

export const BlameSummarySchema = z.object({
  path: z.string(),
  totalLines: z.number().int().nonnegative(),
  authors: z.array(BlameAuthorSchema),
});
export type BlameSummary = z.infer<typeof BlameSummarySchema>;

export const OperationProgressSchema = z.object({
  operationId: z.string(),
  kind: z.string(),
  message: z.string(),
  percent: z.number().nullable().optional(),
  done: z.boolean().optional(),
});
export type OperationProgress = z.infer<typeof OperationProgressSchema>;
