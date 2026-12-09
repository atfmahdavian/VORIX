use std::collections::HashMap;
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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContributorActivity {
    pub name: String,
    pub email: String,
    pub commits: u32,
    pub additions: u64,
    pub deletions: u64,
    /// additions + deletions (line churn)
    pub changes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceContributorActivity {
    pub contributors: Vec<ContributorActivity>,
    pub repository_count: u32,
    pub scanned_repository_count: u32,
    pub max_commits_per_repo: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BlameAuthor {
    pub name: String,
    pub email: String,
    pub lines: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BlameSummary {
    pub path: String,
    pub total_lines: u32,
    pub authors: Vec<BlameAuthor>,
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
                fetch_commit_page(runner, repo_path, limit, cursor, Some(("grep", query)), None)
                    .await?;
            let by_author = fetch_commit_page(
                runner,
                repo_path,
                limit,
                cursor,
                Some(("author", query)),
                None,
            )
            .await?;
            merge_commit_pages(by_message, by_author, limit)
        } else {
            fetch_commit_page(runner, repo_path, limit, cursor, None, None).await?
        };

        Ok(page)
    }

    /// Commits on HEAD that are not on the upstream (`@{upstream}..HEAD`).
    /// Empty when there is no upstream or nothing is ahead.
    pub async fn list_unpushed_commits(
        runner: &GitRunner,
        repo_path: &Path,
        limit: u32,
    ) -> AppResult<Vec<CommitSummary>> {
        let limit = limit.clamp(1, 200);
        let upstream = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "rev-parse".into(),
                    "--verify".into(),
                    "--quiet".into(),
                    "@{upstream}".into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if upstream.exit_code != 0 {
            return Ok(Vec::new());
        }

        let page = fetch_commit_page(
            runner,
            repo_path,
            limit,
            None,
            None,
            Some("@{upstream}..HEAD"),
        )
        .await?;
        Ok(page.commits)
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
                    "--root".into(),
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

    /// Aggregate commits and line churn per author (email key).
    pub async fn contributor_stats(
        runner: &GitRunner,
        repo_path: &Path,
        max_commits: u32,
    ) -> AppResult<Vec<ContributorActivity>> {
        let max_commits = max_commits.clamp(50, 8_000);
        let output = runner
            .run_checked(GitCommandSpec {
                args: vec![
                    "log".into(),
                    "--all".into(),
                    format!("--max-count={max_commits}"),
                    "--no-merges".into(),
                    // Record separator + author name/email, then numstat lines.
                    "--pretty=format:%x1e%aN%x1f%aE".into(),
                    "--numstat".into(),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel: None,
                on_stderr_progress: None,
            })
            .await?;

        Ok(parse_contributor_numstat(&output.stdout))
    }

    /// Commits on HEAD since an ISO datetime or relative date (`2 days ago`).
    pub async fn list_commits_since(
        runner: &GitRunner,
        repo_path: &Path,
        since: &str,
        limit: u32,
    ) -> AppResult<Vec<CommitSummary>> {
        let since = since.trim();
        if since.is_empty() {
            return Err(AppError::Validation {
                details: "Since timestamp is required.".into(),
            });
        }
        let limit = limit.clamp(1, 100);
        let output = runner
            .run_checked(GitCommandSpec::with_default_timeout(
                vec![
                    "log".into(),
                    format!("--since={since}"),
                    format!("-{limit}"),
                    "--decorate=short".into(),
                    "--pretty=format:%x1e%H%x1f%h%x1f%s%x1f%b%x1f%an%x1f%ae%x1f%aI%x1f%P%x1f%D"
                        .into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        Ok(parse_commit_log(&output.stdout))
    }

    /// Line ownership summary via `git blame --line-porcelain`.
    pub async fn blame_summary(
        runner: &GitRunner,
        repo_path: &Path,
        path: &str,
    ) -> AppResult<BlameSummary> {
        let path = path.trim();
        if path.is_empty() {
            return Err(AppError::Validation {
                details: "Path is required.".into(),
            });
        }
        let output = runner
            .run(GitCommandSpec::with_default_timeout(
                vec![
                    "blame".into(),
                    "--line-porcelain".into(),
                    "--".into(),
                    path.into(),
                ],
                Some(repo_path.to_path_buf()),
            ))
            .await?;
        if output.exit_code != 0 {
            return Err(AppError::GitExecutionFailed {
                details: output.stderr.trim().to_string(),
            });
        }
        Ok(parse_blame_summary(path, &output.stdout))
    }
}

fn parse_blame_summary(path: &str, stdout: &str) -> BlameSummary {
    let mut authors: HashMap<String, BlameAuthor> = HashMap::new();
    let mut current_name = String::new();
    let mut current_email = String::new();
    let mut total = 0u32;

    for line in stdout.lines() {
        if let Some(name) = line.strip_prefix("author ") {
            current_name = name.to_string();
        } else if let Some(email) = line.strip_prefix("author-mail ") {
            current_email = email
                .trim()
                .trim_start_matches('<')
                .trim_end_matches('>')
                .to_string();
        } else if line.starts_with('\t') {
            total = total.saturating_add(1);
            let key = if current_email.is_empty() {
                current_name.to_ascii_lowercase()
            } else {
                current_email.to_ascii_lowercase()
            };
            let entry = authors.entry(key).or_insert_with(|| BlameAuthor {
                name: current_name.clone(),
                email: current_email.clone(),
                lines: 0,
            });
            entry.lines = entry.lines.saturating_add(1);
        }
    }

    let mut list: Vec<_> = authors.into_values().collect();
    list.sort_by(|a, b| b.lines.cmp(&a.lines).then(a.name.cmp(&b.name)));
    list.truncate(8);
    BlameSummary {
        path: path.to_string(),
        total_lines: total,
        authors: list,
    }
}

fn parse_contributor_numstat(stdout: &str) -> Vec<ContributorActivity> {
    #[derive(Default)]
    struct Acc {
        name: String,
        email: String,
        commits: u32,
        additions: u64,
        deletions: u64,
    }

    let mut by_email: HashMap<String, Acc> = HashMap::new();
    let mut current: Option<String> = None;

    for raw in stdout.split('\n') {
        let line = raw.trim_end_matches('\r');
        if line.is_empty() {
            continue;
        }
        if let Some(rest) = line.strip_prefix('\u{1e}') {
            let mut parts = rest.split('\u{1f}');
            let name = parts.next().unwrap_or("Unknown").trim();
            let email = parts.next().unwrap_or("").trim();
            let key = if email.is_empty() {
                name.to_ascii_lowercase()
            } else {
                email.to_ascii_lowercase()
            };
            let entry = by_email.entry(key.clone()).or_insert_with(|| Acc {
                name: name.to_string(),
                email: email.to_string(),
                ..Acc::default()
            });
            if entry.name.is_empty() {
                entry.name = name.to_string();
            }
            if entry.email.is_empty() && !email.is_empty() {
                entry.email = email.to_string();
            }
            entry.commits = entry.commits.saturating_add(1);
            current = Some(key);
            continue;
        }

        let Some(key) = current.as_ref() else {
            continue;
        };
        let Some(entry) = by_email.get_mut(key) else {
            continue;
        };
        // numstat: additions \t deletions \t path  (or - for binary)
        let mut cols = line.split('\t');
        let add_s = cols.next().unwrap_or("0");
        let del_s = cols.next().unwrap_or("0");
        if add_s == "-" || del_s == "-" {
            continue;
        }
        let add: u64 = add_s.parse().unwrap_or(0);
        let del: u64 = del_s.parse().unwrap_or(0);
        entry.additions = entry.additions.saturating_add(add);
        entry.deletions = entry.deletions.saturating_add(del);
    }

    let mut out: Vec<ContributorActivity> = by_email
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
    out.sort_by(|a, b| {
        b.commits
            .cmp(&a.commits)
            .then(b.changes.cmp(&a.changes))
            .then(a.name.to_ascii_lowercase().cmp(&b.name.to_ascii_lowercase()))
    });
    out
}

async fn fetch_commit_page(
    runner: &GitRunner,
    repo_path: &Path,
    limit: u32,
    cursor: Option<&str>,
    filter: Option<(&str, &str)>,
    range: Option<&str>,
) -> AppResult<CommitHistoryPage> {
    let mut args = vec![
        "log".into(),
        format!("-{}", limit + 1),
        "--decorate=short".into(),
        // Leading RS (\x1e) so multiline %b bodies do not break record splitting.
        "--pretty=format:%x1e%H%x1f%h%x1f%s%x1f%b%x1f%an%x1f%ae%x1f%aI%x1f%P%x1f%D".into(),
    ];
    if let Some(range) = range.map(str::trim).filter(|v| !v.is_empty()) {
        args.push(range.to_string());
    }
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
        .run(GitCommandSpec {
            args,
            cwd: Some(repo_path.to_path_buf()),
            timeout: default_timeout(),
            cancel: None,
            on_stderr_progress: None,
        })
        .await?;

    if output.exit_code != 0 {
        let details = output.stderr.to_ascii_lowercase();
        // Unborn HEAD / empty repository — show an empty list instead of failing the panel.
        if details.contains("does not have any commits")
            || details.contains("bad default revision")
            || details.contains("unknown revision")
            || details.contains("ambiguous argument 'head'")
        {
            return Ok(CommitHistoryPage {
                commits: Vec::new(),
                next_cursor: None,
            });
        }
        return Err(AppError::GitExecutionFailed {
            details: {
                let trimmed = output.stderr.trim();
                if trimmed.len() <= 500 {
                    trimmed.to_string()
                } else {
                    format!("{}…", &trimmed[..500])
                }
            },
        });
    }

    let commits = parse_commit_log(&output.stdout);

    let overflow = commits.len() as u32 > limit;
    let mut commits = commits;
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

fn parse_commit_log(stdout: &str) -> Vec<CommitSummary> {
    let mut commits = Vec::new();
    for record in stdout.split('\u{1e}') {
        let record = record.trim_matches(['\n', '\r']);
        if record.is_empty() {
            continue;
        }
        let mut parts = record.split('\u{1f}');
        let Some(hash) = parts.next().map(str::trim).filter(|v| !v.is_empty()) else {
            continue;
        };
        // Ignore continuation junk from older broken parsers / corrupt records.
        if hash.len() < 7 || !hash.chars().all(|c| c.is_ascii_hexdigit()) {
            continue;
        }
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
    commits
}

#[cfg(test)]
mod tests {
    use super::parse_commit_log;

    #[test]
    fn parses_multiline_commit_bodies() {
        let stdout = concat!(
            "\u{1e}",
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\u{1f}",
            "aaaaaaa\u{1f}",
            "subject one\u{1f}",
            "body line 1\nbody line 2\u{1f}",
            "Ada\u{1f}",
            "ada@example.com\u{1f}",
            "2024-01-02T03:04:05+00:00\u{1f}",
            "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\u{1f}",
            "HEAD -> main\n",
            "\u{1e}",
            "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb\u{1f}",
            "bbbbbbb\u{1f}",
            "subject two\u{1f}",
            "\u{1f}",
            "Ada\u{1f}",
            "ada@example.com\u{1f}",
            "2024-01-01T03:04:05+00:00\u{1f}",
            "\u{1f}",
            "tag: v1\n",
        );
        let commits = parse_commit_log(stdout);
        assert_eq!(commits.len(), 2);
        assert_eq!(commits[0].subject, "subject one");
        assert_eq!(
            commits[0].body.as_deref(),
            Some("body line 1\nbody line 2")
        );
        assert_eq!(commits[0].author_name, "Ada");
        assert_eq!(commits[1].subject, "subject two");
        assert!(commits[1].body.is_none());
        assert_eq!(commits[1].refs, vec!["tag: v1".to_string()]);
    }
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
