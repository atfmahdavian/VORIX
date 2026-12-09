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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitWorktree {
    pub path: String,
    pub head: Option<String>,
    pub branch: Option<String>,
    pub is_bare: bool,
    pub is_detached: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupBranch {
    pub name: String,
    pub reason: String,
    pub merged: bool,
    pub gone: bool,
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

    /// Local branches safe to delete: merged into HEAD, or upstream gone.
    pub async fn list_cleanup_branches(
        runner: &GitRunner,
        repo_path: &Path,
    ) -> AppResult<Vec<CleanupBranch>> {
        let current = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec![
                    "rev-parse".into(),
                    "--abbrev-ref".into(),
                    "HEAD".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let current_name = current.stdout.trim().to_string();

        let merged = runner
            .run(GitCommandSpec::with_default_timeout(
                vec!["branch".into(), "--merged".into(), "HEAD".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let mut by_name: std::collections::HashMap<String, CleanupBranch> =
            std::collections::HashMap::new();
        for line in merged.stdout.lines() {
            let name = line.trim().trim_start_matches('*').trim();
            if name.is_empty() || name == current_name || name == "main" || name == "master" {
                continue;
            }
            by_name.insert(
                name.to_string(),
                CleanupBranch {
                    name: name.to_string(),
                    reason: "Merged into HEAD".into(),
                    merged: true,
                    gone: false,
                },
            );
        }

        let gone = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "for-each-ref".into(),
                    "--format=%(refname:short)%09%(upstream:track)".into(),
                    "refs/heads".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        for line in gone.stdout.lines() {
            let mut parts = line.splitn(2, '\t');
            let Some(name) = parts.next().map(str::trim).filter(|v| !v.is_empty()) else {
                continue;
            };
            if name == current_name || name == "main" || name == "master" {
                continue;
            }
            let track = parts.next().unwrap_or("").to_ascii_lowercase();
            if track.contains("gone") {
                by_name
                    .entry(name.to_string())
                    .and_modify(|entry| {
                        entry.gone = true;
                        if entry.merged {
                            entry.reason = "Merged into HEAD · upstream gone".into();
                        } else {
                            entry.reason = "Upstream branch deleted".into();
                        }
                    })
                    .or_insert(CleanupBranch {
                        name: name.to_string(),
                        reason: "Upstream branch deleted".into(),
                        merged: false,
                        gone: true,
                    });
            }
        }

        let mut list: Vec<_> = by_name.into_values().collect();
        list.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(list)
    }

    pub async fn list_worktrees(
        runner: &GitRunner,
        repo_path: &Path,
    ) -> AppResult<Vec<GitWorktree>> {
        let output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["worktree".into(), "list".into(), "--porcelain".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let mut worktrees = Vec::new();
        let mut current = GitWorktree {
            path: String::new(),
            head: None,
            branch: None,
            is_bare: false,
            is_detached: false,
        };
        let flush = |wt: &mut GitWorktree, out: &mut Vec<GitWorktree>| {
            if !wt.path.is_empty() {
                out.push(wt.clone());
            }
            *wt = GitWorktree {
                path: String::new(),
                head: None,
                branch: None,
                is_bare: false,
                is_detached: false,
            };
        };
        for line in output.stdout.lines() {
            if line.is_empty() {
                flush(&mut current, &mut worktrees);
                continue;
            }
            if let Some(path) = line.strip_prefix("worktree ") {
                if !current.path.is_empty() {
                    flush(&mut current, &mut worktrees);
                }
                current.path = path.to_string();
            } else if let Some(head) = line.strip_prefix("HEAD ") {
                current.head = Some(head.to_string());
            } else if let Some(branch) = line.strip_prefix("branch ") {
                current.branch = Some(
                    branch
                        .strip_prefix("refs/heads/")
                        .unwrap_or(branch)
                        .to_string(),
                );
            } else if line == "detached" {
                current.is_detached = true;
            } else if line == "bare" {
                current.is_bare = true;
            }
        }
        flush(&mut current, &mut worktrees);
        Ok(worktrees)
    }

    pub async fn add_worktree(
        runner: &GitRunner,
        repo_path: &Path,
        path: &str,
        branch: Option<&str>,
        create_branch: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let path = path.trim();
        if path.is_empty() {
            return Err(AppError::Validation {
                details: "Worktree path is required.".into(),
            });
        }
        let mut args = vec!["worktree".into(), "add".into()];
        let branch = branch.map(str::trim).filter(|v| !v.is_empty());
        if create_branch {
            let Some(name) = branch else {
                return Err(AppError::Validation {
                    details: "Branch name is required when creating a new branch for a worktree."
                        .into(),
                });
            };
            args.push("-b".into());
            args.push(name.into());
            args.push(path.into());
        } else if let Some(name) = branch {
            args.push(path.into());
            args.push(name.into());
        } else {
            args.push("--detach".into());
            args.push(path.into());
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

    pub async fn remove_worktree(
        runner: &GitRunner,
        repo_path: &Path,
        path: &str,
        force: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let path = path.trim();
        if path.is_empty() {
            return Err(AppError::Validation {
                details: "Worktree path is required.".into(),
            });
        }
        let mut args = vec!["worktree".into(), "remove".into()];
        if force {
            args.push("--force".into());
        }
        args.push(path.into());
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

    /// Rebase current branch onto `onto` (default `@{upstream}`).
    pub async fn rebase_onto(
        runner: &GitRunner,
        repo_path: &Path,
        onto: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let target = onto
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .unwrap_or("@{upstream}");
        let output = runner
            .run(GitCommandSpec {
                args: vec!["rebase".into(), target.into()],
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

    /// Merge `source` into the current HEAD (`git merge --no-ff` or `--ff-only`).
    pub async fn merge_branch(
        runner: &GitRunner,
        repo_path: &Path,
        source: &str,
        ff_only: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let source = source.trim();
        if source.is_empty() {
            return Err(AppError::Validation {
                details: "Source branch is required.".into(),
            });
        }
        let mut args = vec!["merge".into()];
        if ff_only {
            args.push("--ff-only".into());
        } else {
            args.push("--no-ff".into());
            args.push("-m".into());
            args.push(format!("Merge branch '{source}'"));
        }
        args.push(source.to_string());
        let output = runner
            .run(GitCommandSpec {
                args,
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
}
