use tauri::State;

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::history_service::{CommitFileChange, CommitHistoryPage, HistoryService};
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_commits(
    state: State<'_, AppState>,
    repository_id: String,
    limit: Option<u32>,
    cursor: Option<String>,
    search: Option<String>,
) -> Result<CommitHistoryPage, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let limit = limit.unwrap_or(50);
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::list_commits(
            &ctx.runner,
            &ctx.repo_path,
            limit,
            cursor.as_deref(),
            search.as_deref(),
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn list_commit_files(
    state: State<'_, AppState>,
    repository_id: String,
    commit_hash: String,
) -> Result<Vec<CommitFileChange>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::commit_files(&ctx.runner, &ctx.repo_path, &commit_hash).await
    })
    .await
}
