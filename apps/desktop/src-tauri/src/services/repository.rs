use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::db::models::{FavoriteRepositoryRow, RecentRepositoryRow, RepositoryRow};
use crate::error::{AppError, AppResult};
use crate::git::detect::{is_git_repository, read_remote_origin_url, resolve_git_executable};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterRepositoryInput {
    pub path: String,
    pub workspace_id: String,
    pub group_id: Option<String>,
    pub name: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentRepositoryDto {
    pub repository_id: String,
    pub opened_at: String,
    pub repository: RepositoryRow,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FavoriteRepositoryDto {
    pub repository_id: String,
    pub created_at: String,
    pub repository: RepositoryRow,
}

pub struct RepositoryService;

impl RepositoryService {
    pub async fn list(
        pool: &SqlitePool,
        workspace_id: Option<&str>,
    ) -> AppResult<Vec<RepositoryRow>> {
        if let Some(workspace_id) = workspace_id {
            let rows = sqlx::query_as::<_, RepositoryRow>(
                r#"
                SELECT r.id, r.name, r.path, r.remote_url, r.group_id, r.created_at, r.updated_at
                FROM repositories r
                INNER JOIN workspace_repositories wr ON wr.repository_id = r.id
                WHERE wr.workspace_id = ?
                ORDER BY r.name COLLATE NOCASE ASC
                "#,
            )
            .bind(workspace_id)
            .fetch_all(pool)
            .await?;
            return Ok(rows);
        }

        let rows = sqlx::query_as::<_, RepositoryRow>(
            r#"
            SELECT id, name, path, remote_url, group_id, created_at, updated_at
            FROM repositories
            ORDER BY name COLLATE NOCASE ASC
            "#,
        )
        .fetch_all(pool)
        .await?;
        Ok(rows)
    }

    pub async fn register(
        pool: &SqlitePool,
        git_executable: Option<&str>,
        input: RegisterRepositoryInput,
    ) -> AppResult<RepositoryRow> {
        let path = PathBuf::from(input.path.trim());
        if !path.exists() {
            return Err(AppError::PathNotFound {
                path: path.display().to_string(),
            });
        }
        if !path.is_dir() {
            return Err(AppError::PathNotDirectory {
                path: path.display().to_string(),
            });
        }

        let git = resolve_git_executable(git_executable)?;
        if !is_git_repository(&git, &path).await? {
            return Err(AppError::Validation {
                details: "Selected directory is not a Git repository.".into(),
            });
        }

        let name = input
            .name
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
            .unwrap_or_else(|| {
                path.file_name()
                    .map(|v| v.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "repository".into())
            });

        let remote_url = read_remote_origin_url(&git, &path).await?;
        let id = Uuid::new_v4().to_string();
        let path_string = path.display().to_string();

        let mut tx = pool.begin().await?;

        sqlx::query(
            r#"
            INSERT INTO repositories (id, name, path, remote_url, group_id)
            VALUES (?, ?, ?, ?, ?)
            "#,
        )
        .bind(&id)
        .bind(&name)
        .bind(&path_string)
        .bind(&remote_url)
        .bind(&input.group_id)
        .execute(&mut *tx)
        .await
        .map_err(|err| match err {
            sqlx::Error::Database(db_err) if db_err.is_unique_violation() => {
                AppError::AlreadyExists {
                    details: "This repository path is already registered.".into(),
                }
            }
            other => other.into(),
        })?;

        sqlx::query(
            r#"
            INSERT INTO workspace_repositories (workspace_id, repository_id)
            VALUES (?, ?)
            "#,
        )
        .bind(&input.workspace_id)
        .bind(&id)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            r#"
            INSERT INTO operation_history (id, operation_type, target_path, status, message)
            VALUES (?, 'register_repository', ?, 'success', ?)
            "#,
        )
        .bind(Uuid::new_v4().to_string())
        .bind(&path_string)
        .bind(format!("Registered repository '{name}'"))
        .execute(&mut *tx)
        .await?;

        tx.commit().await?;

        let row = sqlx::query_as::<_, RepositoryRow>(
            r#"
            SELECT id, name, path, remote_url, group_id, created_at, updated_at
            FROM repositories
            WHERE id = ?
            "#,
        )
        .bind(&id)
        .fetch_one(pool)
        .await?;

        Ok(row)
    }

    pub async fn list_recent(pool: &SqlitePool, limit: i64) -> AppResult<Vec<RecentRepositoryDto>> {
        let rows = sqlx::query_as::<_, RecentRepositoryRow>(
            r#"
            SELECT
                rr.repository_id,
                rr.opened_at,
                r.id,
                r.name,
                r.path,
                r.remote_url,
                r.group_id,
                r.created_at,
                r.updated_at
            FROM recent_repositories rr
            INNER JOIN repositories r ON r.id = rr.repository_id
            ORDER BY rr.opened_at DESC
            LIMIT ?
            "#,
        )
        .bind(limit)
        .fetch_all(pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|row| RecentRepositoryDto {
                repository_id: row.repository_id,
                opened_at: row.opened_at,
                repository: RepositoryRow {
                    id: row.id,
                    name: row.name,
                    path: row.path,
                    remote_url: row.remote_url,
                    group_id: row.group_id,
                    created_at: row.created_at,
                    updated_at: row.updated_at,
                },
            })
            .collect())
    }

    pub async fn list_favorites(pool: &SqlitePool) -> AppResult<Vec<FavoriteRepositoryDto>> {
        let rows = sqlx::query_as::<_, FavoriteRepositoryRow>(
            r#"
            SELECT
                fr.repository_id,
                fr.created_at AS favorite_created_at,
                r.id,
                r.name,
                r.path,
                r.remote_url,
                r.group_id,
                r.created_at,
                r.updated_at
            FROM favorite_repositories fr
            INNER JOIN repositories r ON r.id = fr.repository_id
            ORDER BY fr.created_at DESC
            "#,
        )
        .fetch_all(pool)
        .await?;

        Ok(rows
            .into_iter()
            .map(|row| FavoriteRepositoryDto {
                repository_id: row.repository_id,
                created_at: row.favorite_created_at,
                repository: RepositoryRow {
                    id: row.id,
                    name: row.name,
                    path: row.path,
                    remote_url: row.remote_url,
                    group_id: row.group_id,
                    created_at: row.created_at,
                    updated_at: row.updated_at,
                },
            })
            .collect())
    }

    pub async fn toggle_favorite(pool: &SqlitePool, repository_id: &str) -> AppResult<bool> {
        let existing: Option<(String,)> = sqlx::query_as(
            "SELECT repository_id FROM favorite_repositories WHERE repository_id = ?",
        )
        .bind(repository_id)
        .fetch_optional(pool)
        .await?;

        if existing.is_some() {
            sqlx::query("DELETE FROM favorite_repositories WHERE repository_id = ?")
                .bind(repository_id)
                .execute(pool)
                .await?;
            return Ok(false);
        }

        sqlx::query("INSERT INTO favorite_repositories (repository_id) VALUES (?)")
            .bind(repository_id)
            .execute(pool)
            .await?;
        Ok(true)
    }

    pub async fn mark_opened(pool: &SqlitePool, repository_id: &str) -> AppResult<()> {
        ensure_repository_exists(pool, repository_id).await?;
        sqlx::query(
            r#"
            INSERT INTO recent_repositories (repository_id, opened_at)
            VALUES (?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            ON CONFLICT(repository_id) DO UPDATE SET
                opened_at = excluded.opened_at
            "#,
        )
        .bind(repository_id)
        .execute(pool)
        .await?;
        Ok(())
    }
}

async fn ensure_repository_exists(pool: &SqlitePool, repository_id: &str) -> AppResult<()> {
    let found: Option<(String,)> = sqlx::query_as("SELECT id FROM repositories WHERE id = ?")
        .bind(repository_id)
        .fetch_optional(pool)
        .await?;
    if found.is_none() {
        return Err(AppError::NotFound {
            details: "Repository not found.".into(),
        });
    }
    Ok(())
}
