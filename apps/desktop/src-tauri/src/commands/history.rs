use std::collections::HashMap;
use std::path::PathBuf;

use tauri::State;

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::git::detect::resolve_git_executable;
use crate::git::runner::GitRunner;
use crate::services::history_service::{
    BlameSummary, CommitFileChange, CommitHistoryPage, CommitSummary, ContributorActivity,
    HistoryService, WorkspaceContributorActivity,
};
use crate::services::repository::RepositoryService;
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn list_repository_commits(
    state: State<'_, AppState>,
    repository_id: String,
    limit: Option<u32>,
    cursor: Option<String>,
    search: Option<String>,
) -> Result<CommitHistoryPage, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let limit = limit.unwrap_or(50);
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::list_commits(
            &ctx.runner,
            &ctx.repo_path,
            limit,
            cursor.as_deref(),
            search.as_deref(),
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn list_unpushed_repository_commits(
    state: State<'_, AppState>,
    repository_id: String,
    limit: Option<u32>,
) -> Result<Vec<CommitSummary>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let limit = limit.unwrap_or(100);
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::list_unpushed_commits(&ctx.runner, &ctx.repo_path, limit).await
    })
    .await
}

#[tauri::command]
pub async fn list_commit_files(
    state: State<'_, AppState>,
    repository_id: String,
    commit_hash: String,
) -> Result<Vec<CommitFileChange>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::commit_files(&ctx.runner, &ctx.repo_path, &commit_hash).await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_commits_since(
    state: State<'_, AppState>,
    repository_id: String,
    since: String,
    limit: Option<u32>,
) -> Result<Vec<CommitSummary>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let limit = limit.unwrap_or(40);
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::list_commits_since(&ctx.runner, &ctx.repo_path, &since, limit).await
    })
    .await
}

#[tauri::command]
pub async fn get_repository_blame_summary(
    state: State<'_, AppState>,
    repository_id: String,
    path: String,
) -> Result<BlameSummary, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        HistoryService::blame_summary(&ctx.runner, &ctx.repo_path, &path).await
    })
    .await
}

#[tauri::command]
pub async fn list_workspace_contributor_activity(
    state: State<'_, AppState>,
    workspace_id: String,
    max_commits_per_repo: Option<u32>,
) -> Result<WorkspaceContributorActivity, AppError> {
    let max_commits = max_commits_per_repo.unwrap_or(2_000).clamp(50, 8_000);
    let settings = SettingsService::get(&state.pool).await?;
    let git = resolve_git_executable(settings.git_executable_path.as_deref())?;
    let runner = GitRunner::new(git);
    let repos = RepositoryService::list(&state.pool, Some(workspace_id.as_str())).await?;

    #[derive(Default)]
    struct Acc {
        name: String,
        email: String,
        commits: u32,
        additions: u64,
        deletions: u64,
    }

    let mut merged: HashMap<String, Acc> = HashMap::new();
    let mut scanned = 0u32;

    for repo in &repos {
        let path = PathBuf::from(&repo.path);
        let stats = match HistoryService::contributor_stats(&runner, &path, max_commits).await {
            Ok(stats) => stats,
            Err(_) => continue,
        };
        scanned = scanned.saturating_add(1);
        for row in stats {
            let key = if row.email.trim().is_empty() {
                row.name.to_ascii_lowercase()
            } else {
                row.email.to_ascii_lowercase()
            };
            let entry = merged.entry(key).or_insert_with(|| Acc {
                name: row.name.clone(),
                email: row.email.clone(),
                ..Acc::default()
            });
            if entry.name.is_empty() {
                entry.name = row.name.clone();
            }
            if entry.email.is_empty() && !row.email.is_empty() {
                entry.email = row.email.clone();
            }
            entry.commits = entry.commits.saturating_add(row.commits);
            entry.additions = entry.additions.saturating_add(row.additions);
            entry.deletions = entry.deletions.saturating_add(row.deletions);
        }
    }

    let mut contributors: Vec<ContributorActivity> = merged
        .into_values()
        .map(|a| ContributorActivity {
            changes: a.additions.saturating_add(a.deletions),
            name: if a.name.is_empty() {
                a.email.clone()
            } else {
                a.name
            },
            email: a.email,
            commits: a.commits,
            additions: a.additions,
            deletions: a.deletions,
        })
        .collect();
    contributors.sort_by(|a, b| {
        b.commits
            .cmp(&a.commits)
            .then(b.changes.cmp(&a.changes))
            .then(a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });
    // Keep the dashboard readable.
    contributors.truncate(24);

    Ok(WorkspaceContributorActivity {
        contributors,
        repository_count: repos.len() as u32,
        scanned_repository_count: scanned,
        max_commits_per_repo: max_commits,
    })
}
