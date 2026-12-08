use tauri::State;

use crate::db::models::RepositoryRow;
use crate::error::AppError;
use crate::services::repository::{
    FavoriteRepositoryDto, RecentRepositoryDto, RegisterRepositoryInput, RepositoryService,
};
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn list_repositories(
    state: State<'_, AppState>,
    workspace_id: Option<String>,
) -> Result<Vec<RepositoryRow>, AppError> {
    RepositoryService::list(&state.pool, workspace_id.as_deref()).await
}

#[tauri::command]
pub async fn register_repository(
    state: State<'_, AppState>,
    input: RegisterRepositoryInput,
) -> Result<RepositoryRow, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    RepositoryService::register(&state.pool, settings.git_executable_path.as_deref(), input).await
}

#[tauri::command]
pub async fn list_recent_repositories(
    state: State<'_, AppState>,
    limit: Option<u32>,
) -> Result<Vec<RecentRepositoryDto>, AppError> {
    RepositoryService::list_recent(&state.pool, limit.unwrap_or(10) as i64).await
}

#[tauri::command]
pub async fn list_favorite_repositories(
    state: State<'_, AppState>,
) -> Result<Vec<FavoriteRepositoryDto>, AppError> {
    RepositoryService::list_favorites(&state.pool).await
}

#[tauri::command]
pub async fn toggle_favorite_repository(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<bool, AppError> {
    RepositoryService::toggle_favorite(&state.pool, &repository_id).await
}

#[tauri::command]
pub async fn mark_repository_opened(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<(), AppError> {
    RepositoryService::mark_opened(&state.pool, &repository_id).await
}

#[tauri::command]
pub async fn unregister_repository(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<(), AppError> {
    RepositoryService::unregister(&state.pool, &repository_id).await
}

#[tauri::command]
pub async fn refresh_repository_metadata(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<RepositoryRow, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    RepositoryService::refresh_metadata(
        &state.pool,
        settings.git_executable_path.as_deref(),
        &repository_id,
    )
    .await
}
