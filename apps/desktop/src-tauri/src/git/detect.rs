use std::path::{Path, PathBuf};

use serde::Serialize;
use which::which;

use crate::error::{AppError, AppResult};
use crate::git::runner::{GitCommandSpec, GitRunner};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitInstallation {
    pub installed: bool,
    pub version: Option<String>,
    pub executable_path: Option<String>,
    pub error: Option<String>,
}

/// GUI apps on macOS often inherit a minimal PATH that omits Homebrew.
const COMMON_GIT_CANDIDATES: &[&str] = &[
    "/opt/homebrew/bin/git",
    "/usr/local/bin/git",
    "/usr/bin/git",
    "/opt/local/bin/git",
];

fn look_on_augmented_path() -> Option<PathBuf> {
    if let Ok(path) = which("git") {
        return Some(path);
    }

    // Augment PATH for GUI-launched processes, then try again.
    let mut parts: Vec<String> = Vec::new();
    for dir in [
        "/opt/homebrew/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
        "/opt/local/bin",
    ] {
        parts.push(dir.to_string());
    }
    if let Ok(existing) = std::env::var("PATH") {
        for part in existing.split(':') {
            if !part.is_empty() && !parts.iter().any(|p| p == part) {
                parts.push(part.to_string());
            }
        }
    }
    let joined = parts.join(":");
    // SAFETY: single-threaded at first resolve; acceptable for desktop detect.
    // Prefer temporary which::which_in without mutating env when possible.
    which::which_in("git", Some(&joined), std::env::current_dir().ok()?).ok()
}

fn look_in_common_locations() -> Option<PathBuf> {
    for candidate in COMMON_GIT_CANDIDATES {
        let path = PathBuf::from(candidate);
        if path.is_file() {
            return Some(path);
        }
    }
    None
}

pub fn resolve_git_executable(configured: Option<&str>) -> AppResult<PathBuf> {
    if let Some(configured) = configured.map(str::trim).filter(|v| !v.is_empty()) {
        let path = PathBuf::from(configured);
        if path.is_file() {
            return Ok(path);
        }
        // Allow a directory-less command name that exists on PATH.
        if !configured.contains('/') {
            if let Ok(found) = which(configured) {
                return Ok(found);
            }
            if let Some(found) = look_on_augmented_path() {
                if found
                    .file_name()
                    .and_then(|n| n.to_str())
                    .is_some_and(|n| n == configured)
                {
                    return Ok(found);
                }
            }
        }
        return Err(AppError::GitNotFound);
    }

    look_on_augmented_path()
        .or_else(look_in_common_locations)
        .ok_or(AppError::GitNotFound)
}

pub async fn detect_git(configured: Option<&str>) -> GitInstallation {
    match resolve_git_executable(configured) {
        Ok(path) => match probe_version(&path).await {
            Ok(version) => GitInstallation {
                installed: true,
                version: Some(version),
                executable_path: Some(path.display().to_string()),
                error: None,
            },
            Err(err) => GitInstallation {
                installed: false,
                version: None,
                executable_path: Some(path.display().to_string()),
                error: Some(err.to_string()),
            },
        },
        Err(err) => GitInstallation {
            installed: false,
            version: None,
            executable_path: None,
            error: Some(err.to_string()),
        },
    }
}

async fn probe_version(path: &Path) -> AppResult<String> {
    let runner = GitRunner::new(path.to_path_buf());
    let output = runner
        .run_checked(GitCommandSpec::with_default_timeout(
            vec!["--version".into()],
            None,
        ))
        .await?;
    Ok(output.stdout.trim().to_string())
}

pub async fn read_remote_origin_url(
    git_path: &Path,
    repo_path: &Path,
) -> AppResult<Option<String>> {
    let runner = GitRunner::new(git_path.to_path_buf());
    let output = runner
        .run(GitCommandSpec::with_default_timeout(
            vec!["remote".into(), "get-url".into(), "origin".into()],
            Some(repo_path.to_path_buf()),
        ))
        .await?;

    if output.exit_code != 0 {
        return Ok(None);
    }
    let url = output.stdout.trim();
    if url.is_empty() {
        Ok(None)
    } else {
        Ok(Some(url.to_string()))
    }
}

pub async fn is_git_repository(git_path: &Path, path: &Path) -> AppResult<bool> {
    is_valid_git_dir(git_path, path).await
}

pub async fn is_bare_repository(git_path: &Path, path: &Path) -> AppResult<bool> {
    let runner = GitRunner::new(git_path.to_path_buf());
    let output = runner
        .run(GitCommandSpec::with_default_timeout(
            vec!["rev-parse".into(), "--is-bare-repository".into()],
            Some(path.to_path_buf()),
        ))
        .await?;
    Ok(output.exit_code == 0 && output.stdout.trim() == "true")
}

async fn is_valid_git_dir(git_path: &Path, path: &Path) -> AppResult<bool> {
    let runner = GitRunner::new(git_path.to_path_buf());
    let output = runner
        .run(GitCommandSpec::with_default_timeout(
            vec!["rev-parse".into(), "--git-dir".into()],
            Some(path.to_path_buf()),
        ))
        .await?;
    Ok(output.exit_code == 0 && !output.stdout.trim().is_empty())
}
