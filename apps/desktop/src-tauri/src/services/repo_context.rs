use std::path::Path;

use sqlx::SqlitePool;

use crate::error::{AppError, AppResult};
use crate::git::detect::resolve_git_executable;
use crate::git::runner::GitRunner;

pub async fn repository_row_by_id(
    pool: &SqlitePool,
    repository_id: &str,
) -> AppResult<crate::db::models::RepositoryRow> {
    let row = sqlx::query_as::<_, crate::db::models::RepositoryRow>(
        r#"
        SELECT id, name, path, remote_url, group_id, is_bare, last_scanned_at, created_at, updated_at
        FROM repositories
        WHERE id = ?
        "#,
    )
    .bind(repository_id)
    .fetch_optional(pool)
    .await?;

    row.ok_or_else(|| AppError::NotFound {
        details: "Repository not found.".into(),
    })
}

pub async fn git_runner_for_settings(
    _pool: &SqlitePool,
    configured_git: Option<&str>,
) -> AppResult<GitRunner> {
    let git_path = resolve_git_executable(configured_git)?;
    Ok(GitRunner::new(git_path))
}

pub fn ensure_repo_exists_on_disk(path: &Path) -> AppResult<()> {
    if !path.exists() {
        return Err(AppError::PathNotFound {
            path: path.display().to_string(),
        });
    }
    Ok(())
}
