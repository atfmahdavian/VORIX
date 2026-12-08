use tauri::State;

use crate::error::AppError;
use crate::git::detect::GitInstallation;
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn detect_git(state: State<'_, AppState>) -> Result<GitInstallation, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    Ok(crate::git::detect::detect_git(settings.git_executable_path.as_deref()).await)
}
