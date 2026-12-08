use tauri::{AppHandle, State};
use uuid::Uuid;

use crate::error::AppError;
use crate::services::discovery::{DiscoverAndRegisterRequest, DiscoveryResult, DiscoveryService};
use crate::state::AppState;

#[tauri::command]
pub async fn discover_repositories(
    app: AppHandle,
    state: State<'_, AppState>,
    workspace_id: String,
    root_path: String,
    max_depth: Option<u32>,
    auto_register: Option<bool>,
    group_id: Option<String>,
    create_group_name: Option<String>,
) -> Result<DiscoveryResult, AppError> {
    let operation_id = Uuid::new_v4().to_string();
    DiscoveryService::discover_and_register(
        &state.pool,
        &app,
        &state.cancel_flags,
        DiscoverAndRegisterRequest {
            operation_id: &operation_id,
            workspace_id: &workspace_id,
            root_path: root_path.trim(),
            max_depth: max_depth.unwrap_or(6),
            auto_register: auto_register.unwrap_or(true),
            group_id: group_id.as_deref(),
            create_group_name: create_group_name.as_deref(),
        },
    )
    .await
}

#[tauri::command]
pub async fn cancel_discovery(
    state: State<'_, AppState>,
    operation_id: String,
) -> Result<(), AppError> {
    state.cancel_flags.request_cancel(&operation_id).await;
    Ok(())
}
