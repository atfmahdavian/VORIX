use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::commit_service::{CommitResult, CommitService};
use crate::state::AppState;

#[tauri::command]
pub async fn commit_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    message: String,
    amend: Option<bool>,
    operation_id: Option<String>,
) -> Result<CommitResult, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::commit(
            &ctx.runner,
            &ctx.repo_path,
            &message,
            amend.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
