use std::path::{Path, PathBuf};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{long_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InitRepositoryResult {
    pub path: PathBuf,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CloneRepositoryResult {
    pub path: PathBuf,
}

pub struct CloneService;

impl CloneService {
    pub async fn init_repository(
        runner: &GitRunner,
        path: &Path,
        bare: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<InitRepositoryResult> {
        if path.exists() {
            if path.join(".git").exists() {
                return Err(AppError::AlreadyExists {
                    details: "This folder already contains a Git repository.".into(),
                });
            }
            // An existing project folder is the normal case: `git init` keeps the files.
            // A bare repository has no working tree, so it needs an empty folder.
            if bare && std::fs::read_dir(path)?.next().is_some() {
                return Err(AppError::Validation {
                    details: "A bare repository needs an empty folder.".into(),
                });
            }
        }
        std::fs::create_dir_all(path)?;

        let mut args = vec!["init".into()];
        if bare {
            args.push("--bare".into());
        }
        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;

        Ok(InitRepositoryResult {
            path: path.to_path_buf(),
        })
    }

    pub async fn clone_repository(
        runner: &GitRunner,
        source_url: &str,
        target_path: &Path,
        bare: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<CloneRepositoryResult> {
        let source = source_url.trim();
        if source.is_empty() {
            return Err(AppError::Validation {
                details: "Clone source URL cannot be empty.".into(),
            });
        }
        if target_path.exists() {
            return Err(AppError::AlreadyExists {
                details: "Target path already exists.".into(),
            });
        }

        let parent = target_path.parent().ok_or_else(|| AppError::Validation {
            details: "Invalid target path.".into(),
        })?;
        std::fs::create_dir_all(parent)?;

        let mut args = vec!["clone".into()];
        if bare {
            args.push("--bare".into());
        }
        args.push(source.to_string());
        args.push(target_path.display().to_string());

        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(parent.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;

        Ok(CloneRepositoryResult {
            path: target_path.to_path_buf(),
        })
    }
}
