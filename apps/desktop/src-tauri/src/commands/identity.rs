use tauri::State;

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::identity_service::{GitIdentity, IdentityService, SetIdentityInput};
use crate::services::repo_context::git_runner_for_settings;
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn get_repository_identity(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<GitIdentity, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IdentityService::read_identity(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn set_repository_identity(
    state: State<'_, AppState>,
    repository_id: String,
    input: SetIdentityInput,
) -> Result<GitIdentity, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IdentityService::set_identity(&ctx.runner, &ctx.repo_path, input).await
    })
    .await
}

#[tauri::command]
pub async fn get_global_identity(state: State<'_, AppState>) -> Result<GitIdentity, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    let runner =
        git_runner_for_settings(&state.pool, settings.git_executable_path.as_deref()).await?;
    IdentityService::read_global_identity(&runner).await
}

#[tauri::command]
pub async fn set_global_identity(
    state: State<'_, AppState>,
    input: SetIdentityInput,
) -> Result<GitIdentity, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    let runner =
        git_runner_for_settings(&state.pool, settings.git_executable_path.as_deref()).await?;
    let mut global_input = input;
    global_input.global = true;
    IdentityService::set_global_identity(&runner, global_input).await
}
