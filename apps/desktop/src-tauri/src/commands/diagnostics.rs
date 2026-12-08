use tauri::State;

use crate::error::AppError;
use crate::services::diagnostics::{AppDiagnostics, DiagnosticsService};
use crate::state::AppState;

#[tauri::command]
pub async fn get_diagnostics(state: State<'_, AppState>) -> Result<AppDiagnostics, AppError> {
    DiagnosticsService::collect(
        &state.pool,
        &state.database_path.display().to_string(),
        &state.app_version,
    )
    .await
}
