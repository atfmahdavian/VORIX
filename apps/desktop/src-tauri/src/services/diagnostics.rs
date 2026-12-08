use serde::Serialize;
use sqlx::SqlitePool;

use crate::error::AppResult;
use crate::git::detect::{detect_git, GitInstallation};
use crate::services::settings::SettingsService;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDiagnostics {
    pub app_version: String,
    pub platform: String,
    pub arch: String,
    pub git: GitInstallation,
    pub database_path: String,
}

pub struct DiagnosticsService;

impl DiagnosticsService {
    pub async fn collect(
        pool: &SqlitePool,
        database_path: &str,
        app_version: &str,
    ) -> AppResult<AppDiagnostics> {
        let settings = SettingsService::get(pool).await?;
        let git = detect_git(settings.git_executable_path.as_deref()).await;

        Ok(AppDiagnostics {
            app_version: app_version.to_string(),
            platform: std::env::consts::OS.to_string(),
            arch: std::env::consts::ARCH.to_string(),
            git,
            database_path: database_path.to_string(),
        })
    }
}
