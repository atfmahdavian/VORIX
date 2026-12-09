use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StashEntry {
    /// Numeric index: `0` is the newest stash (`stash@{0}`).
    pub index: u32,
    /// Full ref like `stash@{0}`.
    pub reflog_selector: String,
    pub message: String,
    pub created_at: String,
}

pub struct StashService;

impl StashService {
    pub async fn list(
        runner: &GitRunner,
        repo_path: &Path,
    ) -> AppResult<Vec<StashEntry>> {
        let output = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "stash".into(),
                    "list".into(),
                    // %gs = reflog subject (stash message); %cI = ISO committer date.
                    "--format=%gd%x1f%gs%x1f%cI".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;

        // Empty stash list exits 0 with empty stdout; missing stash also fine.
        if output.exit_code != 0 {
            let details = truncate(&output.stderr);
            let lower = details.to_lowercase();
            if lower.contains("no stash") || lower.is_empty() {
                return Ok(Vec::new());
            }
            return Err(AppError::GitExecutionFailed { details });
        }

        let mut entries = Vec::new();
        for line in output.stdout.lines() {
            if line.trim().is_empty() {
                continue;
            }
            let mut parts = line.splitn(3, '\u{1f}');
            let Some(selector) = parts.next().map(str::trim).filter(|v| !v.is_empty()) else {
                continue;
            };
            let message = parts.next().unwrap_or("").trim().to_string();
            let created_at = parts.next().unwrap_or("").trim().to_string();
            let index = parse_stash_index(selector).unwrap_or(entries.len() as u32);
            entries.push(StashEntry {
                index,
                reflog_selector: selector.to_string(),
                message: if message.is_empty() {
                    "WIP".into()
                } else {
                    message
                },
                created_at,
            });
        }
        Ok(entries)
    }

    pub async fn push(
        runner: &GitRunner,
        repo_path: &Path,
        message: Option<&str>,
        include_untracked: bool,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let mut args = vec!["stash".into(), "push".into()];
        if include_untracked {
            args.push("--include-untracked".into());
        }
        args.push("-m".into());
        args.push(
            message
                .map(str::trim)
                .filter(|v| !v.is_empty())
                .unwrap_or("VORIX: stash")
                .to_string(),
        );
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

    pub async fn pop(
        runner: &GitRunner,
        repo_path: &Path,
        stash_ref: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        run_stash_mutate(runner, repo_path, "pop", stash_ref, cancel, progress).await
    }

    pub async fn apply(
        runner: &GitRunner,
        repo_path: &Path,
        stash_ref: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        run_stash_mutate(runner, repo_path, "apply", stash_ref, cancel, progress).await
    }

    pub async fn drop(
        runner: &GitRunner,
        repo_path: &Path,
        stash_ref: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let selector = normalize_stash_ref(stash_ref)?;
        runner
            .run_checked(GitCommandSpec {
                args: vec!["stash".into(), "drop".into(), selector],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }
}

async fn run_stash_mutate(
    runner: &GitRunner,
    repo_path: &Path,
    action: &str,
    stash_ref: Option<&str>,
    cancel: Option<Arc<AtomicBool>>,
    progress: Option<StderrProgressCallback>,
) -> AppResult<()> {
    let mut args = vec!["stash".into(), action.into()];
    if let Some(raw) = stash_ref.map(str::trim).filter(|v| !v.is_empty()) {
        args.push(normalize_stash_ref(raw)?);
    }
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
        let details = truncate(&output.stderr);
        let lower = details.to_lowercase();
        if lower.contains("conflict") || lower.contains("merge failed") {
            return Err(AppError::Conflict { details });
        }
        return Err(AppError::GitExecutionFailed { details });
    }
    Ok(())
}

fn parse_stash_index(selector: &str) -> Option<u32> {
    let inner = selector
        .strip_prefix("stash@{")
        .and_then(|v| v.strip_suffix('}'))?;
    inner.parse().ok()
}

fn normalize_stash_ref(raw: &str) -> AppResult<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(AppError::Validation {
            details: "Stash reference is required.".into(),
        });
    }
    if trimmed.chars().all(|c| c.is_ascii_digit()) {
        return Ok(format!("stash@{{{trimmed}}}"));
    }
    if trimmed.starts_with("stash@{") && trimmed.ends_with('}') {
        return Ok(trimmed.to_string());
    }
    Err(AppError::Validation {
        details: format!("Invalid stash reference: {trimmed}"),
    })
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
