use std::path::{Path, PathBuf};

use serde::Serialize;
use which::which;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitInstallation {
    pub installed: bool,
    pub version: Option<String>,
    pub executable_path: Option<String>,
    pub error: Option<String>,
}

pub fn resolve_git_executable(configured: Option<&str>) -> AppResult<PathBuf> {
    if let Some(configured) = configured.map(str::trim).filter(|v| !v.is_empty()) {
        let path = PathBuf::from(configured);
        if path.is_file() {
            return Ok(path);
        }
        return Err(AppError::GitNotFound);
    }

    which("git").map_err(|_| AppError::GitNotFound)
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
        .run_checked(GitCommandSpec {
            args: vec!["--version".into()],
            cwd: None,
            timeout: default_timeout(),
        })
        .await?;
    Ok(output.stdout.trim().to_string())
}

pub async fn read_remote_origin_url(
    git_path: &Path,
    repo_path: &Path,
) -> AppResult<Option<String>> {
    let runner = GitRunner::new(git_path.to_path_buf());
    let output = runner
        .run(GitCommandSpec {
            args: vec!["remote".into(), "get-url".into(), "origin".into()],
            cwd: Some(repo_path.to_path_buf()),
            timeout: default_timeout(),
        })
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
    let runner = GitRunner::new(git_path.to_path_buf());
    let output = runner
        .run(GitCommandSpec {
            args: vec!["rev-parse".into(), "--is-inside-work-tree".into()],
            cwd: Some(path.to_path_buf()),
            timeout: default_timeout(),
        })
        .await?;
    Ok(output.exit_code == 0 && output.stdout.trim() == "true")
}
