use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use serde::Serialize;

use crate::error::{AppError, AppResult};
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};

const DEFAULT_MAX_BYTES: usize = 512 * 1024;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffLine {
    pub kind: String,
    pub text: String,
    pub old_line_number: Option<u32>,
    pub new_line_number: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileDiff {
    pub path: String,
    pub old_path: Option<String>,
    pub is_binary: bool,
    pub is_truncated: bool,
    pub additions: u32,
    pub deletions: u32,
    pub lines: Vec<DiffLine>,
    pub raw: String,
}

pub struct DiffService;

impl DiffService {
    #[allow(clippy::too_many_arguments)]
    pub async fn diff(
        runner: &GitRunner,
        repo_path: &Path,
        kind: &str,
        path: Option<&str>,
        commit_hash: Option<&str>,
        max_bytes: Option<usize>,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<FileDiff> {
        let max_bytes = max_bytes.unwrap_or(DEFAULT_MAX_BYTES);
        let path = path.map(str::trim).filter(|v| !v.is_empty());
        let fallback = path.unwrap_or("").to_string();

        let mut args = vec!["diff".into(), "--no-color".into(), "--find-renames".into()];
        match kind {
            "staged" => args.push("--cached".into()),
            "unstaged" | "untracked" => {}
            "commit" => {
                let hash = commit_hash
                    .map(str::trim)
                    .filter(|v| !v.is_empty())
                    .ok_or_else(|| AppError::Validation {
                        details: "commitHash is required for commit diffs.".into(),
                    })?;
                // `show` works for root commits; `{hash}^!` can yield an empty diff.
                args = vec![
                    "show".into(),
                    "--format=".into(),
                    "--no-color".into(),
                    "--find-renames".into(),
                    hash.to_string(),
                ];
            }
            other => {
                return Err(AppError::Validation {
                    details: format!("Unsupported diff kind: {other}"),
                });
            }
        }
        args.push("--".into());
        if let Some(path) = path {
            args.push(path.to_string());
        }

        let output = runner
            .run(GitCommandSpec {
                args,
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel: cancel.clone(),
                on_stderr_progress: progress.clone(),
            })
            .await?;

        // Untracked files produce an empty `git diff -- path`. Fall back to
        // `--no-index` against /dev/null so the UI can show the new content.
        let needs_untracked = (kind == "unstaged" || kind == "untracked")
            && path.is_some()
            && output.stdout.trim().is_empty()
            && !is_tracked_path(runner, repo_path, path.unwrap(), cancel.clone()).await?;

        let raw = if needs_untracked {
            let null_device = if cfg!(windows) { "NUL" } else { "/dev/null" };
            let untracked_args = vec![
                "diff".into(),
                "--no-color".into(),
                "--no-index".into(),
                "--".into(),
                null_device.into(),
                path.unwrap().to_string(),
            ];
            let untracked_output = runner
                .run(GitCommandSpec {
                    args: untracked_args,
                    cwd: Some(repo_path.to_path_buf()),
                    timeout: default_timeout(),
                    cancel,
                    on_stderr_progress: progress,
                })
                .await?;
            untracked_output.stdout
        } else {
            output.stdout
        };

        // Non-zero can occur for binary diffs / --no-index; still parse stdout.
        parse_unified_diff(&raw, fallback, max_bytes)
    }
}

async fn is_tracked_path(
    runner: &GitRunner,
    repo_path: &Path,
    path: &str,
    cancel: Option<Arc<AtomicBool>>,
) -> AppResult<bool> {
    let output = runner
        .run(GitCommandSpec {
            args: vec![
                "ls-files".into(),
                "--error-unmatch".into(),
                "--".into(),
                path.to_string(),
            ],
            cwd: Some(repo_path.to_path_buf()),
            timeout: default_timeout(),
            cancel,
            on_stderr_progress: None,
        })
        .await?;
    Ok(output.exit_code == 0)
}

fn parse_unified_diff(raw: &str, fallback_path: String, max_bytes: usize) -> AppResult<FileDiff> {
    let is_binary = raw.contains("Binary files ") || raw.contains("GIT binary patch");
    let truncated = raw.len() > max_bytes;
    let slice = if truncated { &raw[..max_bytes] } else { raw };

    if is_binary {
        return Ok(FileDiff {
            path: fallback_path,
            old_path: None,
            is_binary: true,
            is_truncated: truncated,
            additions: 0,
            deletions: 0,
            lines: vec![DiffLine {
                kind: "meta".into(),
                text: "Binary file differs".into(),
                old_line_number: None,
                new_line_number: None,
            }],
            raw: slice.to_string(),
        });
    }

    let mut path = fallback_path;
    let mut old_path = None;
    let mut lines = Vec::new();
    let mut additions = 0_u32;
    let mut deletions = 0_u32;
    let mut old_line = 0_u32;
    let mut new_line = 0_u32;

    for line in slice.lines() {
        if let Some(rest) = line.strip_prefix("+++ ") {
            path = rest.trim().trim_start_matches("b/").to_string();
            lines.push(DiffLine {
                kind: "meta".into(),
                text: line.to_string(),
                old_line_number: None,
                new_line_number: None,
            });
            continue;
        }
        if let Some(rest) = line.strip_prefix("--- ") {
            let value = rest.trim().trim_start_matches("a/");
            if value != "/dev/null" {
                old_path = Some(value.to_string());
            }
            lines.push(DiffLine {
                kind: "meta".into(),
                text: line.to_string(),
                old_line_number: None,
                new_line_number: None,
            });
            continue;
        }
        if line.starts_with("@@") {
            if let Some((old, new)) = parse_hunk_header(line) {
                old_line = old;
                new_line = new;
            }
            lines.push(DiffLine {
                kind: "meta".into(),
                text: line.to_string(),
                old_line_number: None,
                new_line_number: None,
            });
            continue;
        }
        if let Some(text) = line.strip_prefix('+') {
            lines.push(DiffLine {
                kind: "add".into(),
                text: text.to_string(),
                old_line_number: None,
                new_line_number: Some(new_line),
            });
            new_line = new_line.saturating_add(1);
            additions += 1;
            continue;
        }
        if let Some(text) = line.strip_prefix('-') {
            lines.push(DiffLine {
                kind: "delete".into(),
                text: text.to_string(),
                old_line_number: Some(old_line),
                new_line_number: None,
            });
            old_line = old_line.saturating_add(1);
            deletions += 1;
            continue;
        }
        if let Some(text) = line.strip_prefix(' ') {
            lines.push(DiffLine {
                kind: "context".into(),
                text: text.to_string(),
                old_line_number: Some(old_line),
                new_line_number: Some(new_line),
            });
            old_line = old_line.saturating_add(1);
            new_line = new_line.saturating_add(1);
            continue;
        }
        lines.push(DiffLine {
            kind: "meta".into(),
            text: line.to_string(),
            old_line_number: None,
            new_line_number: None,
        });
    }

    Ok(FileDiff {
        path,
        old_path,
        is_binary: false,
        is_truncated: truncated,
        additions,
        deletions,
        lines,
        raw: slice.to_string(),
    })
}

fn parse_hunk_header(line: &str) -> Option<(u32, u32)> {
    // @@ -old,count +new,count @@
    let start = line.find("@@")?;
    let end = line.rfind("@@")?;
    if end <= start {
        return None;
    }
    let body = &line[start + 2..end];
    let mut old = 1_u32;
    let mut new = 1_u32;
    for part in body.split_whitespace() {
        if let Some(rest) = part.strip_prefix('-') {
            old = rest.split(',').next()?.parse().unwrap_or(1);
        } else if let Some(rest) = part.strip_prefix('+') {
            new = rest.split(',').next()?.parse().unwrap_or(1);
        }
    }
    Some((old, new))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_unified_add_delete() {
        let raw = "\
diff --git a/a.txt b/a.txt
--- a/a.txt
+++ b/a.txt
@@ -1,2 +1,2 @@
 context
-old
+new
";
        let diff = parse_unified_diff(raw, "a.txt".into(), 10_000).unwrap();
        assert_eq!(diff.additions, 1);
        assert_eq!(diff.deletions, 1);
        assert!(!diff.is_binary);
        assert!(diff.lines.iter().any(|l| l.kind == "add"));
    }

    #[test]
    fn detects_binary_marker() {
        let raw = "Binary files a/x.bin and b/x.bin differ\n";
        let diff = parse_unified_diff(raw, "x.bin".into(), 10_000).unwrap();
        assert!(diff.is_binary);
    }
}
