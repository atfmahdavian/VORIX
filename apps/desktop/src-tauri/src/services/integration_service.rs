use std::path::Path;
use std::process::Command;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::{Deserialize, Serialize};

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, long_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitTag {
    pub name: String,
    pub target: String,
    pub message: Option<String>,
    pub is_annotated: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePreview {
    pub path: String,
    pub mime: String,
    pub is_image: bool,
    pub base64: Option<String>,
    pub text: Option<String>,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmoduleInfo {
    pub name: String,
    pub path: String,
    pub url: Option<String>,
    pub head: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LfsStatus {
    pub tracked: bool,
    pub filter_count: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubPullRequest {
    pub number: u32,
    pub title: String,
    pub url: String,
    pub author: Option<String>,
    pub head_ref: Option<String>,
    pub base_ref: Option<String>,
    pub is_draft: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubAuthStatus {
    pub logged_in: bool,
    pub account: Option<String>,
    pub protocol: Option<String>,
    pub detail: Option<String>,
    pub cli_installed: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubProfile {
    pub login: String,
    pub name: Option<String>,
    pub bio: Option<String>,
    pub avatar_url: String,
    pub html_url: String,
    pub email: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubAccount {
    pub login: String,
    pub name: Option<String>,
    pub avatar_url: String,
    pub html_url: String,
    pub bio: Option<String>,
    pub company: Option<String>,
    pub location: Option<String>,
    pub blog: Option<String>,
    pub email: Option<String>,
    pub followers: u32,
    pub public_repos: u32,
    pub created_at: Option<String>,
    pub host: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubLoginProgressEvent {
    pub user_code: Option<String>,
    pub verification_uri: Option<String>,
    pub browser_opened: bool,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CiCheck {
    pub name: String,
    pub state: String,
    pub bucket: Option<String>,
    pub link: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatedPullRequest {
    pub number: u32,
    pub url: String,
    pub title: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GithubIssue {
    pub number: u32,
    pub title: String,
    pub url: String,
    pub author: Option<String>,
    pub state: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitHook {
    pub name: String,
    pub path: String,
    pub executable: bool,
}

pub struct IntegrationService;

impl IntegrationService {
    pub async fn resolve_conflict(
        runner: &GitRunner,
        repo_path: &Path,
        paths: &[String],
        strategy: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        if paths.is_empty() {
            return Err(AppError::Validation {
                details: "No conflicted paths provided.".into(),
            });
        }
        let mode = match strategy {
            "ours" | "theirs" => strategy,
            _ => {
                return Err(AppError::Validation {
                    details: "Conflict strategy must be ours or theirs.".into(),
                });
            }
        };
        for path in paths {
            runner
                .run_checked(GitCommandSpec {
                    args: vec![
                        "checkout".into(),
                        format!("--{mode}"),
                        "--".into(),
                        path.clone(),
                    ],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel: cancel.clone(),
                    on_stderr_progress: progress.clone(),
                })
                .await?;
            runner
                .run_checked(GitCommandSpec {
                    args: vec!["add".into(), "--".into(), path.clone()],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel: cancel.clone(),
                    on_stderr_progress: progress.clone(),
                })
                .await?;
        }
        Ok(())
    }

    pub async fn cherry_pick(
        runner: &GitRunner,
        repo_path: &Path,
        commit_hash: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let hash = commit_hash.trim();
        if hash.is_empty() {
            return Err(AppError::Validation {
                details: "Commit hash is required.".into(),
            });
        }
        let output = runner
            .run(GitCommandSpec {
                args: vec!["cherry-pick".into(), hash.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        if output.exit_code != 0 {
            let details = output.stderr.trim().to_string();
            if details.to_lowercase().contains("conflict") {
                return Err(AppError::Conflict { details });
            }
            return Err(AppError::GitExecutionFailed { details });
        }
        Ok(())
    }

    pub async fn list_tags(
        runner: &GitRunner,
        repo_path: &Path,
    ) -> AppResult<Vec<GitTag>> {
        let output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec![
                    "for-each-ref".into(),
                    "--sort=-creatordate".into(),
                    "--format=%(refname:short)%00%(objectname:short)%00%(subject)%00%(objecttype)"
                        .into(),
                    "refs/tags".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let mut tags = Vec::new();
        for line in output.stdout.lines() {
            if line.is_empty() {
                continue;
            }
            let mut parts = line.split('\0');
            let Some(name) = parts.next().map(str::trim).filter(|v| !v.is_empty()) else {
                continue;
            };
            let target = parts.next().unwrap_or("").to_string();
            let message = parts
                .next()
                .map(str::trim)
                .filter(|v| !v.is_empty())
                .map(str::to_string);
            let object_type = parts.next().unwrap_or("");
            tags.push(GitTag {
                name: name.to_string(),
                target,
                message,
                is_annotated: object_type == "tag",
            });
        }
        Ok(tags)
    }

    pub async fn create_tag(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        message: Option<&str>,
        target: Option<&str>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let name = name.trim();
        if name.is_empty() {
            return Err(AppError::Validation {
                details: "Tag name is required.".into(),
            });
        }
        let mut args = vec!["tag".into()];
        if let Some(message) = message.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("-a".into());
            args.push(name.into());
            args.push("-m".into());
            args.push(message.into());
        } else {
            args.push(name.into());
        }
        if let Some(target) = target.map(str::trim).filter(|v| !v.is_empty()) {
            args.push(target.into());
        }
        runner
            .run_checked(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn delete_tag(
        runner: &GitRunner,
        repo_path: &Path,
        name: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let name = name.trim();
        if name.is_empty() {
            return Err(AppError::Validation {
                details: "Tag name is required.".into(),
            });
        }
        runner
            .run_checked(GitCommandSpec {
                args: vec!["tag".into(), "-d".into(), name.into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn push_tag(
        runner: &GitRunner,
        repo_path: &Path,
        remote: &str,
        name: &str,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        let remote = remote.trim();
        let name = name.trim();
        if remote.is_empty() || name.is_empty() {
            return Err(AppError::Validation {
                details: "Remote and tag name are required.".into(),
            });
        }
        runner
            .run_checked(GitCommandSpec {
                args: vec![
                    "push".into(),
                    remote.into(),
                    format!("refs/tags/{name}"),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn read_gitignore(repo_path: &Path) -> AppResult<String> {
        let path = repo_path.join(".gitignore");
        match tokio::fs::read_to_string(&path).await {
            Ok(contents) => Ok(contents),
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
            Err(err) => Err(AppError::Internal {
                details: format!("Could not read .gitignore: {err}"),
            }),
        }
    }

    pub async fn write_gitignore(repo_path: &Path, contents: &str) -> AppResult<()> {
        let path = repo_path.join(".gitignore");
        tokio::fs::write(&path, contents)
            .await
            .map_err(|err| AppError::Internal {
                details: format!("Could not write .gitignore: {err}"),
            })?;
        Ok(())
    }

    /// Append ignore patterns to `.gitignore` and untrack matching paths (keep on disk).
    pub async fn ignore_paths(
        runner: &GitRunner,
        repo_path: &Path,
        patterns: &[String],
        untrack_paths: &[String],
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<()> {
        let cleaned: Vec<String> = patterns
            .iter()
            .map(|p| p.trim().replace('\\', "/"))
            .filter(|p| !p.is_empty())
            .collect();
        if cleaned.is_empty() {
            return Err(AppError::Validation {
                details: "No ignore patterns provided.".into(),
            });
        }

        let existing = Self::read_gitignore(repo_path).await?;
        let existing_set: std::collections::HashSet<&str> = existing
            .lines()
            .map(str::trim)
            .filter(|line| !line.is_empty() && !line.starts_with('#'))
            .collect();

        let mut additions = Vec::new();
        for pattern in &cleaned {
            if !existing_set.contains(pattern.as_str()) {
                additions.push(pattern.clone());
            }
        }

        if !additions.is_empty() {
            let mut next = existing;
            if !next.is_empty() && !next.ends_with('\n') {
                next.push('\n');
            }
            if next.is_empty() {
                next.push_str("# Added by VORIX\n");
            } else if !next.contains("Added by VORIX") {
                next.push_str("\n# Added by VORIX\n");
            }
            for pattern in &additions {
                next.push_str(pattern);
                next.push('\n');
            }
            Self::write_gitignore(repo_path, &next).await?;
        }

        let mut tracked = Vec::new();
        for path in untrack_paths {
            let relative = path.trim().trim_start_matches("./").replace('\\', "/");
            if relative.is_empty() || relative.contains("..") {
                continue;
            }
            let tracked_check = runner
                .run(crate::git::runner::GitCommandSpec {
                    args: vec![
                        "ls-files".into(),
                        "--error-unmatch".into(),
                        "--".into(),
                        relative.clone(),
                    ],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: crate::git::runner::default_timeout(),
                    cancel: cancel.clone(),
                    on_stderr_progress: None,
                })
                .await?;
            if tracked_check.exit_code == 0 {
                tracked.push(relative);
            }
        }

        if !tracked.is_empty() {
            let mut args = vec!["rm".into(), "--cached".into(), "-q".into(), "--".into()];
            args.extend(tracked);
            runner
                .run_checked(crate::git::runner::GitCommandSpec {
                    args,
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: crate::git::runner::default_timeout(),
                    cancel,
                    on_stderr_progress: None,
                })
                .await?;
        }

        Ok(())
    }

    /// Read a worktree file for image/text preview (repo-relative path).
    pub async fn read_file_preview(
        runner: &GitRunner,
        repo_path: &Path,
        relative: &str,
        commit_hash: Option<&str>,
    ) -> AppResult<FilePreview> {
        let relative = relative.trim().trim_start_matches("./");
        if relative.is_empty() || relative.contains('\0') || Path::new(relative).is_absolute() {
            return Err(AppError::Validation {
                details: "Path must be repository-relative.".into(),
            });
        }
        if Path::new(relative)
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
        {
            return Err(AppError::Validation {
                details: "Paths must not contain parent-directory segments.".into(),
            });
        }
        let bytes = if let Some(hash) = commit_hash.map(str::trim).filter(|v| !v.is_empty()) {
            let output = runner
                .run(GitCommandSpec {
                    args: vec![
                        "show".into(),
                        format!("{hash}:{relative}"),
                    ],
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel: None,
                    on_stderr_progress: None,
                })
                .await?;
            if output.exit_code != 0 {
                return Err(AppError::Validation {
                    details: format!(
                        "Could not read {} at {}.",
                        relative,
                        &hash[..hash.len().min(7)]
                    ),
                });
            }
            output.stdout.into_bytes()
        } else {
            let full = repo_path.join(relative);
            tokio::fs::read(&full).await.map_err(|err| AppError::Internal {
                details: format!("Could not read file: {err}"),
            })?
        };
        let size = bytes.len() as u64;
        let ext = Path::new(relative)
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        let is_image = matches!(
            ext.as_str(),
            "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "svg"
        );
        let mime = match ext.as_str() {
            "png" => "image/png",
            "jpg" | "jpeg" => "image/jpeg",
            "gif" => "image/gif",
            "webp" => "image/webp",
            "bmp" => "image/bmp",
            "svg" => "image/svg+xml",
            _ => "application/octet-stream",
        }
        .to_string();

        if is_image {
            if size > 8_000_000 {
                return Ok(FilePreview {
                    path: relative.to_string(),
                    mime,
                    is_image: true,
                    base64: None,
                    text: Some("Image is larger than 8MB — open in Finder/Editor instead.".into()),
                    size,
                });
            }
            use base64::Engine;
            let encoded = base64::engine::general_purpose::STANDARD.encode(&bytes);
            return Ok(FilePreview {
                path: relative.to_string(),
                mime,
                is_image: true,
                base64: Some(encoded),
                text: None,
                size,
            });
        }

        let text = String::from_utf8_lossy(&bytes).into_owned();
        Ok(FilePreview {
            path: relative.to_string(),
            mime: "text/plain".into(),
            is_image: false,
            base64: None,
            text: Some(if text.len() > 200_000 {
                format!("{}…\n[truncated]", &text[..200_000])
            } else {
                text
            }),
            size,
        })
    }

    pub async fn list_submodules(
        runner: &GitRunner,
        repo_path: &Path,
    ) -> AppResult<Vec<SubmoduleInfo>> {
        let output = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "submodule".into(),
                    "status".into(),
                    "--recursive".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if output.exit_code != 0 && output.stdout.trim().is_empty() {
            return Ok(Vec::new());
        }
        let mut items = Vec::new();
        for line in output.stdout.lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            // status lines: optional marker + sha + path + optional (describe)
            let rest = line
                .trim_start_matches(['+', '-', ' ', 'U'])
                .trim_start();
            let mut parts = rest.split_whitespace();
            let head = parts.next().map(str::to_string);
            let path = parts.next().unwrap_or("").to_string();
            if path.is_empty() {
                continue;
            }
            let name = path.rsplit('/').next().unwrap_or(path.as_str()).to_string();
            items.push(SubmoduleInfo {
                name,
                path,
                url: None,
                head,
            });
        }
        Ok(items)
    }

    pub async fn lfs_status(runner: &GitRunner, repo_path: &Path) -> AppResult<LfsStatus> {
        let tracked = runner
            .run(GitCommandSpec::with_default_timeout(
                vec!["lfs".into(), "env".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if tracked.exit_code != 0 {
            return Ok(LfsStatus {
                tracked: false,
                filter_count: 0,
            });
        }
        let filters = runner
            .run(GitCommandSpec::with_default_timeout(
                vec!["lfs".into(), "track".into()],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        let filter_count = filters
            .stdout
            .lines()
            .filter(|line| line.contains("filter=lfs"))
            .count() as u32;
        Ok(LfsStatus {
            tracked: true,
            filter_count,
        })
    }

    /// List open PRs via GitHub CLI (`gh`) when available.
    pub async fn list_github_pull_requests(repo_path: &Path) -> AppResult<Vec<GithubPullRequest>> {
        let output = tokio::process::Command::new("gh")
            .args([
                "pr",
                "list",
                "--limit",
                "30",
                "--json",
                "number,title,url,author,headRefName,baseRefName,isDraft",
            ])
            .current_dir(repo_path)
            .output()
            .await
            .map_err(|err| AppError::Validation {
                details: format!(
                    "GitHub CLI (`gh`) is required for pull requests. Install it or sign in with `gh auth login`. ({err})"
                ),
            })?;
        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(AppError::Validation {
                details: if stderr.is_empty() {
                    "Could not list pull requests. Run `gh auth login` for this repo.".into()
                } else {
                    stderr
                },
            });
        }
        let raw = String::from_utf8_lossy(&output.stdout);
        #[derive(serde::Deserialize)]
        struct GhAuthor {
            login: Option<String>,
        }
        #[derive(serde::Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct GhPr {
            number: u32,
            title: String,
            url: String,
            author: Option<GhAuthor>,
            head_ref_name: Option<String>,
            base_ref_name: Option<String>,
            is_draft: Option<bool>,
        }
        let rows: Vec<GhPr> = serde_json::from_str(&raw).map_err(|err| AppError::Internal {
            details: format!("Could not parse gh pr list: {err}"),
        })?;
        Ok(rows
            .into_iter()
            .map(|row| GithubPullRequest {
                number: row.number,
                title: row.title,
                url: row.url,
                author: row.author.and_then(|a| a.login),
                head_ref: row.head_ref_name,
                base_ref: row.base_ref_name,
                is_draft: row.is_draft.unwrap_or(false),
            })
            .collect())
    }

    pub async fn github_auth_status() -> AppResult<GithubAuthStatus> {
        let Some(gh) = resolve_gh_cli() else {
            return Ok(GithubAuthStatus {
                logged_in: false,
                account: None,
                protocol: None,
                detail: Some(
                    "GitHub CLI (`gh`) is not installed. Install it from https://cli.github.com"
                        .into(),
                ),
                cli_installed: false,
            });
        };

        let output = tokio::process::Command::new(&gh)
            .args(["auth", "status"])
            .output()
            .await
            .map_err(|err| AppError::Validation {
                details: format!("Could not run `gh auth status`: {err}"),
            })?;
        Ok(parse_github_auth_status(&output.stdout, &output.stderr, output.status.success()))
    }

    /// Real signed-in GitHub account, read from `gh api user`.
    /// Returns `None` when the CLI is missing or no account is signed in.
    pub async fn github_account() -> AppResult<Option<GithubAccount>> {
        let Some(gh) = resolve_gh_cli() else {
            return Ok(None);
        };
        // The first call can fail on a cold or flaky connection; retry once.
        let mut output = None;
        for attempt in 0..2 {
            match tokio::process::Command::new(&gh)
                .args(["api", "user"])
                .output()
                .await
            {
                Ok(result) if result.status.success() => {
                    output = Some(result);
                    break;
                }
                Ok(_) => {}
                Err(err) if attempt == 1 => {
                    return Err(AppError::Validation {
                        details: format!("Could not run `gh api user`: {err}"),
                    });
                }
                Err(_) => {}
            }
            tokio::time::sleep(std::time::Duration::from_millis(400)).await;
        }
        let Some(output) = output else {
            return Ok(None);
        };

        #[derive(Deserialize)]
        struct Raw {
            login: String,
            name: Option<String>,
            avatar_url: String,
            html_url: String,
            bio: Option<String>,
            company: Option<String>,
            location: Option<String>,
            blog: Option<String>,
            email: Option<String>,
            followers: Option<u32>,
            public_repos: Option<u32>,
            created_at: Option<String>,
        }

        let raw: Raw = match serde_json::from_slice(&output.stdout) {
            Ok(value) => value,
            Err(_) => return Ok(None),
        };
        let clean = |value: Option<String>| value.filter(|v| !v.trim().is_empty());

        Ok(Some(GithubAccount {
            login: raw.login,
            name: clean(raw.name),
            avatar_url: raw.avatar_url,
            html_url: raw.html_url,
            bio: clean(raw.bio),
            company: clean(raw.company),
            location: clean(raw.location),
            blog: clean(raw.blog),
            email: clean(raw.email),
            followers: raw.followers.unwrap_or(0),
            public_repos: raw.public_repos.unwrap_or(0),
            created_at: raw.created_at,
            host: "github.com".into(),
        }))
    }

    /// Update the signed-in GitHub profile through `gh api`.
    /// An empty string clears that field on GitHub.
    pub async fn update_github_profile(
        name: Option<String>,
        bio: Option<String>,
        company: Option<String>,
        location: Option<String>,
        blog: Option<String>,
    ) -> AppResult<Option<GithubAccount>> {
        let Some(gh) = resolve_gh_cli() else {
            return Err(AppError::Validation {
                details: "GitHub CLI (`gh`) is not installed. Install it from https://cli.github.com then try again.".into(),
            });
        };

        fn add_field(args: &mut Vec<String>, key: &str, value: Option<String>) {
            if let Some(value) = value {
                args.push("-f".into());
                args.push(format!("{key}={}", value.trim()));
            }
        }

        let mut args: Vec<String> = ["api", "-X", "PATCH", "user"]
            .iter()
            .map(|value| value.to_string())
            .collect();
        add_field(&mut args, "name", name);
        add_field(&mut args, "bio", bio);
        add_field(&mut args, "company", company);
        add_field(&mut args, "location", location);
        add_field(&mut args, "blog", blog);

        if args.len() == 4 {
            return Self::github_account().await;
        }

        let output = tokio::process::Command::new(&gh)
            .args(&args)
            .output()
            .await
            .map_err(|err| AppError::Validation {
                details: format!("Could not run `gh api user`: {err}"),
            })?;

        if !output.status.success() {
            let stderr = String::from_utf8_lossy(&output.stderr);
            let detail = stderr.trim();
            return Err(AppError::Validation {
                details: if detail.is_empty() {
                    "GitHub rejected the profile update.".into()
                } else {
                    detail.to_string()
                },
            });
        }

        Self::github_account().await
    }

    pub async fn start_github_web_login(
        app: &tauri::AppHandle,
    ) -> AppResult<GithubAuthStatus> {
        use std::sync::Mutex;
        use tauri::Emitter;
        use tokio::process::Command;

        let Some(gh) = resolve_gh_cli() else {
            return Err(AppError::Validation {
                details: "GitHub CLI (`gh`) is not installed. Install it from https://cli.github.com then try again.".into(),
            });
        };

        let _ = app.emit(
            "github-login-progress",
            GithubLoginProgressEvent {
                user_code: None,
                verification_uri: None,
                browser_opened: false,
                message: "Opening GitHub in your browser…".into(),
            },
        );

        let mut child = Command::new(&gh)
            .args([
                "auth",
                "login",
                "--hostname",
                "github.com",
                "--git-protocol",
                "https",
                "--web",
                "--skip-ssh-key",
            ])
            .stdin(std::process::Stdio::null())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .kill_on_drop(true)
            .spawn()
            .map_err(|err| AppError::Validation {
                details: format!("Could not start GitHub login: {err}"),
            })?;

        let stdout = child.stdout.take();
        let stderr = child.stderr.take();
        let state = Arc::new(Mutex::new(GithubLoginCapture::default()));

        let out_task = tokio::spawn(pump_github_login_stream(
            stdout,
            app.clone(),
            Arc::clone(&state),
        ));
        let err_task = tokio::spawn(pump_github_login_stream(
            stderr,
            app.clone(),
            Arc::clone(&state),
        ));

        let wait = tokio::time::timeout(std::time::Duration::from_secs(300), child.wait()).await;
        let _ = out_task.await;
        let _ = err_task.await;

        let status = wait
            .map_err(|_| AppError::Validation {
                details: "GitHub login timed out. Complete the browser flow, then try again."
                    .into(),
            })?
            .map_err(|err| AppError::Internal {
                details: format!("GitHub login process failed: {err}"),
            })?;

        let combined = state
            .lock()
            .map(|g| g.combined.clone())
            .unwrap_or_default();

        if !status.success() {
            let hint = if combined.trim().is_empty() {
                "GitHub login did not complete. Try again.".into()
            } else {
                combined.trim().chars().take(400).collect::<String>()
            };
            return Err(AppError::Validation { details: hint });
        }

        let progress = state
            .lock()
            .map(|g| g.progress_event())
            .unwrap_or_else(|_| GithubLoginProgressEvent {
                user_code: None,
                verification_uri: None,
                browser_opened: false,
                message: "Signed in — refreshing account…".into(),
            });
        let _ = app.emit(
            "github-login-progress",
            GithubLoginProgressEvent {
                message: "Signed in — refreshing account…".into(),
                ..progress
            },
        );

        Self::github_auth_status().await
    }

    pub async fn logout_github() -> AppResult<GithubAuthStatus> {
        let Some(gh) = resolve_gh_cli() else {
            return Err(AppError::Validation {
                details: "GitHub CLI (`gh`) is not installed.".into(),
            });
        };

        let output = tokio::process::Command::new(&gh)
            .args(["auth", "logout", "--hostname", "github.com", "--yes"])
            .output()
            .await
            .map_err(|err| AppError::Validation {
                details: format!("Could not sign out of GitHub: {err}"),
            })?;

        if !output.status.success() {
            let detail = String::from_utf8_lossy(&output.stderr);
            let fallback = String::from_utf8_lossy(&output.stdout);
            let msg = detail.trim();
            let msg = if msg.is_empty() { fallback.trim() } else { msg };
            if !msg.to_ascii_lowercase().contains("not logged") {
                return Err(AppError::Validation {
                    details: if msg.is_empty() {
                        "Could not sign out of GitHub.".into()
                    } else {
                        msg.chars().take(300).collect()
                    },
                });
            }
        }

        Self::github_auth_status().await
    }

    pub async fn create_pull_request(
        repo_path: &Path,
        title: &str,
        body: Option<&str>,
        base: Option<&str>,
        draft: bool,
    ) -> AppResult<CreatedPullRequest> {
        let title = title.trim();
        if title.is_empty() {
            return Err(AppError::Validation {
                details: "Pull request title is required.".into(),
            });
        }
        let mut args = vec![
            "pr".into(),
            "create".into(),
            "--title".into(),
            title.into(),
        ];
        if let Some(body) = body.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("--body".into());
            args.push(body.into());
        } else {
            args.push("--body".into());
            args.push("".into());
        }
        if let Some(base) = base.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("--base".into());
            args.push(base.into());
        }
        if draft {
            args.push("--draft".into());
        }
        let output = run_gh(repo_path, &args).await?;
        let url = output
            .lines()
            .rev()
            .find(|line| line.contains("github.com") && line.contains("/pull/"))
            .unwrap_or(output.trim())
            .trim()
            .to_string();
        let number = url
            .rsplit('/')
            .next()
            .and_then(|n| n.parse::<u32>().ok())
            .unwrap_or(0);
        Ok(CreatedPullRequest {
            number,
            url,
            title: title.to_string(),
        })
    }

    pub async fn checkout_pull_request(repo_path: &Path, number: u32) -> AppResult<()> {
        let _ = run_gh(
            repo_path,
            &["pr".into(), "checkout".into(), number.to_string()],
        )
        .await?;
        Ok(())
    }

    pub async fn list_ci_checks(
        repo_path: &Path,
        pr_number: Option<u32>,
    ) -> AppResult<Vec<CiCheck>> {
        let mut args = vec!["pr".into(), "checks".into()];
        if let Some(number) = pr_number {
            args.push(number.to_string());
        }
        // Prefer JSON when available (newer gh). Fallback to empty on parse failure.
        args.push("--json".into());
        args.push("name,state,bucket,link".into());
        let output = match run_gh(repo_path, &args).await {
            Ok(raw) => raw,
            Err(_) => {
                // Older gh may not support --json; try plain text parse.
                let mut plain = vec!["pr".into(), "checks".into()];
                if let Some(number) = pr_number {
                    plain.push(number.to_string());
                }
                let raw = run_gh(repo_path, &plain).await.unwrap_or_default();
                return Ok(raw
                    .lines()
                    .filter(|l| !l.trim().is_empty())
                    .take(40)
                    .map(|line| {
                        let mut parts = line.split_whitespace();
                        let name = parts.next().unwrap_or("check").to_string();
                        let state = parts.next().unwrap_or("unknown").to_string();
                        CiCheck {
                            name,
                            state,
                            bucket: None,
                            link: None,
                        }
                    })
                    .collect());
            }
        };
        #[derive(serde::Deserialize)]
        struct Row {
            name: Option<String>,
            state: Option<String>,
            bucket: Option<String>,
            link: Option<String>,
        }
        let rows: Vec<Row> = serde_json::from_str(&output).unwrap_or_default();
        Ok(rows
            .into_iter()
            .map(|row| CiCheck {
                name: row.name.unwrap_or_else(|| "check".into()),
                state: row.state.unwrap_or_else(|| "unknown".into()),
                bucket: row.bucket,
                link: row.link,
            })
            .collect())
    }

    pub async fn fork_repository(repo_path: &Path) -> AppResult<String> {
        // Creates a fork under the signed-in user without cloning again.
        let output = run_gh(
            repo_path,
            &[
                "repo".into(),
                "fork".into(),
                "--remote=false".into(),
                "--default-branch-only".into(),
            ],
        )
        .await?;
        Ok(output.trim().chars().take(300).collect())
    }

    pub async fn list_github_issues(
        repo_path: &Path,
        state: Option<&str>,
    ) -> AppResult<Vec<GithubIssue>> {
        let mut args = vec![
            "issue".into(),
            "list".into(),
            "--limit".into(),
            "50".into(),
            "--json".into(),
            "number,title,url,author,state".into(),
        ];
        if let Some(state) = state.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("--state".into());
            args.push(state.into());
        }
        let output = run_gh(repo_path, &args).await?;
        #[derive(serde::Deserialize)]
        struct Author {
            login: Option<String>,
        }
        #[derive(serde::Deserialize)]
        struct Row {
            number: u32,
            title: String,
            url: String,
            author: Option<Author>,
            state: Option<String>,
        }
        let rows: Vec<Row> = serde_json::from_str(&output).unwrap_or_default();
        Ok(rows
            .into_iter()
            .map(|row| GithubIssue {
                number: row.number,
                title: row.title,
                url: row.url,
                author: row.author.and_then(|a| a.login),
                state: row.state.unwrap_or_else(|| "OPEN".into()),
            })
            .collect())
    }

    pub async fn create_github_issue(
        repo_path: &Path,
        title: &str,
        body: Option<&str>,
    ) -> AppResult<GithubIssue> {
        let title = title.trim();
        if title.is_empty() {
            return Err(AppError::Validation {
                details: "Issue title is required.".into(),
            });
        }
        let mut args = vec!["issue".into(), "create".into(), "--title".into(), title.into()];
        if let Some(body) = body.map(str::trim).filter(|v| !v.is_empty()) {
            args.push("--body".into());
            args.push(body.into());
        }
        let output = run_gh(repo_path, &args).await?;
        let url = output
            .lines()
            .rev()
            .find(|line| line.contains("github.com") && line.contains("/issues/"))
            .unwrap_or(output.trim())
            .trim()
            .to_string();
        let number = url
            .rsplit('/')
            .next()
            .and_then(|n| n.parse::<u32>().ok())
            .unwrap_or(0);
        Ok(GithubIssue {
            number,
            title: title.to_string(),
            url,
            author: None,
            state: "OPEN".into(),
        })
    }

    pub async fn rerun_ci_checks(
        repo_path: &Path,
        pr_number: Option<u32>,
    ) -> AppResult<()> {
        let mut args = vec!["pr".into(), "checks".into()];
        if let Some(number) = pr_number {
            args.push(number.to_string());
        }
        args.push("--rerun".into());
        match run_gh(repo_path, &args).await {
            Ok(_) => Ok(()),
            Err(first) => {
                // Fallback for older gh: rerun failed workflow runs on the PR branch.
                let mut fallback = vec!["pr".into(), "checks".into()];
                if let Some(number) = pr_number {
                    fallback.push(number.to_string());
                }
                fallback.push("--watch=false".into());
                let _ = run_gh(repo_path, &fallback).await;
                Err(first)
            }
        }
    }

    pub async fn list_hooks(repo_path: &Path) -> AppResult<Vec<GitHook>> {
        let hooks_dir = repo_path.join(".git").join("hooks");
        let mut hooks = Vec::new();
        let mut entries = match tokio::fs::read_dir(&hooks_dir).await {
            Ok(entries) => entries,
            Err(_) => return Ok(hooks),
        };
        while let Some(entry) = entries.next_entry().await.map_err(|err| AppError::Internal {
            details: format!("Could not read hooks: {err}"),
        })? {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.ends_with(".sample") || name.starts_with('.') {
                continue;
            }
            let meta = entry.metadata().await.map_err(|err| AppError::Internal {
                details: format!("Could not stat hook: {err}"),
            })?;
            if !meta.is_file() {
                continue;
            }
            #[cfg(unix)]
            let executable = {
                use std::os::unix::fs::PermissionsExt;
                meta.permissions().mode() & 0o111 != 0
            };
            #[cfg(not(unix))]
            let executable = true;
            hooks.push(GitHook {
                name: name.clone(),
                path: entry.path().to_string_lossy().to_string(),
                executable,
            });
        }
        hooks.sort_by(|a, b| a.name.cmp(&b.name));
        Ok(hooks)
    }

    pub async fn lfs_pull(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        runner
            .run_checked(GitCommandSpec {
                args: vec!["lfs".into(), "pull".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    pub async fn lfs_fetch(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<()> {
        runner
            .run_checked(GitCommandSpec {
                args: vec!["lfs".into(), "fetch".into(), "--all".into()],
                cwd: Some(repo_path.to_path_buf()),
                timeout: long_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;
        Ok(())
    }

    /// Reveal repo/file, open Terminal, or open in configured/default editor.
    pub fn open_in_system(
        repo_path: &Path,
        action: &str,
        editor: Option<&str>,
        relative_path: Option<&str>,
    ) -> AppResult<()> {
        if !repo_path.exists() {
            return Err(AppError::Validation {
                details: "Repository path does not exist.".into(),
            });
        }
        let target = resolve_optional_relative(repo_path, relative_path)?;
        match action {
            "reveal" => {
                tauri_plugin_opener::reveal_item_in_dir(&target).map_err(|err| {
                    AppError::Internal {
                        details: format!("Could not reveal path: {err}"),
                    }
                })?;
            }
            "terminal" => open_terminal(if target.is_dir() { &target } else { repo_path })?,
            "editor" => open_editor(&target, editor)?,
            _ => {
                return Err(AppError::Validation {
                    details: "Open action must be reveal, terminal, or editor.".into(),
                });
            }
        }
        Ok(())
    }

    /// Resolve a GitHub profile by login and/or commit email (noreply or search).
    pub async fn lookup_github_profile(
        login: Option<&str>,
        email: Option<&str>,
    ) -> AppResult<Option<GithubProfile>> {
        let login = login.map(str::trim).filter(|v| !v.is_empty());
        let email = email.map(str::trim).filter(|v| !v.is_empty());

        if let Some(login) = login {
            if let Some(profile) = fetch_github_user(login).await? {
                return Ok(Some(profile));
            }
        }

        if let Some(email) = email {
            if let Some(parsed) = login_from_noreply_email(email) {
                if let Some(profile) = fetch_github_user(&parsed).await? {
                    return Ok(Some(profile));
                }
            }
            if let Some(profile) = search_github_user_by_email(email).await? {
                return Ok(Some(profile));
            }
        }

        Ok(None)
    }
}

async fn fetch_github_user(login: &str) -> AppResult<Option<GithubProfile>> {
    let Some(gh) = resolve_gh_cli() else {
        return Ok(None);
    };
    let output = tokio::process::Command::new(&gh)
        .args(["api", &format!("users/{login}")])
        .output()
        .await
        .map_err(|err| AppError::Validation {
            details: format!("Could not query GitHub user: {err}"),
        })?;
    if !output.status.success() {
        return Ok(None);
    }
    #[derive(Deserialize)]
    struct Raw {
        login: String,
        name: Option<String>,
        bio: Option<String>,
        avatar_url: String,
        html_url: String,
        email: Option<String>,
    }
    let raw: Raw = match serde_json::from_slice(&output.stdout) {
        Ok(value) => value,
        Err(_) => return Ok(None),
    };
    Ok(Some(GithubProfile {
        login: raw.login,
        name: raw.name.filter(|v| !v.trim().is_empty()),
        bio: raw.bio.filter(|v| !v.trim().is_empty()),
        avatar_url: raw.avatar_url,
        html_url: raw.html_url,
        email: raw.email.filter(|v| !v.trim().is_empty()),
    }))
}

async fn search_github_user_by_email(email: &str) -> AppResult<Option<GithubProfile>> {
    let Some(gh) = resolve_gh_cli() else {
        return Ok(None);
    };
    let query = format!("{email} in:email");
    let output = tokio::process::Command::new(&gh)
        .args([
            "api",
            "-X",
            "GET",
            "search/users",
            "-f",
            &format!("q={query}"),
            "-q",
            ".items[0].login",
        ])
        .output()
        .await
        .map_err(|err| AppError::Validation {
            details: format!("Could not search GitHub users: {err}"),
        })?;
    if !output.status.success() {
        return Ok(None);
    }
    let login = String::from_utf8_lossy(&output.stdout).trim().trim_matches('"').to_string();
    if login.is_empty() || login == "null" {
        return Ok(None);
    }
    fetch_github_user(&login).await
}

fn login_from_noreply_email(email: &str) -> Option<String> {
    let email = email.trim().to_lowercase();
    let Some((local, host)) = email.split_once('@') else {
        return None;
    };
    if host != "users.noreply.github.com" {
        return None;
    }
    let login = local
        .split_once('+')
        .map(|(_, rest)| rest)
        .unwrap_or(local)
        .trim();
    if login.is_empty()
        || !login
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return None;
    }
    Some(login.to_string())
}

async fn run_gh(repo_path: &Path, args: &[String]) -> AppResult<String> {
    let output = tokio::process::Command::new("gh")
        .args(args)
        .current_dir(repo_path)
        .output()
        .await
        .map_err(|err| AppError::Validation {
            details: format!(
                "GitHub CLI (`gh`) is required. Install it and run `gh auth login`. ({err})"
            ),
        })?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        return Err(AppError::Validation {
            details: if !stderr.is_empty() {
                stderr
            } else if !stdout.is_empty() {
                stdout
            } else {
                "GitHub CLI command failed.".into()
            },
        });
    }
    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

fn resolve_optional_relative(
    repo_path: &Path,
    relative_path: Option<&str>,
) -> AppResult<std::path::PathBuf> {
    let Some(relative) = relative_path.map(str::trim).filter(|v| !v.is_empty()) else {
        return Ok(repo_path.to_path_buf());
    };
    let relative = relative.trim_start_matches("./");
    let candidate = Path::new(relative);
    if candidate.is_absolute()
        || candidate
            .components()
            .any(|c| matches!(c, std::path::Component::ParentDir))
    {
        return Err(AppError::Validation {
            details: "Path must be repository-relative.".into(),
        });
    }
    let joined = repo_path.join(candidate);
    if !joined.exists() {
        // Fall back to parent folder for deleted/missing paths.
        if let Some(parent) = joined.parent() {
            if parent.starts_with(repo_path) && parent.exists() {
                return Ok(parent.to_path_buf());
            }
        }
        return Ok(repo_path.to_path_buf());
    }
    Ok(joined)
}

fn open_terminal(repo_path: &Path) -> AppResult<()> {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg("-a")
            .arg("Terminal")
            .arg(repo_path)
            .spawn()
            .map_err(|err| AppError::Internal {
                details: format!("Could not open Terminal: {err}"),
            })?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "cmd", "/K", "cd", "/D"])
            .arg(repo_path)
            .spawn()
            .map_err(|err| AppError::Internal {
                details: format!("Could not open Command Prompt: {err}"),
            })?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        for candidate in ["x-terminal-emulator", "gnome-terminal", "konsole", "xfce4-terminal", "xterm"] {
            if Command::new(candidate)
                .arg("--working-directory")
                .arg(repo_path)
                .spawn()
                .is_ok()
            {
                return Ok(());
            }
        }
        return Err(AppError::Internal {
            details: "No terminal emulator found.".into(),
        });
    }
    #[allow(unreachable_code)]
    Err(AppError::Internal {
        details: "Open in terminal is not supported on this platform.".into(),
    })
}

fn open_editor(repo_path: &Path, editor: Option<&str>) -> AppResult<()> {
    if let Some(editor) = editor.map(str::trim).filter(|v| !v.is_empty()) {
        Command::new(editor)
            .arg(repo_path)
            .spawn()
            .map_err(|err| AppError::Internal {
                details: format!("Could not open editor `{editor}`: {err}"),
            })?;
        return Ok(());
    }
    #[cfg(target_os = "macos")]
    {
        // Prefer common editors if installed; fall back to TextEdit via `open`.
        for app in ["Visual Studio Code", "Cursor", "Sublime Text", "TextEdit"] {
            if Command::new("open")
                .args(["-a", app])
                .arg(repo_path)
                .spawn()
                .is_ok()
            {
                return Ok(());
            }
        }
        Command::new("open")
            .arg(repo_path)
            .spawn()
            .map_err(|err| AppError::Internal {
                details: format!("Could not open folder: {err}"),
            })?;
        return Ok(());
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", "code"])
            .arg(repo_path)
            .spawn()
            .or_else(|_| {
                Command::new("explorer").arg(repo_path).spawn()
            })
            .map_err(|err| AppError::Internal {
                details: format!("Could not open editor: {err}"),
            })?;
        return Ok(());
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        for candidate in ["code", "cursor", "xdg-open"] {
            if Command::new(candidate).arg(repo_path).spawn().is_ok() {
                return Ok(());
            }
        }
        return Err(AppError::Internal {
            details: "No editor found. Set an external editor in Settings.".into(),
        });
    }
    #[allow(unreachable_code)]
    Err(AppError::Internal {
        details: "Open in editor is not supported on this platform.".into(),
    })
}

fn resolve_gh_cli() -> Option<std::path::PathBuf> {
    which::which("gh").ok()
}

async fn pump_github_login_stream<R>(
    stream: Option<R>,
    app: tauri::AppHandle,
    state: Arc<std::sync::Mutex<GithubLoginCapture>>,
) where
    R: tokio::io::AsyncRead + Unpin,
{
    use tauri::Emitter;
    use tokio::io::{AsyncBufReadExt, BufReader};

    let Some(stream) = stream else {
        return;
    };
    let mut lines = BufReader::new(stream).lines();
    while let Ok(Some(line)) = lines.next_line().await {
        let event = {
            let Ok(mut guard) = state.lock() else {
                continue;
            };
            guard.push_line(&line);
            guard.maybe_open_browser();
            guard.progress_event()
        };
        let _ = app.emit("github-login-progress", event);
    }
}

fn parse_github_auth_status(stdout: &[u8], stderr: &[u8], success: bool) -> GithubAuthStatus {
    let stdout = String::from_utf8_lossy(stdout);
    let stderr = String::from_utf8_lossy(stderr);
    let combined = format!("{stdout}\n{stderr}");
    let logged_in = success && combined.to_ascii_lowercase().contains("logged in");
    let account = combined
        .lines()
        .find_map(|line| {
            let lower = line.to_ascii_lowercase();
            if lower.contains("account ") {
                line.split_whitespace()
                    .skip_while(|w| w.to_ascii_lowercase() != "account")
                    .nth(1)
                    .map(|s| s.trim_matches(['(', ')']).to_string())
            } else if lower.contains("logged in to github.com as") {
                line.split(" as ").nth(1).map(|s| {
                    s.split_whitespace()
                        .next()
                        .unwrap_or("")
                        .trim()
                        .to_string()
                })
            } else {
                None
            }
        })
        .filter(|s| !s.is_empty());
    GithubAuthStatus {
        logged_in,
        account,
        protocol: if combined.to_ascii_lowercase().contains("https") {
            Some("https".into())
        } else if combined.to_ascii_lowercase().contains("ssh") {
            Some("ssh".into())
        } else {
            None
        },
        detail: Some(combined.trim().chars().take(500).collect()),
        cli_installed: true,
    }
}

#[derive(Default)]
struct GithubLoginCapture {
    user_code: Option<String>,
    verification_uri: Option<String>,
    browser_opened: bool,
    combined: String,
}

impl GithubLoginCapture {
    fn push_line(&mut self, line: &str) {
        if !self.combined.is_empty() {
            self.combined.push('\n');
        }
        self.combined.push_str(line);
        if self.user_code.is_none() {
            self.user_code = extract_github_user_code(line);
        }
        if self.verification_uri.is_none() {
            self.verification_uri = extract_github_verification_uri(line);
        }
    }

    fn maybe_open_browser(&mut self) {
        if self.browser_opened {
            return;
        }
        let Some(uri) = self.verification_uri.clone() else {
            return;
        };
        match tauri_plugin_opener::open_url(&uri, None::<&str>) {
            Ok(()) => self.browser_opened = true,
            Err(err) => tracing::warn!("Could not open GitHub login URL: {err}"),
        }
    }

    fn progress_event(&self) -> GithubLoginProgressEvent {
        GithubLoginProgressEvent {
            user_code: self.user_code.clone(),
            verification_uri: self.verification_uri.clone(),
            browser_opened: self.browser_opened,
            message: if self.browser_opened {
                "Finish signing in in your browser…".into()
            } else if self.user_code.is_some() {
                "Enter this one-time code on GitHub…".into()
            } else {
                "Starting browser login…".into()
            },
        }
    }
}

fn extract_github_user_code(line: &str) -> Option<String> {
    let lower = line.to_ascii_lowercase();
    let marker = if lower.contains("one-time code") {
        "one-time code"
    } else if lower.contains("one time code") {
        "one time code"
    } else {
        return None;
    };
    let idx = lower.find(marker)?;
    let after = line[idx + marker.len()..].trim_start_matches([':', ' ', '\t']);
    let code = after
        .split_whitespace()
        .next()?
        .trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '-')
        .to_string();
    if code.len() >= 6 {
        Some(code)
    } else {
        None
    }
}

fn extract_github_verification_uri(line: &str) -> Option<String> {
    for token in line.split_whitespace() {
        let cleaned = token.trim_matches(|c: char| matches!(c, ')' | '(' | '"' | '\'' | ',' | '.'));
        if cleaned.starts_with("https://github.com/login/device")
            || cleaned.starts_with("https://github.com/login/oauth")
        {
            return Some(cleaned.to_string());
        }
    }
    None
}
