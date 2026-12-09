use std::path::{Component, Path};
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
        validate_repo_relative_paths(paths)?;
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
        validate_repo_relative_paths(paths)?;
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
        validate_repo_relative_paths(paths)?;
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

    /// Apply a unified patch to the index (`--cached`) and/or reverse it.
    pub async fn apply_patch(
        runner: &GitRunner,
        repo_path: &Path,
        patch: &str,
        cached: bool,
        reverse: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        if patch.trim().is_empty() {
            return Err(AppError::Validation {
                details: "Patch is empty.".into(),
            });
        }
        let tmp = std::env::temp_dir().join(format!(
            "vorix-patch-{}-{}.diff",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_millis())
                .unwrap_or(0)
        ));
        tokio::fs::write(&tmp, patch)
            .await
            .map_err(|err| AppError::Internal {
                details: format!("Could not write patch file: {err}"),
            })?;
        let mut args = vec!["apply".into()];
        if cached {
            args.push("--cached".into());
        }
        if reverse {
            args.push("--reverse".into());
        }
        args.push(tmp.to_string_lossy().into_owned());
        let result = runner
            .run(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await;
        let _ = tokio::fs::remove_file(&tmp).await;
        let output = result?;
        if output.exit_code != 0 {
            return Err(AppError::GitExecutionFailed {
                details: output.stderr.trim().to_string(),
            });
        }
        Ok(())
    }
}

fn validate_repo_relative_paths(paths: &[String]) -> AppResult<()> {
    for path in paths {
        validate_repo_relative_path(path)?;
    }
    Ok(())
}

fn validate_repo_relative_path(path: &str) -> AppResult<()> {
    if path.trim().is_empty() || path.contains('\0') {
        return Err(AppError::Validation {
            details: "Path is empty or invalid.".into(),
        });
    }
    let candidate = Path::new(path);
    if candidate.is_absolute() {
        return Err(AppError::Validation {
            details: "Paths must be repository-relative.".into(),
        });
    }
    if candidate
        .components()
        .any(|component| matches!(component, Component::ParentDir))
    {
        return Err(AppError::Validation {
            details: "Paths must not contain parent-directory segments.".into(),
        });
    }
    Ok(())
}

#[cfg(test)]
mod path_validation_tests {
    use super::validate_repo_relative_path;

    #[test]
    fn accepts_relative_file_paths() {
        assert!(validate_repo_relative_path("src/main.rs").is_ok());
        assert!(validate_repo_relative_path("hello.txt").is_ok());
    }

    #[test]
    fn rejects_absolute_and_parent_paths() {
        assert!(validate_repo_relative_path("/tmp/evil").is_err());
        assert!(validate_repo_relative_path("../secret").is_err());
        assert!(validate_repo_relative_path("foo/../../etc/passwd").is_err());
        assert!(validate_repo_relative_path("").is_err());
    }
}
