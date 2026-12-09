use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::commit_service::{CommitResult, CommitService, UndoCommitResult};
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

#[tauri::command]
pub async fn undo_last_commit_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<UndoCommitResult, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::undo_last_commit(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}

#[tauri::command]
pub async fn undo_unpushed_commits_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    count: u32,
    operation_id: Option<String>,
) -> Result<UndoCommitResult, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::undo_unpushed_commits(
            &ctx.runner,
            &ctx.repo_path,
            count,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn revert_repository_commit(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    commit_hash: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::revert_commit(
            &ctx.runner,
            &ctx.repo_path,
            &commit_hash,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn reset_repository_to_commit(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    target: String,
    mode: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::reset_to(
            &ctx.runner,
            &ctx.repo_path,
            &target,
            &mode,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn squash_unpushed_commits_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    count: u32,
    message: String,
    operation_id: Option<String>,
) -> Result<CommitResult, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        CommitService::squash_unpushed(
            &ctx.runner,
            &ctx.repo_path,
            count,
            &message,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
