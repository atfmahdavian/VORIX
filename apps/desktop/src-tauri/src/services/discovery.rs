use serde::Serialize;
use sqlx::SqlitePool;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::git::discovery::{scan_for_repositories, DiscoveredRepository, DiscoveryScanOptions};
use crate::services::group_service::GroupService;
use crate::services::repository::{
    refresh_repository_metadata_for_path, RegisterRepositoryInput, RepositoryService,
};
use crate::services::settings::SettingsService;
use crate::state::CancelRegistry;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveryProgressEvent {
    pub operation_id: String,
    pub scanned: u32,
    pub found: u32,
    pub current_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveryResult {
    pub discovered: Vec<DiscoveredRepository>,
    pub registered_ids: Vec<String>,
}

pub struct DiscoveryService;

#[derive(Debug, Clone)]
pub struct DiscoverAndRegisterRequest<'a> {
    pub operation_id: &'a str,
    pub workspace_id: &'a str,
    pub root_path: &'a str,
    pub max_depth: u32,
    pub auto_register: bool,
    /// Existing VORIX folder to place every imported repo into.
    pub group_id: Option<&'a str>,
    /// Create (or reuse) a root folder with this name, then place imports there.
    pub create_group_name: Option<&'a str>,
}

impl DiscoveryService {
    pub async fn load_exclusion_patterns(pool: &SqlitePool) -> AppResult<Vec<String>> {
        let rows: Vec<(String,)> =
            sqlx::query_as("SELECT pattern FROM discovery_exclusions ORDER BY pattern ASC")
                .fetch_all(pool)
                .await?;
        Ok(rows.into_iter().map(|(pattern,)| pattern).collect())
    }

    pub async fn discover_and_register(
        pool: &SqlitePool,
        app: &AppHandle,
        cancel_registry: &CancelRegistry,
        request: DiscoverAndRegisterRequest<'_>,
    ) -> AppResult<DiscoveryResult> {
        let cancel = cancel_registry.flag_for(request.operation_id).await;
        if cancel.load(std::sync::atomic::Ordering::Relaxed) {
            return Err(AppError::GitCancelled);
        }

        let settings = SettingsService::get(pool).await?;
        let exclusions = Self::load_exclusion_patterns(pool).await?;
        let mut options =
            DiscoveryScanOptions::with_defaults(request.root_path.into(), request.max_depth);
        options.exclusions = exclusions;

        let discovered = scan_for_repositories(&options)?;

        let target_group_id =
            resolve_import_group(pool, request.workspace_id, request.group_id, request.create_group_name)
                .await?;

        let mut registered_ids = Vec::new();
        for (index, repo) in discovered.iter().enumerate() {
            if cancel.load(std::sync::atomic::Ordering::Relaxed) {
                return Err(AppError::GitCancelled);
            }

            let _ = app.emit(
                "discovery-progress",
                DiscoveryProgressEvent {
                    operation_id: request.operation_id.to_string(),
                    scanned: (index + 1) as u32,
                    found: discovered.len() as u32,
                    current_path: Some(repo.path.display().to_string()),
                },
            );

            if request.auto_register {
                let input = RegisterRepositoryInput {
                    path: repo.path.display().to_string(),
                    workspace_id: request.workspace_id.to_string(),
                    group_id: target_group_id.clone(),
                    name: None,
                };
                match RepositoryService::register(
                    pool,
                    settings.git_executable_path.as_deref(),
                    input,
                )
                .await
                {
                    Ok(row) => registered_ids.push(row.id),
                    Err(AppError::AlreadyExists { .. }) => {
                        let refreshed = refresh_repository_metadata_for_path(
                            pool,
                            settings.git_executable_path.as_deref(),
                            &repo.path.display().to_string(),
                        )
                        .await?;
                        if let Some(row) = refreshed {
                            if let Some(group_id) = target_group_id.as_deref() {
                                GroupService::assign_repository(pool, &row.id, Some(group_id))
                                    .await?;
                            }
                            registered_ids.push(row.id);
                        }
                    }
                    Err(other) => return Err(other),
                }
            }
        }

        sqlx::query(
            r#"
            INSERT INTO operation_history (id, operation_type, target_path, status, message)
            VALUES (?, 'discover_repositories', ?, 'success', ?)
            "#,
        )
        .bind(Uuid::new_v4().to_string())
        .bind(request.root_path)
        .bind(format!("Discovered {} repositories", discovered.len()))
        .execute(pool)
        .await?;

        cancel_registry.clear(request.operation_id).await;

        Ok(DiscoveryResult {
            discovered,
            registered_ids,
        })
    }
}

async fn resolve_import_group(
    pool: &SqlitePool,
    workspace_id: &str,
    group_id: Option<&str>,
    create_group_name: Option<&str>,
) -> AppResult<Option<String>> {
    if let Some(name) = create_group_name.map(str::trim).filter(|n| !n.is_empty()) {
        match GroupService::create(pool, workspace_id, name, None).await {
            Ok(group) => return Ok(Some(group.id)),
            Err(AppError::AlreadyExists { .. }) => {
                let existing = GroupService::list(pool, workspace_id)
                    .await?
                    .into_iter()
                    .find(|group| {
                        group.parent_group_id.is_none()
                            && group.name.eq_ignore_ascii_case(name)
                    });
                if let Some(group) = existing {
                    return Ok(Some(group.id));
                }
                // Fallback: unique sibling name
                let unique = format!("{name} (import)");
                let group = GroupService::create(pool, workspace_id, &unique, None).await?;
                return Ok(Some(group.id));
            }
            Err(other) => return Err(other),
        }
    }

    if let Some(group_id) = group_id.map(str::trim).filter(|id| !id.is_empty()) {
        // Validate the folder exists in this workspace.
        let group = GroupService::list(pool, workspace_id)
            .await?
            .into_iter()
            .find(|entry| entry.id == group_id);
        if group.is_none() {
            return Err(AppError::NotFound {
                details: "Destination folder was not found.".into(),
            });
        }
        return Ok(Some(group_id.to_string()));
    }

    Ok(None)
}
