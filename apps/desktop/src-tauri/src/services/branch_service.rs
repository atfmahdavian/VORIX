use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BranchInfo {
    pub name: String,
    pub is_current: bool,
    pub is_remote: bool,
    pub upstream: Option<String>,
}

pub struct BranchService;

impl BranchService {
    pub async fn list_branches(runner: &GitRunner, repo_path: &Path) -> AppResult<Vec<BranchInfo>> {
        let local = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec![
                    "for-each-ref".into(),
                    "--format=%(refname:short)\t%(HEAD)\t%(upstream:short)".into(),
                    "refs/heads".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        let mut branches = Vec::new();
        for line in local.stdout.lines() {
            let mut parts = line.splitn(3, '\t');
            let Some(name) = parts.next() else { continue };
            let head = parts.next().unwrap_or("");
            let upstream = parts
                .next()
                .map(str::trim)
                .filter(|v| !v.is_empty())
                .map(str::to_string);
            branches.push(BranchInfo {
                name: name.to_string(),
                is_current: head.trim() == "*",
                is_remote: false,
                upstream,
            });
        }

        let remote = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "for-each-ref".into(),
                    "--format=%(refname:short)".into(),
                    "refs/remotes".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if remote.exit_code == 0 {
            for name in remote.stdout.lines() {
                let name = name.trim();
                if name.is_empty() || name.ends_with("/HEAD") {
                    continue;
                }
                branches.push(BranchInfo {
                    name: name.to_string(),
                    is_current: false,
                    is_remote: true,
                    upstream: None,
                });
            }
        }

        Ok(branches)
    }

    pub async fn create_branch(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        checkout: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let branch = name.trim();
        if branch.is_empty() {
            return Err(AppError::Validation {
                details: "Branch name cannot be empty.".into(),
            });
        }

        let args = if checkout {
            vec!["checkout".into(), "-b".into(), branch.to_string()]
        } else {
            vec!["branch".into(), branch.to_string()]
        };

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

    pub async fn checkout_branch(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let branch = name.trim();
        if branch.is_empty() {
            return Err(AppError::Validation {
                details: "Branch name cannot be empty.".into(),
            });
        }

        // Remote-tracking refs (e.g. origin/feature) use --track so Git creates a
        // local branch with upstream. If that local branch already exists, switch to it.
        if branch.contains('/') {
            let tracked = runner
                .run_checked(GitCommandSpec {
                    args: vec!["switch".into(), "--track".into(), branch.to_string()],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel: cancel.clone(),
                    on_stderr_progress: progress.clone(),
                })
                .await;
            match tracked {
                Ok(_) => return Ok(()),
                Err(AppError::GitExecutionFailed { details })
                    if details.to_ascii_lowercase().contains("already exists") =>
                {
                    let local = branch
                        .split_once('/')
                        .map(|(_, rest)| rest)
                        .unwrap_or(branch);
                    if local.is_empty() {
                        return Err(AppError::GitExecutionFailed { details });
                    }
                    runner
                        .run_checked(GitCommandSpec {
                            args: vec!["switch".into(), "--".into(), local.to_string()],
                            cwd: Some(repo_path.to_path_buf()),
                            timeout: default_timeout(),
                            cancel,
                            on_stderr_progress: progress,
                        })
                        .await?;
                    return Ok(());
                }
                Err(err) => return Err(err),
            }
        }

        runner
            .run_checked(GitCommandSpec {
                args: vec!["switch".into(), "--".into(), branch.to_string()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn rename_branch(
        runner: &GitRunner,
        repo_path: &Path,
        old_name: &str,
        new_name: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let old_name = old_name.trim();
        let new_name = new_name.trim();
        if old_name.is_empty() || new_name.is_empty() {
            return Err(AppError::Validation {
                details: "Branch names cannot be empty.".into(),
            });
        }
        runner
            .run_checked(GitCommandSpec {
                args: vec![
                    "branch".into(),
                    "-m".into(),
                    old_name.to_string(),
                    new_name.to_string(),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn delete_branch(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        force: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let branch = name.trim();
        if branch.is_empty() {
            return Err(AppError::Validation {
                details: "Branch name cannot be empty.".into(),
            });
        }

        let current = runner
            .run(GitCommandSpec::with_default_timeout(
                vec!["rev-parse".into(), "--abbrev-ref".into(), "HEAD".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if current.exit_code == 0 && current.stdout.trim() == branch {
            return Err(AppError::Validation {
                details: "Cannot delete the currently checked-out branch.".into(),
            });
        }

        let flag = if force { "-D" } else { "-d" };
        runner
            .run_checked(GitCommandSpec {
                args: vec!["branch".into(), flag.into(), branch.to_string()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }
}
