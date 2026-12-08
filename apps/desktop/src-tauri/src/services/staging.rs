use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

pub struct StagingService;

impl StagingService {
    pub async fn stage_paths(
        runner: &GitRunner,
        repo_path: &Path,
        paths: &[String],
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        if paths.is_empty() {
            return Err(AppError::Validation {
                details: "No paths provided to stage.".into(),
            });
        }
        let mut args = vec!["add".into(), "-A".into(), "--".into()];
        args.extend(paths.iter().cloned());
        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn stage_all(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        runner
            .run_checked(GitCommandSpec {
                args: vec!["add".into(), "-A".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn unstage_paths(
        runner: &GitRunner,
        repo_path: &Path,
        paths: &[String],
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        if paths.is_empty() {
            return Err(AppError::Validation {
                details: "No paths provided to unstage.".into(),
            });
        }
        let mut args = vec!["restore".into(), "--staged".into(), "--".into()];
        args.extend(paths.iter().cloned());
        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn unstage_all(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        runner
            .run_checked(GitCommandSpec {
                args: vec!["restore".into(), "--staged".into(), ":/".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    /// Discard unstaged worktree changes for specific paths (destructive).
    pub async fn discard_paths(
        runner: &GitRunner,
        repo_path: &Path,
        paths: &[String],
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        if paths.is_empty() {
            return Err(AppError::Validation {
                details: "No paths provided to discard.".into(),
            });
        }
        // Remove untracked files explicitly, restore tracked paths from HEAD/index.
        let mut tracked = Vec::new();
        for path in paths {
            let tracked_check = runner
                .run(GitCommandSpec {
                    args: vec![
                        "ls-files".into(),
                        "--error-unmatch".into(),
                        "--".into(),
                        path.clone(),
                    ],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel: cancel.clone(),
                    on_stderr_progress: None,
                })
                .await?;
            if tracked_check.exit_code == 0 {
                tracked.push(path.clone());
            } else {
                runner
                    .run_checked(GitCommandSpec {
                        args: vec!["clean".into(), "-f".into(), "--".into(), path.clone()],
                        cwd: Some(repo_path.to_path_buf()),
                        timeout: default_timeout(),
                        cancel: cancel.clone(),
                        on_stderr_progress: progress.clone(),
                    })
                    .await?;
            }
        }
        if !tracked.is_empty() {
            let mut args = vec!["restore".into(), "--worktree".into(), "--".into()];
            args.extend(tracked);
            runner
                .run_checked(GitCommandSpec {
                    args,
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel,
                    on_stderr_progress: progress,
                })
                .await?;
        }
        Ok(())
    }

    /// Discard all unstaged tracked changes (destructive). Does not remove untracked files.
    pub async fn discard_all_unstaged(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        runner
            .run_checked(GitCommandSpec {
                args: vec!["restore".into(), "--worktree".into(), ":/".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }
}
