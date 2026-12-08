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
}
