use tauri::{AppHandle, State};

use crate::commands::git_common::{prepare_repo_operation, with_repo_lock};
use crate::error::AppError;
use crate::services::integration_service::{
    CiCheck, CreatedPullRequest, FilePreview, GithubAuthStatus, GithubIssue, GithubPullRequest,
    GitHook, GitTag, IntegrationService, LfsStatus, SubmoduleInfo,
};
use crate::services::settings::SettingsService;
use crate::state::AppState;

#[tauri::command]
pub async fn resolve_conflict_paths(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    paths: Vec<String>,
    strategy: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::resolve_conflict(
            &ctx.runner,
            &ctx.repo_path,
            &paths,
            &strategy,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn cherry_pick_repository_commit(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    commit_hash: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::cherry_pick(
            &ctx.runner,
            &ctx.repo_path,
            &commit_hash,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_tags(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<GitTag>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::list_tags(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn create_repository_tag(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    message: Option<String>,
    target: Option<String>,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::create_tag(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            message.as_deref(),
            target.as_deref(),
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn delete_repository_tag(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    name: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::delete_tag(
            &ctx.runner,
            &ctx.repo_path,
            &name,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn push_repository_tag(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    remote: String,
    name: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::push_tag(
            &ctx.runner,
            &ctx.repo_path,
            &remote,
            &name,
            ctx.cancel,
            ctx.progress,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn get_repository_gitignore(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<String, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::read_gitignore(&ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn set_repository_gitignore(
    state: State<'_, AppState>,
    repository_id: String,
    contents: String,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::write_gitignore(&ctx.repo_path, &contents).await
    })
    .await
}

#[tauri::command]
pub async fn ignore_repository_paths(
    state: State<'_, AppState>,
    repository_id: String,
    patterns: Vec<String>,
    paths: Option<Vec<String>>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let untrack = paths.unwrap_or_else(|| patterns.clone());
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::ignore_paths(
            &ctx.runner,
            &ctx.repo_path,
            &patterns,
            &untrack,
            ctx.cancel,
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn open_repository_in_system(
    state: State<'_, AppState>,
    repository_id: String,
    action: String,
    path: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    let settings = SettingsService::get(&state.pool).await?;
    IntegrationService::open_in_system(
        &ctx.repo_path,
        &action,
        settings.external_editor_path.as_deref(),
        path.as_deref(),
    )
}

#[tauri::command]
pub async fn read_repository_file_preview(
    state: State<'_, AppState>,
    repository_id: String,
    path: String,
    commit_hash: Option<String>,
) -> Result<FilePreview, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::read_file_preview(
            &ctx.runner,
            &ctx.repo_path,
            &path,
            commit_hash.as_deref(),
        )
        .await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_submodules(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<SubmoduleInfo>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::list_submodules(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn get_repository_lfs_status(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<LfsStatus, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::lfs_status(&ctx.runner, &ctx.repo_path).await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_pull_requests(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<GithubPullRequest>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::list_github_pull_requests(&ctx.repo_path).await
}

#[tauri::command]
pub async fn get_github_auth_status() -> Result<GithubAuthStatus, AppError> {
    IntegrationService::github_auth_status().await
}

#[tauri::command]
pub async fn get_github_account(
) -> Result<Option<crate::services::integration_service::GithubAccount>, AppError> {
    IntegrationService::github_account().await
}

#[tauri::command]
pub async fn update_github_profile(
    name: Option<String>,
    bio: Option<String>,
    company: Option<String>,
    location: Option<String>,
    blog: Option<String>,
) -> Result<Option<crate::services::integration_service::GithubAccount>, AppError> {
    IntegrationService::update_github_profile(name, bio, company, location, blog).await
}

#[tauri::command]
pub async fn start_github_web_login(
    app: AppHandle,
) -> Result<GithubAuthStatus, AppError> {
    IntegrationService::start_github_web_login(&app).await
}

#[tauri::command]
pub async fn logout_github() -> Result<GithubAuthStatus, AppError> {
    IntegrationService::logout_github().await
}

#[tauri::command]
pub async fn lookup_github_profile(
    login: Option<String>,
    email: Option<String>,
) -> Result<Option<crate::services::integration_service::GithubProfile>, AppError> {
    IntegrationService::lookup_github_profile(login.as_deref(), email.as_deref()).await
}

#[tauri::command]
pub async fn create_repository_pull_request(
    state: State<'_, AppState>,
    repository_id: String,
    title: String,
    body: Option<String>,
    base: Option<String>,
    draft: Option<bool>,
) -> Result<CreatedPullRequest, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::create_pull_request(
        &ctx.repo_path,
        &title,
        body.as_deref(),
        base.as_deref(),
        draft.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn checkout_repository_pull_request(
    state: State<'_, AppState>,
    repository_id: String,
    number: u32,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::checkout_pull_request(&ctx.repo_path, number).await
    })
    .await
}

#[tauri::command]
pub async fn list_repository_ci_checks(
    state: State<'_, AppState>,
    repository_id: String,
    pr_number: Option<u32>,
) -> Result<Vec<CiCheck>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::list_ci_checks(&ctx.repo_path, pr_number).await
}

#[tauri::command]
pub async fn fork_repository_on_github(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<String, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::fork_repository(&ctx.repo_path).await
}

#[tauri::command]
pub async fn list_repository_issues(
    state: State<'_, AppState>,
    repository_id: String,
    issue_state: Option<String>,
) -> Result<Vec<GithubIssue>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::list_github_issues(&ctx.repo_path, issue_state.as_deref()).await
}

#[tauri::command]
pub async fn create_repository_issue(
    state: State<'_, AppState>,
    repository_id: String,
    title: String,
    body: Option<String>,
) -> Result<GithubIssue, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::create_github_issue(&ctx.repo_path, &title, body.as_deref()).await
}

#[tauri::command]
pub async fn rerun_repository_ci_checks(
    state: State<'_, AppState>,
    repository_id: String,
    pr_number: Option<u32>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::rerun_ci_checks(&ctx.repo_path, pr_number).await
}

#[tauri::command]
pub async fn list_repository_hooks(
    state: State<'_, AppState>,
    repository_id: String,
) -> Result<Vec<GitHook>, AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, None, None).await?;
    IntegrationService::list_hooks(&ctx.repo_path).await
}

#[tauri::command]
pub async fn pull_repository_lfs(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::lfs_pull(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}

#[tauri::command]
pub async fn fetch_repository_lfs(
    app: AppHandle,
    state: State<'_, AppState>,
    repository_id: String,
    operation_id: Option<String>,
) -> Result<(), AppError> {
    let ctx = prepare_repo_operation(&state, &repository_id, operation_id, Some(app)).await?;
    with_repo_lock(&state, &ctx.repo_path, || async {
        IntegrationService::lfs_fetch(&ctx.runner, &ctx.repo_path, ctx.cancel, ctx.progress).await
    })
    .await
}
