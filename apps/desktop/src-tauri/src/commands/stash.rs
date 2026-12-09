use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::stash_service::{StashEntry, StashService};
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_stashes(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<StashEntry>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StashService::list(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn stash_push_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    message: Option<String>,
    include_untracked: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StashService::push(
            &ctx.runner,
            &ctx.repo_path,
            message.as_deref(),
            include_untracked.unwrap_or(true),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn stash_pop_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    stash_ref: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StashService::pop(
            &ctx.runner,
            &ctx.repo_path,
            stash_ref.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn stash_apply_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    stash_ref: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StashService::apply(
            &ctx.runner,
            &ctx.repo_path,
            stash_ref.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn stash_drop_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    stash_ref: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StashService::drop(
            &ctx.runner,
            &ctx.repo_path,
            &stash_ref,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
