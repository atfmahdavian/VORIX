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
pub async fn select_directory(app: tauri::AppHandle) -> Result<Option<String>, AppError> {
    let path = app
        .dialog()
        .file()
        .set_title("Select workspace directory")
        .blocking_pick_folder();

    Ok(path.map(|p| match p {
        tauri_plugin_dialog::FilePath::Path(path) => path.display().to_string(),
        other => other.to_string(),
    }))
}
