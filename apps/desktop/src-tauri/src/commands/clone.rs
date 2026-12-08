use std::path::PathBuf;

use serde::Deserialize;
use tauri::{AppHandle, State};
use uuid::Uuid;

use crate::error::AppError;
use crate::git::runner::GitRunner;
use crate::services::clone_service::{CloneRepositoryResult, CloneService, InitRepositoryResult};
use crate::services::git_progress::stderr_progress_emitter;
use crate::services::repository::{RegisterRepositoryInput, RepositoryService};
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn init_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    workspace_id: String,
    path: String,
    bare: Option<bool>,
    operation_id: Option<String>,
    register: Option<bool>,
) -> Result<InitRepositoryResult, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    let runner = GitRunner::new(crate::git::detect::resolve_git_executable(
        settings.git_executable_path.as_deref(),
    )?);
    let target = PathBuf::from(path.trim());
    let cancel = if let Some(op_id) = operation_id.as_deref() {
        Some(state.cancel_flags.flag_for(op_id).await)
    } else {
        None
    };
    let progress = operation_id
        .as_ref()
        .map(|op_id| stderr_progress_emitter(app.clone(), op_id.clone(), "init".into()));

    let result =
        CloneService::init_repository(&runner, &target, bare.unwrap_or(false), cancel, progress)
            .await?;

    if register.unwrap_or(true) {
        RepositoryService::register(
            &state.pool,
            settings.git_executable_path.as_deref(),
            RegisterRepositoryInput {
                path: result.path.display().to_string(),
                workspace_id,
                group_id: None,
                name: None,
            },
        )
        .await?;
    }

    Ok(result)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloneRepositoryInput {
    pub workspace_id: String,
    pub source_url: String,
    pub target_path: String,
    pub bare: Option<bool>,
    pub operation_id: Option<String>,
    pub register: Option<bool>,
}

#[tauri::command]
pub async fn clone_repository(
    app: AppHandle,
    state: State<'_, AppState>,
    input: CloneRepositoryInput,
) -> Result<CloneRepositoryResult, AppError> {
    let settings = SettingsService::get(&state.pool).await?;
    let runner = GitRunner::new(crate::git::detect::resolve_git_executable(
        settings.git_executable_path.as_deref(),
    )?);
    let target = PathBuf::from(input.target_path.trim());
    let op_id = input
        .operation_id
        .unwrap_or_else(|| Uuid::new_v4().to_string());
    let cancel = Some(state.cancel_flags.flag_for(&op_id).await);
    let progress = Some(stderr_progress_emitter(
        app.clone(),
        op_id.clone(),
        "clone".into(),
    ));

    let result = CloneService::clone_repository(
        &runner,
        input.source_url.trim(),
        &target,
        input.bare.unwrap_or(false),
        cancel,
        progress,
    )
    .await?;

    state.cancel_flags.clear(&op_id).await;

    if input.register.unwrap_or(true) {
        RepositoryService::register(
            &state.pool,
            settings.git_executable_path.as_deref(),
            RegisterRepositoryInput {
                path: result.path.display().to_string(),
                workspace_id: input.workspace_id,
                group_id: None,
                name: None,
            },
        )
        .await?;
    }

    Ok(result)
}
