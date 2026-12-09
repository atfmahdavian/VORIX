use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitResult {
    pub commit_sha: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UndoCommitResult {
    /// SHA of the commit that was undone.
    pub commit_sha: String,
    /// Full commit message restored into the composer.
    pub message: String,
}

pub struct CommitService;

impl CommitService {
    /// Creates a commit from the current index only (`git commit` without `-a`).
    /// When `amend` is true, uses `git commit --amend` without auto-staging.
    pub async fn commit(
        runner: &GitRunner,
        repo_path: &Path,
        message: &str,
        amend: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<CommitResult> {
        let trimmed = message.trim();
        if trimmed.is_empty() {
            return Err(AppError::Validation {
                details: "Commit message cannot be empty.".into(),
            });
        }

        if amend {
            ensure_amend_is_safe(runner, repo_path).await?;
        }

        let mut args = vec!["commit".into()];
        if amend {
            args.push("--amend".into());
        }
        args.push("-m".into());
        args.push(trimmed.to_string());

        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;

        let sha_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["rev-parse".into(), "HEAD".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        Ok(CommitResult {
            commit_sha: sha_output.stdout.trim().to_string(),
        })
    }

    /// Soft-reset the tip commit when it has not been pushed (`git reset --soft HEAD~1`).
    /// Keeps the changes staged, like GitHub Desktop's Undo.
    pub async fn undo_last_commit(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<UndoCommitResult> {
        ensure_head_is_undoable(runner, repo_path).await?;

        let sha_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["rev-parse".into(), "HEAD".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let commit_sha = sha_output.stdout.trim().to_string();

        let message_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["log".into(), "-1".into(), "--pretty=format:%B".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let message = message_output.stdout.trim_end_matches('\n').to_string();

        let parent_check = runner
            .run(GitCommandSpec::with_default_timeout(
                vec!["rev-parse".into(), "--verify".into(), "HEAD^".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        if parent_check.exit_code == 0 {
            runner
                .run_checked(GitCommandSpec {
                    args: vec!["reset".into(), "--soft".into(), "HEAD~1".into()],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel,
                    on_stderr_progress: progress,
                })
                .await?;
        } else {
            // Root commit: delete HEAD ref, keep index + working tree.
            runner
                .run_checked(GitCommandSpec {
                    args: vec!["update-ref".into(), "-d".into(), "HEAD".into()],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel,
                    on_stderr_progress: progress,
                })
                .await?;
        }

        Ok(UndoCommitResult {
            commit_sha,
            message,
        })
    }

    /// Soft-reset the last `count` unpushed commits (`git reset --soft HEAD~N` or `@{upstream}`).
    /// Keeps the combined changes staged. Never rewrites commits that are already on upstream.
    pub async fn undo_unpushed_commits(
        runner: &GitRunner,
        repo_path: &Path,
        count: u32,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<UndoCommitResult> {
        if count == 0 {
            return Err(AppError::Validation {
                details: "Choose at least one commit to undo.".into(),
            });
        }
        if count == 1 {
            return Self::undo_last_commit(runner, repo_path, cancel, progress).await;
        }

        ensure_head_is_undoable(runner, repo_path).await?;

        let upstream = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "rev-parse".into(),
                    "--verify".into(),
                    "--quiet".into(),
                    "@{upstream}".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if upstream.exit_code != 0 {
            return Err(AppError::Validation {
                details: "Set an upstream branch before undoing multiple local commits.".into(),
            });
        }

        let ahead_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec![
                    "rev-list".into(),
                    "--count".into(),
                    "@{upstream}..HEAD".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let ahead: u32 = ahead_output.stdout.trim().parse().unwrap_or(0);
        if ahead == 0 {
            return Err(AppError::Validation {
                details: "There are no unpushed commits to undo.".into(),
            });
        }
        if count > ahead {
            return Err(AppError::Validation {
                details: format!(
                    "Only {ahead} unpushed commit{} — cannot undo {count}.",
                    if ahead == 1 { "" } else { "s" }
                ),
            });
        }

        let sha_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["rev-parse".into(), "HEAD".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let commit_sha = sha_output.stdout.trim().to_string();

        let message_output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["log".into(), "-1".into(), "--pretty=format:%B".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let message = message_output.stdout.trim_end_matches('\n').to_string();

        let target = if count == ahead {
            "@{upstream}".to_string()
        } else {
            format!("HEAD~{count}")
        };

        runner
            .run_checked(GitCommandSpec {
                args: vec!["reset".into(), "--soft".into(), target],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;

        Ok(UndoCommitResult {
            commit_sha,
            message,
        })
    }

    /// `git revert --no-edit <hash>` onto HEAD.
    pub async fn revert_commit(
        runner: &GitRunner,
        repo_path: &Path,
        commit_hash: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let hash = commit_hash.trim();
        if hash.is_empty() {
            return Err(AppError::Validation {
                details: "Commit hash is required.".into(),
            });
        }
        let output = runner
            .run(GitCommandSpec {
                args: vec![
                    "revert".into(),
                    "--no-edit".into(),
                    hash.into(),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        if output.exit_code != 0 {
            let details = output.stderr.trim().to_string();
            if details.to_lowercase().contains("conflict") {
                return Err(AppError::Conflict { details });
            }
            return Err(AppError::GitExecutionFailed { details });
        }
        Ok(())
    }

    /// Reset HEAD to `target` with soft|mixed|hard. Soft/mixed refuse when HEAD is already on upstream.
    pub async fn reset_to(
        runner: &GitRunner,
        repo_path: &Path,
        target: &str,
        mode: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let target = target.trim();
        if target.is_empty() {
            return Err(AppError::Validation {
                details: "Reset target is required.".into(),
            });
        }
        let flag = match mode.trim() {
            "soft" => "--soft",
            "mixed" => "--mixed",
            "hard" => "--hard",
            _ => {
                return Err(AppError::Validation {
                    details: "Reset mode must be soft, mixed, or hard.".into(),
                });
            }
        };

        let ancestor = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "merge-base".into(),
                    "--is-ancestor".into(),
                    target.into(),
                    "HEAD".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if ancestor.exit_code != 0 {
            return Err(AppError::Validation {
                details: "Reset target must be an ancestor of HEAD.".into(),
            });
        }

        if flag != "--hard" {
            ensure_head_is_undoable(runner, repo_path).await?;
        }

        runner
            .run_checked(GitCommandSpec {
                args: vec!["reset".into(), flag.into(), target.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    /// Squash the last `count` unpushed commits into one new commit.
    pub async fn squash_unpushed(
        runner: &GitRunner,
        repo_path: &Path,
        count: u32,
        message: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<CommitResult> {
        let trimmed = message.trim();
        if trimmed.is_empty() {
            return Err(AppError::Validation {
                details: "Squash commit message cannot be empty.".into(),
            });
        }
        if count < 2 {
            return Err(AppError::Validation {
                details: "Squash requires at least 2 commits.".into(),
            });
        }

        ensure_head_is_undoable(runner, repo_path).await?;

        let upstream = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "rev-parse".into(),
                    "--verify".into(),
                    "--quiet".into(),
                    "@{upstream}".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        let (ahead, target) = if upstream.exit_code == 0 {
            let ahead_output = runner
                .run_checked(GitCommandSpec::with_default_timeout(
                    vec![
                        "rev-list".into(),
                        "--count".into(),
                        "@{upstream}..HEAD".into(),
                    ],
                    Some(repo_path.to_path_buf()),
                ))
                .await?;
            let ahead: u32 = ahead_output.stdout.trim().parse().unwrap_or(0);
            if count > ahead {
                return Err(AppError::Validation {
                    details: format!(
                        "Only {ahead} unpushed commit{} — cannot squash {count}.",
                        if ahead == 1 { "" } else { "s" }
                    ),
                });
            }
            let target = if count == ahead {
                "@{upstream}".to_string()
            } else {
                format!("HEAD~{count}")
            };
            (ahead, target)
        } else {
            let count_output = runner
                .run_checked(GitCommandSpec::with_default_timeout(
                    vec!["rev-list".into(), "--count".into(), "HEAD".into()],
                    Some(repo_path.to_path_buf()),
                ))
                .await?;
            let ahead: u32 = count_output.stdout.trim().parse().unwrap_or(0);
            if count > ahead {
                return Err(AppError::Validation {
                    details: format!("Only {ahead} commit(s) available to squash."),
                });
            }
            (ahead, format!("HEAD~{count}"))
        };

        let _ = ahead;
        runner
            .run_checked(GitCommandSpec {
                args: vec!["reset".into(), "--soft".into(), target],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel: cancel.clone(),
                on_stderr_progress: progress.clone(),
            })
            .await?;

        Self::commit(runner, repo_path, trimmed, false, cancel, progress).await
    }
}

async fn ensure_amend_is_safe(runner: &GitRunner, repo_path: &Path) -> AppResult<()> {
    let head = runner
        .run(GitCommandSpec::with_default_timeout(
            vec!["rev-parse".into(), "--verify".into(), "HEAD".into()],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if head.exit_code != 0 {
        return Err(AppError::Validation {
            details: "There is no commit to amend.".into(),
        });
    }
    let upstream = runner
        .run(GitCommandSpec::with_default_timeout(
            vec![
                "rev-parse".into(),
                "--verify".into(),
                "--quiet".into(),
                "@{upstream}".into(),
            ],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if upstream.exit_code != 0 {
        return Ok(());
    }
    let ancestor = runner
        .run(GitCommandSpec::with_default_timeout(
            vec![
                "merge-base".into(),
                "--is-ancestor".into(),
                "HEAD".into(),
                "@{upstream}".into(),
            ],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if ancestor.exit_code == 0 {
        return Err(AppError::Validation {
            details: "Cannot amend a commit that has already been pushed. VORIX will not rewrite published history.".into(),
        });
    }
    Ok(())
}

async fn ensure_head_is_undoable(runner: &GitRunner, repo_path: &Path) -> AppResult<()> {
    let head = runner
        .run(GitCommandSpec::with_default_timeout(
            vec!["rev-parse".into(), "--verify".into(), "HEAD".into()],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if head.exit_code != 0 {
        return Err(AppError::Validation {
            details: "There is no commit to undo.".into(),
        });
    }

    let detached = runner
        .run(GitCommandSpec::with_default_timeout(
            vec![
                "symbolic-ref".into(),
                "-q".into(),
                "HEAD".into(),
            ],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if detached.exit_code != 0 {
        return Err(AppError::Validation {
            details: "Cannot undo while HEAD is detached.".into(),
        });
    }

    let upstream = runner
        .run(GitCommandSpec::with_default_timeout(
            vec![
                "rev-parse".into(),
                "--verify".into(),
                "--quiet".into(),
                "@{upstream}".into(),
            ],
            Some(repo_path.to_path_buf()),
        ))
        .await?;

    // No upstream → purely local tip; safe to undo.
    if upstream.exit_code != 0 {
        return Ok(());
    }

    // If HEAD is already reachable from upstream, it was pushed.
    let ancestor = runner
        .run(GitCommandSpec::with_default_timeout(
            vec![
                "merge-base".into(),
                "--is-ancestor".into(),
                "HEAD".into(),
                "@{upstream}".into(),
            ],
            Some(repo_path.to_path_buf()),
        ))
        .await?;
    if ancestor.exit_code == 0 {
        return Err(AppError::Validation {
            details: "Cannot undo a commit that has already been pushed. VORIX will not rewrite published history.".into(),
        });
    }

    Ok(())
}
