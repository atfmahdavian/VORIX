use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::staging::StagingService;
use crate::state::AppState;

#[tauri::command]
pub async fn stage_repository_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    paths: Vec<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::stage_paths(
            &ctx.runner,
            &ctx.repo_path,
            &paths,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn stage_all_repository_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::stage_all(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}

#[tauri::command]
pub async fn unstage_repository_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    paths: Vec<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::unstage_paths(
            &ctx.runner,
            &ctx.repo_path,
            &paths,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn unstage_all_repository_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::unstage_all(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}

#[tauri::command]
pub async fn discard_repository_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    paths: Vec<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::discard_paths(
            &ctx.runner,
            &ctx.repo_path,
            &paths,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn discard_all_unstaged_changes(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::discard_all_unstaged(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress)
            .await
    })
    .await
}

#[tauri::command]
pub async fn apply_repository_patch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    patch: String,
    cached: Option<bool>,
    reverse: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        StagingService::apply_patch(
            &ctx.runner,
            &ctx.repo_path,
            &patch,
            cached.unwrap_or(true),
            reverse.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
