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
        add_repository_worktree, checkout_repository_branch, create_repository_branch,
        delete_repository_branch, list_repository_branches, list_repository_cleanup_branches,
        list_repository_worktrees, merge_repository_branch, rebase_repository_branch,
        remove_repository_worktree, rename_repository_branch,
    },
    clone::{clone_repository, init_repository},
    commit::{
        commit_repository, reset_repository_to_commit, revert_repository_commit,
        squash_unpushed_commits_repository, undo_last_commit_repository,
        undo_unpushed_commits_repository,
    },
    diagnostics::get_diagnostics,
    diff::diff_repository_path,
    discovery::{cancel_discovery, discover_repositories},
    git::detect_git,
    group::{
        assign_repository_group, create_repository_group, delete_repository_group,
        list_repository_groups, move_repository_group, rename_repository_group,
    },
    history::{
        get_repository_blame_summary, list_commit_files, list_repository_commits,
        list_repository_commits_since, list_unpushed_repository_commits,
        list_workspace_contributor_activity,
    },
    identity::{
        get_global_identity, get_repository_identity, set_global_identity, set_repository_identity,
    },
    integration::{
        cherry_pick_repository_commit, checkout_repository_pull_request,
        create_repository_issue, create_repository_pull_request, create_repository_tag,
        delete_repository_tag, fetch_repository_lfs, fork_repository_on_github,
        get_github_account, get_github_auth_status, logout_github, lookup_github_profile,
        start_github_web_login, update_github_profile,
        get_repository_gitignore, get_repository_lfs_status,
        list_repository_ci_checks, list_repository_hooks, list_repository_issues,
        list_repository_pull_requests, list_repository_submodules, list_repository_tags,
        ignore_repository_paths, open_repository_in_system, pull_repository_lfs,
        push_repository_tag,
        read_repository_file_preview, rerun_repository_ci_checks, resolve_conflict_paths,
        set_repository_gitignore,
    },
    remote::{
        add_repository_remote, fetch_repository, list_repository_remotes, pull_repository,
        push_repository, remove_repository_remote, set_repository_remote_url,
    },
    repository::{
        list_favorite_repositories, list_recent_repositories, list_repositories,
        mark_repository_opened, refresh_repository_metadata, register_repository,
        toggle_favorite_repository, unregister_repository,
    },
    settings::{complete_onboarding, get_settings, update_settings},
    staging::{
        apply_repository_patch, discard_all_unstaged_changes, discard_repository_paths,
        stage_all_repository_paths, stage_repository_paths, unstage_all_repository_paths,
        unstage_repository_paths,
    },
    stash::{
        list_repository_stashes, stash_apply_repository, stash_drop_repository,
        stash_pop_repository, stash_push_repository,
    },
    status::get_repository_status,
    workspace::{create_workspace, delete_workspace, list_workspaces, select_directory},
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
            delete_workspace,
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
            apply_repository_patch,
            commit_repository,
            undo_last_commit_repository,
            undo_unpushed_commits_repository,
            revert_repository_commit,
            reset_repository_to_commit,
            squash_unpushed_commits_repository,
            list_repository_branches,
            create_repository_branch,
            checkout_repository_branch,
            rename_repository_branch,
            delete_repository_branch,
            merge_repository_branch,
            rebase_repository_branch,
            list_repository_cleanup_branches,
            list_repository_worktrees,
            add_repository_worktree,
            remove_repository_worktree,
            list_repository_remotes,
            add_repository_remote,
            set_repository_remote_url,
            remove_repository_remote,
            fetch_repository,
            pull_repository,
            push_repository,
            list_repository_stashes,
            stash_push_repository,
            stash_pop_repository,
            stash_apply_repository,
            stash_drop_repository,
            list_repository_commits,
            list_unpushed_repository_commits,
            list_repository_commits_since,
            get_repository_blame_summary,
            list_commit_files,
            list_workspace_contributor_activity,
            diff_repository_path,
            init_repository,
            clone_repository,
            get_repository_identity,
            set_repository_identity,
            get_global_identity,
            set_global_identity,
            resolve_conflict_paths,
            cherry_pick_repository_commit,
            list_repository_tags,
            create_repository_tag,
            delete_repository_tag,
            push_repository_tag,
            get_repository_gitignore,
            set_repository_gitignore,
            ignore_repository_paths,
            open_repository_in_system,
            read_repository_file_preview,
            list_repository_submodules,
            get_repository_lfs_status,
            list_repository_pull_requests,
            get_github_account,
            update_github_profile,
            get_github_auth_status,
            start_github_web_login,
            logout_github,
            lookup_github_profile,
            create_repository_pull_request,
            checkout_repository_pull_request,
            list_repository_ci_checks,
            fork_repository_on_github,
            list_repository_issues,
            create_repository_issue,
            rerun_repository_ci_checks,
            list_repository_hooks,
            pull_repository_lfs,
            fetch_repository_lfs,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
