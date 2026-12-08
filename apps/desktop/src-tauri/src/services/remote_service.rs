use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{
    default_timeout, long_timeout, GitCommandSpec, GitRunner, StderrProgressCallback,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteInfo {
    pub name: String,
    pub fetch_url: String,
    pub push_url: Option<String>,
}

pub struct RemoteService;

impl RemoteService {
    pub async fn list_remotes(runner: &GitRunner, repo_path: &Path) -> AppResult<Vec<RemoteInfo>> {
        let output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["remote".into(), "-v".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        let mut remotes: Vec<RemoteInfo> = Vec::new();
        for line in output.stdout.lines() {
            let Some((name, rest)) = line.split_once('\t') else {
                continue;
            };
            let mut parts = rest.split_whitespace();
            let Some(url) = parts.next() else { continue };
            let kind = parts.next().unwrap_or("");
            if let Some(existing) = remotes.iter_mut().find(|r| r.name == name) {
                if kind.contains("push") {
                    existing.push_url = Some(url.to_string());
                } else {
                    existing.fetch_url = url.to_string();
                }
            } else {
                remotes.push(RemoteInfo {
                    name: name.to_string(),
                    fetch_url: url.to_string(),
                    push_url: if kind.contains("push") {
                        Some(url.to_string())
                    } else {
                        None
                    },
                });
            }
        }
        Ok(remotes)
    }

    pub async fn add_remote(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        url: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        validate_remote_name(name)?;
        validate_remote_url(url)?;
        runner
            .run_checked(GitCommandSpec {
                args: vec!["remote".into(), "add".into(), name.into(), url.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn set_remote_url(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        url: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        validate_remote_name(name)?;
        validate_remote_url(url)?;
        runner
            .run_checked(GitCommandSpec {
                args: vec!["remote".into(), "set-url".into(), name.into(), url.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn remove_remote(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        validate_remote_name(name)?;
        runner
            .run_checked(GitCommandSpec {
                args: vec!["remote".into(), "remove".into(), name.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn fetch(
        runner: &GitRunner,
        repo_path: &Path,
        remote: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let mut args = vec!["fetch".into()];
        if let Some(remote) = remote.map(str::trim).filter(|v| !v.is_empty()) {
            args.push(remote.to_string());
        }
        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn pull(
        runner: &GitRunner,
        repo_path: &Path,
        remote: Option<&str>,
        branch: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        // Never auto-rebase or force; leave conflicts for the user.
        let mut args = vec!["pull".into(), "--ff-only".into()];
        if let Some(remote) = remote.map(str::trim).filter(|v| !v.is_empty()) {
            args.push(remote.to_string());
            if let Some(branch) = branch.map(str::trim).filter(|v| !v.is_empty()) {
                args.push(branch.to_string());
            }
        }
        let output = runner
            .run(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        if output.exit_code != 0 {
            let details = truncate(&output.stderr);
            if details.to_lowercase().contains("conflict")
                || details.to_lowercase().contains("diverged")
                || details
                    .to_lowercase()
                    .contains("not possible to fast-forward")
            {
                return Err(AppError::Conflict { details });
            }
            return Err(AppError::GitExecutionFailed { details });
        }
        Ok(())
    }

    pub async fn push(
        runner: &GitRunner,
        repo_path: &Path,
        remote: &str,
        branch: &str,
        set_upstream: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        validate_remote_name(remote)?;
        let branch = branch.trim();
        if branch.is_empty() {
            return Err(AppError::Validation {
                details: "Branch name cannot be empty.".into(),
            });
        }

        // Never force-push. Optional `-u` publishes / sets upstream for new branches.
        let mut args = vec!["push".into()];
        if set_upstream {
            args.push("-u".into());
        }
        args.push(remote.to_string());
        args.push(branch.to_string());

        let output = runner
            .run(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        if output.exit_code != 0 {
            let details = truncate(&output.stderr);
            if details.to_lowercase().contains("non-fast-forward")
                || details.to_lowercase().contains("rejected")
            {
                return Err(AppError::Conflict { details });
            }
            return Err(AppError::GitExecutionFailed { details });
        }
        Ok(())
    }

    /// Stash tracked + untracked changes so a pull can proceed.
    pub async fn stash_push(
        runner: &GitRunner,
        repo_path: &Path,
        message: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let mut args = vec![
            "stash".into(),
            "push".into(),
            "--include-untracked".into(),
        ];
        if let Some(message) = message.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("-m".into());
            args.push(message.to_string());
        } else {
            args.push("-m".into());
            args.push("VORIX: stash before pull".into());
        }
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

    /// Apply and drop the most recent stash. Conflicts are returned as Conflict.
    pub async fn stash_pop(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let output = runner
            .run(GitCommandSpec {
                args: vec!["stash".into(), "pop".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        if output.exit_code != 0 {
            let details = truncate(&output.stderr);
            let lower = details.to_lowercase();
            if lower.contains("conflict") || lower.contains("merge failed") {
                return Err(AppError::Conflict { details });
            }
            return Err(AppError::GitExecutionFailed { details });
        }
        Ok(())
    }
}

fn validate_remote_name(name: &str) -> AppResult<()> {
    if name.trim().is_empty() {
        return Err(AppError::Validation {
            details: "Remote name cannot be empty.".into(),
        });
    }
    Ok(())
}

fn validate_remote_url(url: &str) -> AppResult<()> {
    if url.trim().is_empty() {
        return Err(AppError::Validation {
            details: "Remote URL cannot be empty.".into(),
        });
    }
    Ok(())
}

fn truncate(message: &str) -> String {
    const LIMIT: usize = 500;
    let trimmed = message.trim();
    if trimmed.len() <= LIMIT {
        trimmed.to_string()
    } else {
        format!("{}…", &trimmed[..LIMIT])
    }
}
