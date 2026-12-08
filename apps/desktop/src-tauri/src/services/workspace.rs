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
    pub root_path: String,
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
        let root_path = input.root_path.trim().to_string();

        if name.is_empty() {
            return Err(AppError::Validation {
                details: "Workspace name is required.".into(),
            });
        }
        if root_path.is_empty() {
            return Err(AppError::Validation {
                details: "Workspace root path is required.".into(),
            });
        }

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

        let id = Uuid::new_v4().to_string();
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
}
