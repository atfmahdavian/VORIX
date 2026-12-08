mod commands;
mod db;
mod error;
mod git;
mod services;
mod state;

use std::sync::Arc;

use tauri::Manager;
use tracing_subscriber::EnvFilter;

use crate::commands::{
    diagnostics::get_diagnostics,
    git::detect_git,
    repository::{
        list_favorite_repositories, list_recent_repositories, list_repositories,
        mark_repository_opened, register_repository, toggle_favorite_repository,
    },
    settings::{complete_onboarding, get_settings, update_settings},
    workspace::{create_workspace, list_workspaces, select_directory},
};
use crate::db::init_database;
use crate::state::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .with_target(false)
        .init();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let resolver = app.path();
            let app_data_dir = resolver
                .app_data_dir()
                .map_err(|err| format!("Unable to resolve app data dir: {err}"))?;

            let (pool, database_path) =
                tauri::async_runtime::block_on(init_database(&app_data_dir))?;

            let app_version = app.package_info().version.to_string();

            app.manage(AppState {
                pool,
                database_path,
                app_version: Arc::<str>::from(app_version),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_settings,
            update_settings,
            complete_onboarding,
            detect_git,
            get_diagnostics,
            list_workspaces,
            create_workspace,
            select_directory,
            list_repositories,
            register_repository,
            list_recent_repositories,
            list_favorite_repositories,
            toggle_favorite_repository,
            mark_repository_opened,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
