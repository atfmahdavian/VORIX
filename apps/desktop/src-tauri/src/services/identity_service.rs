use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitIdentity {
    pub name: Option<String>,
    pub email: Option<String>,
    pub scope: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetIdentityInput {
    pub name: Option<String>,
    pub email: Option<String>,
    /// When true, writes global config. Requires explicit user action from UI.
    pub global: bool,
}

pub struct IdentityService;

impl IdentityService {
    pub async fn read_identity(runner: &GitRunner, repo_path: &Path) -> AppResult<GitIdentity> {
        let local_name = read_config(runner, Some(repo_path), Some("local"), "user.name").await?;
        let local_email = read_config(runner, Some(repo_path), Some("local"), "user.email").await?;
        if local_name.is_some() || local_email.is_some() {
            return Ok(GitIdentity {
                name: local_name,
                email: local_email,
                scope: "local".into(),
            });
        }

        Self::read_global_identity(runner).await
    }

    pub async fn read_global_identity(runner: &GitRunner) -> AppResult<GitIdentity> {
        let global_name = read_config(runner, None, Some("global"), "user.name").await?;
        let global_email = read_config(runner, None, Some("global"), "user.email").await?;
        if global_name.is_some() || global_email.is_some() {
            return Ok(GitIdentity {
                name: global_name,
                email: global_email,
                scope: "global".into(),
            });
        }

        Ok(GitIdentity {
            name: None,
            email: None,
            scope: "unset".into(),
        })
    }

    pub async fn set_identity(
        runner: &GitRunner,
        repo_path: &Path,
        input: SetIdentityInput,
    ) -> AppResult<GitIdentity> {
        let scope = if input.global { "global" } else { "local" };
        let cwd = if input.global {
            None
        } else {
            Some(repo_path.to_path_buf())
        };
        write_identity_fields(runner, cwd.as_deref(), scope, &input).await?;
        if input.global {
            Self::read_global_identity(runner).await
        } else {
            Self::read_identity(runner, repo_path).await
        }
    }

    pub async fn set_global_identity(
        runner: &GitRunner,
        input: SetIdentityInput,
    ) -> AppResult<GitIdentity> {
        write_identity_fields(runner, None, "global", &input).await?;
        Self::read_global_identity(runner).await
    }
}

async fn write_identity_fields(
    runner: &GitRunner,
    cwd: Option<&Path>,
    scope: &str,
    input: &SetIdentityInput,
) -> AppResult<()> {
    if let Some(name) = input
        .name
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        set_config(runner, cwd, scope, "user.name", name).await?;
    }
    if let Some(email) = input
        .email
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        set_config(runner, cwd, scope, "user.email", email).await?;
    }
    if input
        .name
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .is_none()
        && input
            .email
            .as_deref()
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .is_none()
    {
        return Err(AppError::Validation {
            details: "Enter a name or email before saving.".into(),
        });
    }
    Ok(())
}

async fn read_config(
    runner: &GitRunner,
    repo_path: Option<&Path>,
    scope: Option<&str>,
    key: &str,
) -> AppResult<Option<String>> {
    let mut args = vec!["config".into()];
    if let Some(scope) = scope {
        args.push(format!("--{scope}"));
    }
    args.push("--get".into());
    args.push(key.into());

    let output = runner
        .run(GitCommandSpec {
            args,
            cwd: repo_path.map(Path::to_path_buf),
            timeout: default_timeout(),
            cancel: None,
            on_stderr_progress: None,
        })
        .await?;

    if output.exit_code != 0 {
        return Ok(None);
    }
    let value = output.stdout.trim();
    if value.is_empty() {
        Ok(None)
    } else {
        Ok(Some(value.to_string()))
    }
}

async fn set_config(
    runner: &GitRunner,
    repo_path: Option<&Path>,
    scope: &str,
    key: &str,
    value: &str,
) -> AppResult<()> {
    if scope != "local" && scope != "global" {
        return Err(AppError::Validation {
            details: "Identity scope must be local or global.".into(),
        });
    }
    if scope == "local" && repo_path.is_none() {
        return Err(AppError::Validation {
            details: "Local identity requires an open repository.".into(),
        });
    }
    runner
        .run_checked(GitCommandSpec {
            args: vec![
                "config".into(),
                format!("--{scope}"),
                key.into(),
                value.into(),
            ],
            cwd: repo_path.map(Path::to_path_buf),
            timeout: default_timeout(),
            cancel: None,
            on_stderr_progress: None,
        })
        .await?;
    Ok(())
}
