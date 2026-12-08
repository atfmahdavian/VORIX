use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, Emitter};

use crate::git::runner::StderrProgressCallback;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitOperationProgressEvent {
    pub operation_id: String,
    pub repository_id: String,
    pub message: String,
}

pub fn stderr_progress_emitter(
    app: AppHandle,
    operation_id: String,
    repository_id: String,
) -> StderrProgressCallback {
    Arc::new(move |message| {
        let _ = app.emit(
            "git-operation-progress",
            GitOperationProgressEvent {
                operation_id: operation_id.clone(),
                repository_id: repository_id.clone(),
                message,
            },
        );
    })
}
