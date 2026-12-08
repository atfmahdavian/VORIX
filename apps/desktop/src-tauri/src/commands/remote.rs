use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::remote_service::{RemoteInfo, RemoteService};
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_remotes(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<RemoteInfo>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::list_remotes(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn add_repository_remote(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    url: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::add_remote(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            &url,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn set_repository_remote_url(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    url: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::set_remote_url(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            &url,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn remove_repository_remote(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::remove_remote(&ctx.runner, &ctx.repo_path, &name, ctx.cancel, ctx.progress)
            .await
    })
    .await
}

#[tauri::command]
pub async fn fetch_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    remote: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::fetch(
            &ctx.runner,
            &ctx.repo_path,
            remote.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn pull_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    remote: Option<String>,
    branch: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::pull(
            &ctx.runner,
            &ctx.repo_path,
            remote.as_deref(),
            branch.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn push_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    remote: String,
    branch: String,
    set_upstream: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::push(
            &ctx.runner,
            &ctx.repo_path,
            &remote,
            &branch,
            set_upstream.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn stash_push_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    message: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::stash_push(
            &ctx.runner,
            &ctx.repo_path,
            message.as_deref(),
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
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        RemoteService::stash_pop(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}
