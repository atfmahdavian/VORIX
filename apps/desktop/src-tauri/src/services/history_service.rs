use std::path::Path;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitSummary {
    pub hash: String,
    pub short_hash: String,
    pub subject: String,
    pub body: Option<String>,
    pub author_name: String,
    pub author_email: String,
    pub authored_at: String,
    pub parents: Vec<String>,
    pub refs: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitHistoryPage {
    pub commits: Vec<CommitSummary>,
    pub next_cursor: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitFileChange {
    pub path: String,
    pub status: String,
}

pub struct HistoryService;

impl HistoryService {
    pub async fn list_commits(
        runner: &GitRunner,
        repo_path: &Path,
        limit: u32,
        cursor: Option<&str>,
        search: Option<&str>,
    ) -> AppResult<CommitHistoryPage> {
        let limit = limit.clamp(1, 200);
        let search = search.map(str::trim).filter(|v| !v.is_empty());

        // Git ANDs `--grep` with `--author`. For "message OR author" search we query
        // both filters separately and merge unique commits by hash.
        let page = if let Some(query) = search {
            let by_message =
                fetch_commit_page(runner, repo_path, limit, cursor, Some(("grep", query))).await?;
            let by_author =
                fetch_commit_page(runner, repo_path, limit, cursor, Some(("author", query)))
                    .await?;
            merge_commit_pages(by_message, by_author, limit)
        } else {
            fetch_commit_page(runner, repo_path, limit, cursor, None).await?
        };

        Ok(page)
    }

    pub async fn commit_files(
        runner: &GitRunner,
        repo_path: &Path,
        commit_hash: &str,
    ) -> AppResult<Vec<CommitFileChange>> {
        let hash = commit_hash.trim();
        if hash.is_empty() {
            return Err(AppError::Validation {
                details: "Commit hash is required.".into(),
            });
        }
        let output = runner
            .run_checked(GitCommandSpec {
                args: vec![
                    "diff-tree".into(),
                    "--no-commit-id".into(),
                    "--name-status".into(),
                    "-r".into(),
                    "-z".into(),
                    hash.into(),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel: None,
                on_stderr_progress: None,
            })
            .await?;

        let mut files = Vec::new();
        let parts: Vec<&str> = output
            .stdout
            .split('\0')
            .filter(|p| !p.is_empty())
            .collect();
        let mut i = 0;
        while i < parts.len() {
            let status = parts[i];
            i += 1;
            if i >= parts.len() {
                break;
            }
            let path = if status.starts_with('R') || status.starts_with('C') {
                // rename/copy: status, old, new
                let _old = parts[i];
                i += 1;
                if i >= parts.len() {
                    break;
                }
                let new_path = parts[i];
                i += 1;
                new_path
            } else {
                let path = parts[i];
                i += 1;
                path
            };
            files.push(CommitFileChange {
                path: path.to_string(),
                status: status.chars().next().unwrap_or('M').to_string(),
            });
        }
        Ok(files)
    }
}

async fn fetch_commit_page(
    runner: &GitRunner,
    repo_path: &Path,
    limit: u32,
    cursor: Option<&str>,
    filter: Option<(&str, &str)>,
) -> AppResult<CommitHistoryPage> {
    let mut args = vec![
        "log".into(),
        format!("-{}", limit + 1),
        "--decorate=short".into(),
        "--pretty=format:%H%x1f%h%x1f%s%x1f%b%x1f%an%x1f%ae%x1f%aI%x1f%P%x1f%D".into(),
    ];
    if let Some(cursor) = cursor.map(str::trim).filter(|v| !v.is_empty()) {
        args.push(format!("{cursor}^"));
    }
    if let Some((kind, query)) = filter {
        match kind {
            "grep" => {
                args.push(format!("--grep={query}"));
                args.push("--regexp-ignore-case".into());
            }
            "author" => {
                args.push(format!("--author={query}"));
                args.push("--regexp-ignore-case".into());
            }
            _ => {}
        }
    }

    let output = runner
        .run_checked(GitCommandSpec {
            args,
            cwd: Some(repo_path.to_path_buf()),
            timeout: default_timeout(),
            cancel: None,
            on_stderr_progress: None,
        })
        .await?;

    let mut commits = Vec::new();
    for record in output.stdout.split('\n') {
        if record.trim().is_empty() {
            continue;
        }
        let mut parts = record.split('\u{1f}');
        let Some(hash) = parts.next() else { continue };
        let short_hash = parts.next().unwrap_or("").to_string();
        let subject = parts.next().unwrap_or("").to_string();
        let body = parts
            .next()
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(str::to_string);
        let author_name = parts.next().unwrap_or("").to_string();
        let author_email = parts.next().unwrap_or("").to_string();
        let authored_at = parts.next().unwrap_or("").to_string();
        let parents = parts
            .next()
            .unwrap_or("")
            .split_whitespace()
            .map(str::to_string)
            .collect();
        let refs = parts
            .next()
            .unwrap_or("")
            .split(',')
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(str::to_string)
            .collect();
        commits.push(CommitSummary {
            hash: hash.to_string(),
            short_hash,
            subject,
            body,
            author_name,
            author_email,
            authored_at,
            parents,
            refs,
        });
    }

    let overflow = commits.len() as u32 > limit;
    if overflow {
        commits.truncate(limit as usize);
    }
    let next_cursor = if overflow {
        commits.last().map(|c| c.hash.clone())
    } else {
        None
    };

    Ok(CommitHistoryPage {
        commits,
        next_cursor,
    })
}

fn merge_commit_pages(
    primary: CommitHistoryPage,
    secondary: CommitHistoryPage,
    limit: u32,
) -> CommitHistoryPage {
    let mut seen = std::collections::HashSet::new();
    let mut commits = Vec::new();
    for commit in primary.commits.into_iter().chain(secondary.commits) {
        if seen.insert(commit.hash.clone()) {
            commits.push(commit);
        }
        if commits.len() as u32 >= limit {
            break;
        }
    }
    let next_cursor = if primary.next_cursor.is_some() || secondary.next_cursor.is_some() {
        commits.last().map(|c| c.hash.clone())
    } else {
        None
    };
    CommitHistoryPage {
        commits,
        next_cursor,
    }
}
