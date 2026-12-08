use tauri::State;

use crate::error::AppError;
use crate::services::group_service::{GroupService, RepositoryGroupRow};
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_groups(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<Vec<RepositoryGroupRow>, AppError> {
    GroupService::list(&state.pool, &workspace_id).await
}

#[tauri::command]
pub async fn create_repository_group(
    state: State<'_, AppState>,
    workspace_id: String,
    name: String,
    parent_group_id: Option<String>,
) -> Result<RepositoryGroupRow, AppError> {
    GroupService::create(
        &state.pool,
        &workspace_id,
        &name,
        parent_group_id.as_deref(),
    )
    .await
}

#[tauri::command]
pub async fn rename_repository_group(
    state: State<'_, AppState>,
    group_id: String,
    name: String,
) -> Result<RepositoryGroupRow, AppError> {
    GroupService::rename(&state.pool, &group_id, &name).await
}

#[tauri::command]
pub async fn move_repository_group(
    state: State<'_, AppState>,
    group_id: String,
    parent_group_id: Option<String>,
) -> Result<RepositoryGroupRow, AppError> {
    GroupService::move_group(&state.pool, &group_id, parent_group_id.as_deref()).await
}

#[tauri::command]
pub async fn delete_repository_group(
    state: State<'_, AppState>,
    group_id: String,
) -> Result<(), AppError> {
    GroupService::delete(&state.pool, &group_id).await
}

#[tauri::command]
pub async fn assign_repository_group(
    state: State<'_, AppState>,
    repository_id: String,
    group_id: Option<String>,
) -> Result<(), AppError> {
    GroupService::assign_repository(&state.pool, &repository_id, group_id.as_deref()).await
}
