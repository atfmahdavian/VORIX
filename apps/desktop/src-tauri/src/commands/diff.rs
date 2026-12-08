use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::diff_service::{DiffService, FileDiff};
use crate::state::AppState;

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn diff_repository_path(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    kind: String,
    path: Option<String>,
    commit_hash: Option<String>,
    max_bytes: Option<u32>,
    operation_id: Option<String>,
) -> Result<FileDiff, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        DiffService::diff(
            &ctx.runner,
            &ctx.repo_path,
            &kind,
            path.as_deref(),
            commit_hash.as_deref(),
            max_bytes.map(|v| v as usize),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
