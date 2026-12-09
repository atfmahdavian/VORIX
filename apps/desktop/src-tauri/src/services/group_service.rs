use serde::Serialize;
use sqlx::{FromRow, SqlitePool};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

#[derive(Debug, Clone, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryGroupRow {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub parent_group_id: Option<String>,
    pub sort_order: i64,
    pub created_at: String,
    pub updated_at: String,
}

pub struct GroupService;

impl GroupService {
    pub async fn list(pool: &SqlitePool, workspace_id: &str) -> AppResult<Vec<RepositoryGroupRow>> {
        sqlx::query_as(
            r#"
            SELECT id, workspace_id, name, parent_group_id, sort_order, created_at, updated_at
            FROM repository_groups
            WHERE workspace_id = ?
            ORDER BY sort_order ASC, name COLLATE NOCASE ASC
            "#,
        )
        .bind(workspace_id)
        .fetch_all(pool)
        .await
        .map_err(AppError::from)
    }

    pub async fn create(
        pool: &SqlitePool,
        workspace_id: &str,
        name: &str,
        parent_group_id: Option<&str>,
    ) -> AppResult<RepositoryGroupRow> {
        let name = validate_name(name)?;
        ensure_workspace(pool, workspace_id).await?;
        if let Some(parent) = parent_group_id {
            let parent_row = get_group(pool, parent).await?;
            if parent_row.workspace_id != workspace_id {
                return Err(AppError::Validation {
                    details: "Parent folder belongs to another workspace.".into(),
                });
            }
        }

        let sort_order: i64 = sqlx::query_scalar(
            r#"
            SELECT COALESCE(MAX(sort_order), -1) + 1
            FROM repository_groups
            WHERE workspace_id = ? AND parent_group_id IS ?
            "#,
        )
        .bind(workspace_id)
        .bind(parent_group_id)
        .fetch_one(pool)
        .await
        .map_err(AppError::from)?;

        let id = Uuid::new_v4().to_string();
        sqlx::query(
            r#"
            INSERT INTO repository_groups (id, workspace_id, name, parent_group_id, sort_order)
            VALUES (?, ?, ?, ?, ?)
            "#,
        )
        .bind(&id)
        .bind(workspace_id)
        .bind(&name)
        .bind(parent_group_id)
        .bind(sort_order)
        .execute(pool)
        .await
        .map_err(|err| match err {
            sqlx::Error::Database(db_err) if db_err.is_unique_violation() => {
                AppError::AlreadyExists {
                    details: "A folder with this name already exists here.".into(),
                }
            }
            other => other.into(),
        })?;

        get_group(pool, &id).await
    }

    pub async fn rename(
        pool: &SqlitePool,
        group_id: &str,
        name: &str,
    ) -> AppResult<RepositoryGroupRow> {
        let name = validate_name(name)?;
        let existing = get_group(pool, group_id).await?;
        sqlx::query(
            r#"
            UPDATE repository_groups
            SET name = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE id = ?
            "#,
        )
        .bind(&name)
        .bind(&existing.id)
        .execute(pool)
        .await
        .map_err(|err| match err {
            sqlx::Error::Database(db_err) if db_err.is_unique_violation() => {
                AppError::AlreadyExists {
                    details: "A folder with this name already exists here.".into(),
                }
            }
            other => other.into(),
        })?;
        get_group(pool, group_id).await
    }

    pub async fn move_group(
        pool: &SqlitePool,
        group_id: &str,
        parent_group_id: Option<&str>,
    ) -> AppResult<RepositoryGroupRow> {
        let group = get_group(pool, group_id).await?;
        if parent_group_id == Some(group_id) {
            return Err(AppError::Validation {
                details: "A folder cannot contain itself.".into(),
            });
        }
        if let Some(parent) = parent_group_id {
            let parent_row = get_group(pool, parent).await?;
            if parent_row.workspace_id != group.workspace_id {
                return Err(AppError::Validation {
                    details: "Parent folder belongs to another workspace.".into(),
                });
            }
            if is_descendant(pool, group_id, parent).await? {
                return Err(AppError::Validation {
                    details: "A folder cannot be moved into one of its own subfolders.".into(),
                });
            }
        }

        sqlx::query(
            r#"
            UPDATE repository_groups
            SET parent_group_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE id = ?
            "#,
        )
        .bind(parent_group_id)
        .bind(group_id)
        .execute(pool)
        .await
        .map_err(AppError::from)?;
        get_group(pool, group_id).await
    }

    pub async fn delete(pool: &SqlitePool, group_id: &str) -> AppResult<()> {
        let group = get_group(pool, group_id).await?;
        let mut tx = pool.begin().await.map_err(AppError::from)?;
        sqlx::query(
            r#"
            UPDATE repository_groups
            SET parent_group_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE parent_group_id = ?
            "#,
        )
        .bind(&group.parent_group_id)
        .bind(group_id)
        .execute(&mut *tx)
        .await
        .map_err(AppError::from)?;
        sqlx::query(
            r#"
            UPDATE repositories
            SET group_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE group_id = ?
            "#,
        )
        .bind(&group.parent_group_id)
        .bind(group_id)
        .execute(&mut *tx)
        .await
        .map_err(AppError::from)?;
        sqlx::query("DELETE FROM repository_groups WHERE id = ?")
            .bind(group_id)
            .execute(&mut *tx)
            .await
            .map_err(AppError::from)?;
        tx.commit().await.map_err(AppError::from)?;
        Ok(())
    }

    pub async fn assign_repository(
        pool: &SqlitePool,
        repository_id: &str,
        group_id: Option<&str>,
    ) -> AppResult<()> {
        if let Some(group_id) = group_id {
            let group = get_group(pool, group_id).await?;
            let linked: Option<i64> = sqlx::query_scalar(
                r#"
                SELECT 1
                FROM workspace_repositories
                WHERE workspace_id = ? AND repository_id = ?
                "#,
            )
            .bind(&group.workspace_id)
            .bind(repository_id)
            .fetch_optional(pool)
            .await
            .map_err(AppError::from)?;
            if linked.is_none() {
                return Err(AppError::Validation {
                    details: "That repository is not in this folder's workspace.".into(),
                });
            }
        } else {
            let exists: Option<i64> = sqlx::query_scalar("SELECT 1 FROM repositories WHERE id = ?")
                .bind(repository_id)
                .fetch_optional(pool)
                .await
                .map_err(AppError::from)?;
            if exists.is_none() {
                return Err(AppError::NotFound {
                    details: "Repository was not found.".into(),
                });
            }
        }

        sqlx::query(
            r#"
            UPDATE repositories
            SET group_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE id = ?
            "#,
        )
        .bind(group_id)
        .bind(repository_id)
        .execute(pool)
        .await
        .map_err(AppError::from)?;
        Ok(())
    }
}

fn validate_name(name: &str) -> AppResult<String> {
    let name = name.trim();
    if name.is_empty() {
        return Err(AppError::Validation {
            details: "Folder name cannot be empty.".into(),
        });
    }
    if name.chars().count() > 80 {
        return Err(AppError::Validation {
            details: "Folder name must be 80 characters or fewer.".into(),
        });
    }
    Ok(name.to_string())
}

async fn ensure_workspace(pool: &SqlitePool, workspace_id: &str) -> AppResult<()> {
    let exists: Option<i64> = sqlx::query_scalar("SELECT 1 FROM workspaces WHERE id = ?")
        .bind(workspace_id)
        .fetch_optional(pool)
        .await
        .map_err(AppError::from)?;
    if exists.is_none() {
        return Err(AppError::NotFound {
            details: "Workspace was not found.".into(),
        });
    }
    Ok(())
}

async fn get_group(pool: &SqlitePool, group_id: &str) -> AppResult<RepositoryGroupRow> {
    sqlx::query_as(
        r#"
        SELECT id, workspace_id, name, parent_group_id, sort_order, created_at, updated_at
        FROM repository_groups
        WHERE id = ?
        "#,
    )
    .bind(group_id)
    .fetch_optional(pool)
    .await
    .map_err(AppError::from)?
    .ok_or_else(|| AppError::NotFound {
        details: "Folder was not found.".into(),
    })
}

async fn is_descendant(
    pool: &SqlitePool,
    ancestor_id: &str,
    candidate_id: &str,
) -> AppResult<bool> {
    let mut cursor = Some(candidate_id.to_string());
    while let Some(id) = cursor {
        if id == ancestor_id {
            return Ok(true);
        }
        cursor = sqlx::query_scalar("SELECT parent_group_id FROM repository_groups WHERE id = ?")
            .bind(id)
            .fetch_optional(pool)
            .await
            .map_err(AppError::from)?
            .flatten();
    }
    Ok(false)
}

#[cfg(test)]
mod tests {
    use crate::db::init_database;
    use crate::services::group_service::GroupService;
    use crate::services::workspace::{CreateWorkspaceInput, WorkspaceService};

    #[tokio::test]
    async fn folders_nest_and_accept_repositories() {
        let temp = tempfile::tempdir().expect("tempdir");
        let (pool, _) = init_database(&temp.path().to_path_buf()).await.expect("db");
        let workspace = WorkspaceService::create(
            &pool,
            CreateWorkspaceInput {
                name: "Work".into(),
                root_path: Some(temp.path().display().to_string()),
            },
        )
        .await
        .expect("workspace");

        let parent = GroupService::create(&pool, &workspace.id, "Clients", None)
            .await
            .expect("parent");
        let child = GroupService::create(&pool, &workspace.id, "Active", Some(&parent.id))
            .await
            .expect("child");

        let repo_id = uuid::Uuid::new_v4().to_string();
        sqlx::query("INSERT INTO repositories (id, name, path, is_bare) VALUES (?, ?, ?, 0)")
            .bind(&repo_id)
            .bind("demo")
            .bind(temp.path().join("demo").display().to_string())
            .execute(&pool)
            .await
            .expect("repo");
        sqlx::query(
            "INSERT INTO workspace_repositories (workspace_id, repository_id) VALUES (?, ?)",
        )
        .bind(&workspace.id)
        .bind(&repo_id)
        .execute(&pool)
        .await
        .expect("link");

        GroupService::assign_repository(&pool, &repo_id, Some(&child.id))
            .await
            .expect("assign");
        GroupService::move_group(&pool, &child.id, None)
            .await
            .expect("move to root");
        let moved = GroupService::move_group(&pool, &child.id, Some(&parent.id))
            .await
            .expect("move back");
        assert_eq!(moved.parent_group_id.as_deref(), Some(parent.id.as_str()));

        let err = GroupService::move_group(&pool, &parent.id, Some(&child.id))
            .await
            .expect_err("cycle");
        assert!(
            err.to_string().to_lowercase().contains("folder")
                || format!("{err:?}").contains("Validation")
        );

        GroupService::delete(&pool, &parent.id)
            .await
            .expect("delete");
        let groups = GroupService::list(&pool, &workspace.id)
            .await
            .expect("list");
        assert!(groups
            .iter()
            .any(|g| g.id == child.id && g.parent_group_id.is_none()));
        let group_id: Option<String> =
            sqlx::query_scalar("SELECT group_id FROM repositories WHERE id = ?")
                .bind(&repo_id)
                .fetch_one(&pool)
                .await
                .expect("group");
        assert_eq!(group_id.as_deref(), Some(child.id.as_str()));
    }
}
