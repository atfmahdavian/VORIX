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
    branch::{
        checkout_repository_branch, create_repository_branch, delete_repository_branch,
        list_repository_branches, rename_repository_branch,
    },
    clone::{clone_repository, init_repository},
    commit::commit_repository,
    diagnostics::get_diagnostics,
    diff::diff_repository_path,
    discovery::{cancel_discovery, discover_repositories},
    git::detect_git,
    group::{
        assign_repository_group, create_repository_group, delete_repository_group,
        list_repository_groups, move_repository_group, rename_repository_group,
    },
    history::{
        list_commit_files, list_repository_commits, list_workspace_contributor_activity,
    },
    identity::{get_repository_identity, set_repository_identity},
    remote::{
        add_repository_remote, fetch_repository, list_repository_remotes, pull_repository,
        push_repository, remove_repository_remote, set_repository_remote_url,
        stash_pop_repository, stash_push_repository,
    },
    repository::{
        list_favorite_repositories, list_recent_repositories, list_repositories,
        mark_repository_opened, refresh_repository_metadata, register_repository,
        toggle_favorite_repository, unregister_repository,
    },
    settings::{complete_onboarding, get_settings, update_settings},
    staging::{
        discard_all_unstaged_changes, discard_repository_paths, stage_all_repository_paths,
        stage_repository_paths, unstage_all_repository_paths, unstage_repository_paths,
    },
    status::get_repository_status,
    workspace::{create_workspace, list_workspaces, select_directory},
};
use crate::db::init_database;
use crate::services::repo_lock::RepoLockRegistry;
use crate::state::{AppState, CancelRegistry};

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
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;
            }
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
                cancel_flags: Arc::new(CancelRegistry::new()),
                repo_locks: Arc::new(RepoLockRegistry::new()),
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
            list_repository_groups,
            create_repository_group,
            rename_repository_group,
            move_repository_group,
            delete_repository_group,
            assign_repository_group,
            select_directory,
            list_repositories,
            register_repository,
            list_recent_repositories,
            list_favorite_repositories,
            toggle_favorite_repository,
            mark_repository_opened,
            unregister_repository,
            refresh_repository_metadata,
            discover_repositories,
            cancel_discovery,
            get_repository_status,
            stage_repository_paths,
            stage_all_repository_paths,
            unstage_repository_paths,
            unstage_all_repository_paths,
            discard_repository_paths,
            discard_all_unstaged_changes,
            commit_repository,
            list_repository_branches,
            create_repository_branch,
            checkout_repository_branch,
            rename_repository_branch,
            delete_repository_branch,
            list_repository_remotes,
            add_repository_remote,
            set_repository_remote_url,
            remove_repository_remote,
            fetch_repository,
            pull_repository,
            push_repository,
            stash_push_repository,
            stash_pop_repository,
            list_repository_commits,
            list_commit_files,
            list_workspace_contributor_activity,
            diff_repository_path,
            init_repository,
            clone_repository,
            get_repository_identity,
            set_repository_identity,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
