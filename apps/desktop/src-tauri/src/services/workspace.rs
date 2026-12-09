use std::path::Path;

use serde::Deserialize;
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::db::models::WorkspaceRow;
use crate::error::{AppError, AppResult};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateWorkspaceInput {
    pub name: String,
    /// Optional. A workspace is only a group of repositories; most users
    /// do not need a folder for it.
    pub root_path: Option<String>,
}

pub struct WorkspaceService;

impl WorkspaceService {
    pub async fn list(pool: &SqlitePool) -> AppResult<Vec<WorkspaceRow>> {
        let rows = sqlx::query_as::<_, WorkspaceRow>(
            r#"
            SELECT id, name, root_path, created_at, updated_at
            FROM workspaces
            ORDER BY updated_at DESC
            "#,
        )
        .fetch_all(pool)
        .await?;
        Ok(rows)
    }

    pub async fn create(pool: &SqlitePool, input: CreateWorkspaceInput) -> AppResult<WorkspaceRow> {
        let name = input.name.trim().to_string();

        if name.is_empty() {
            return Err(AppError::Validation {
                details: "Workspace name is required.".into(),
            });
        }

        let id = Uuid::new_v4().to_string();

        // The column keeps a unique value. Without a folder we store a marker
        // path instead of asking the user for one.
        let root_path = input
            .root_path
            .as_deref()
            .map(str::trim)
            .filter(|value| !value.is_empty())
            .map(str::to_string)
            .unwrap_or_else(|| format!("vorix://workspace/{id}"));

        if !root_path.starts_with("vorix://") {
            let path = Path::new(&root_path);
            if !path.exists() {
                return Err(AppError::PathNotFound {
                    path: root_path.clone(),
                });
            }
            if !path.is_dir() {
                return Err(AppError::PathNotDirectory {
                    path: root_path.clone(),
                });
            }
        }

        sqlx::query(
            r#"
            INSERT INTO workspaces (id, name, root_path)
            VALUES (?, ?, ?)
            "#,
        )
        .bind(&id)
        .bind(&name)
        .bind(&root_path)
        .execute(pool)
        .await
        .map_err(|err| match err {
            sqlx::Error::Database(db_err) if db_err.is_unique_violation() => {
                AppError::AlreadyExists {
                    details: "A workspace with this path already exists.".into(),
                }
            }
            other => other.into(),
        })?;

        let row = sqlx::query_as::<_, WorkspaceRow>(
            r#"
            SELECT id, name, root_path, created_at, updated_at
            FROM workspaces
            WHERE id = ?
            "#,
        )
        .bind(&id)
        .fetch_one(pool)
        .await?;

        Ok(row)
    }

    /// Remove an empty workspace. A workspace that still holds repositories is
    /// refused, so no repository record is lost by accident.
    pub async fn delete(pool: &SqlitePool, workspace_id: &str) -> AppResult<()> {
        // Repositories belong to a workspace through their group.
        let count: i64 = sqlx::query_scalar(
            r#"
            SELECT COUNT(*)
            FROM repositories r
            JOIN repository_groups g ON g.id = r.group_id
            WHERE g.workspace_id = ?
            "#,
        )
        .bind(workspace_id)
        .fetch_one(pool)
        .await?;

        if count > 0 {
            return Err(AppError::Validation {
                details: format!(
                    "This workspace still holds {count} repositories. Remove or move them first."
                ),
            });
        }

        sqlx::query(r#"DELETE FROM workspaces WHERE id = ?"#)
            .bind(workspace_id)
            .execute(pool)
            .await?;

        // Do not keep a pointer to a workspace that no longer exists.
        sqlx::query(
            r#"
            UPDATE application_settings
            SET value = '', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE key = 'default_workspace_id' AND value = ?
            "#,
        )
        .bind(workspace_id)
        .execute(pool)
        .await?;

        Ok(())
    }
}

