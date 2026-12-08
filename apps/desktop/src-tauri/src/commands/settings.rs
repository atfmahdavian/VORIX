use tauri::State;

use crate::error::AppError;
use crate::services::settings::{ApplicationSettings, SettingsService, UpdateSettingsInput};
use crate::state::AppState;

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<ApplicationSettings, AppError> {
    SettingsService::get(&state.pool).await
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, AppState>,
    patch: UpdateSettingsInput,
) -> Result<ApplicationSettings, AppError> {
    SettingsService::update(&state.pool, patch).await
}

#[tauri::command]
pub async fn complete_onboarding(
    state: State<'_, AppState>,
) -> Result<ApplicationSettings, AppError> {
    SettingsService::update(
        &state.pool,
        UpdateSettingsInput {
            onboarding_completed: Some(true),
            ..Default::default()
        },
    )
    .await
}
