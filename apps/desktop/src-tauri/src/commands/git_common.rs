use std::path::PathBuf;
use std::sync::Arc;

use tauri::AppHandle;

use crate::error::AppResult;
use crate::git::runner::GitRunner;
use crate::services::git_progress::stderr_progress_emitter;
use crate::services::repo_context::{
    ensure_repo_exists_on_disk, git_runner_for_settings, repository_row_by_id,
};
use crate::services::settings::SettingsService;
use crate::state::AppState;

pub struct RepoOperationContext {
    pub repo_path: PathBuf,
    pub runner: GitRunner,
    pub cancel: Option<Arc<std::sync::atomic::AtomicBool>>,
    pub progress: Option<crate::git::runner::StderrProgressCallback>,
}

pub async fn prepare_repo_operation(
    state: &AppState,
    repository_id: &str,
    operation_id: Option<String>,
    app: Option<AppHandle>,
) -> AppResult<RepoOperationContext> {
    let settings = SettingsService::get(&state.pool).await?;
    let row = repository_row_by_id(&state.pool, repository_id).await?;
    let repo_path = PathBuf::from(&row.path);
    ensure_repo_exists_on_disk(&repo_path)?;

    let cancel = if let Some(op_id) = operation_id.as_deref() {
        Some(state.cancel_flags.flag_for(op_id).await)
    } else {
        None
    };

    let progress = match (app, operation_id) {
        (Some(handle), Some(op_id)) => Some(stderr_progress_emitter(
            handle,
            op_id,
            repository_id.to_string(),
        )),
        _ => None,
    };

    let runner =
        git_runner_for_settings(&state.pool, settings.git_executable_path.as_deref()).await?;

    Ok(RepoOperationContext {
        repo_path,
        runner,
        cancel,
        progress,
    })
}

pub async fn with_repo_lock<T, F, Fut>(
    state: &AppState,
    path: &std::path::Path,
    operation: F,
) -> AppResult<T>
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = AppResult<T>>,
{
    let _guard = state.repo_locks.try_acquire(path).await?;
    operation().await
}
