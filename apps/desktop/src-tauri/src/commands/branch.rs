use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::branch_service::{
    BranchInfo, BranchService, CleanupBranch, GitWorktree,
};
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_branches(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<BranchInfo>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::list_branches(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn create_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    checkout: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::create_branch(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            checkout.unwrap_or(true),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn checkout_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::checkout_branch(&ctx.runner, &ctx.repo_path, &name, ctx.cancel, ctx.progress)
            .await
    })
    .await
}

#[tauri::command]
pub async fn rename_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    old_name: String,
    new_name: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::rename_branch(
            &ctx.runner,
            &ctx.repo_path,
            &old_name,
            &new_name,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn delete_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    force: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    // Force-delete (`-D`) is intentionally unavailable through the app surface.
    // Keep the parameter for API stability but never honor it.
    let _force = force;
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::delete_branch(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            false,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn rebase_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    onto: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::rebase_onto(
            &ctx.runner,
            &ctx.repo_path,
            onto.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn merge_repository_branch(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    source: String,
    ff_only: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::merge_branch(
            &ctx.runner,
            &ctx.repo_path,
            &source,
            ff_only.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_cleanup_branches(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<CleanupBranch>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    BranchService::list_cleanup_branches(&ctx.runner, &ctx.repo_path).await
}

#[tauri::command]
pub async fn list_repository_worktrees(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<GitWorktree>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    BranchService::list_worktrees(&ctx.runner, &ctx.repo_path).await
}

#[tauri::command]
pub async fn add_repository_worktree(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    path: String,
    branch: Option<String>,
    create_branch: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::add_worktree(
            &ctx.runner,
            &ctx.repo_path,
            &path,
            branch.as_deref(),
            create_branch.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn remove_repository_worktree(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    path: String,
    force: Option<bool>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        BranchService::remove_worktree(
            &ctx.runner,
            &ctx.repo_path,
            &path,
            force.unwrap_or(false),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}
