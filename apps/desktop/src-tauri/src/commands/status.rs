use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::git::status::RepositoryStatus;
use crate::services::status_service::StatusService;
use crate::state::AppState;

#[tauri::command]
pub async fn get_repository_status(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<RepositoryStatus, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StatusService::load_status(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}
