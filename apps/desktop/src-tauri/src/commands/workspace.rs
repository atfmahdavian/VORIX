use tauri::State;
use tauri_plugin_dialog::DialogExt;

use crate::db::models::WorkspaceRow;
use crate::error::AppError;
use crate::services::workspace::{CreateWorkspaceInput, WorkspaceService};
use crate::state::AppState;

#[tauri::command]
pub async fn list_workspaces(state: State<'_, AppState>) -> Result<Vec<WorkspaceRow>, AppError> {
    WorkspaceService::list(&state.pool).await
}

#[tauri::command]
pub async fn create_workspace(
    state: State<'_, AppState>,
    input: CreateWorkspaceInput,
) -> Result<WorkspaceRow, AppError> {
    WorkspaceService::create(&state.pool, input).await
}

#[tauri::command]
pub async fn delete_workspace(
    state: State<'_, AppState>,
    workspace_id: String,
) -> Result<(), AppError> {
    WorkspaceService::delete(&state.pool, &workspace_id).await
}

#[tauri::command]
pub async fn select_directory(
    app: tauri::AppHandle,
    title: Option<String>,
) -> Result<Option<String>, AppError> {
    let title = title
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| "Select folder".into());
    let path = app
        .dialog()
        .file()
        .set_title(title)
        .blocking_pick_folder();

    Ok(path.map(|p| match p {
        tauri_plugin_dialog::FilePath::Path(path) => path.display().to_string(),
        other => other.to_string(),
    }))
}
