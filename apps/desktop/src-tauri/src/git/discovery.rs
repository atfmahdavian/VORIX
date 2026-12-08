use std::collections::HashSet;
use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::error::{AppError, AppResult};

/// Default directory names skipped during repository discovery.
pub const DEFAULT_EXCLUSIONS: &[&str] =
    &["node_modules", "target", "dist", "build", "vendor", ".git"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveredRepository {
    pub path: PathBuf,
    pub is_bare: bool,
}

#[derive(Debug, Clone)]
pub struct DiscoveryScanOptions {
    pub root: PathBuf,
    pub max_depth: u32,
    pub exclusions: Vec<String>,
}

impl DiscoveryScanOptions {
    pub fn with_defaults(root: PathBuf, max_depth: u32) -> Self {
        Self {
            root,
            max_depth,
            exclusions: DEFAULT_EXCLUSIONS
                .iter()
                .map(|s| (*s).to_string())
                .collect(),
        }
    }
}

/// Synchronously walk `root` for Git repositories without following symlink cycles.
pub fn scan_for_repositories(
    options: &DiscoveryScanOptions,
) -> AppResult<Vec<DiscoveredRepository>> {
    if !options.root.exists() {
        return Err(AppError::PathNotFound {
            path: options.root.display().to_string(),
        });
    }
    if !options.root.is_dir() {
        return Err(AppError::PathNotDirectory {
            path: options.root.display().to_string(),
        });
    }

    let mut found = Vec::new();
    let mut visited = HashSet::new();
    let exclusions: HashSet<&str> = options.exclusions.iter().map(String::as_str).collect();

    visit_directory(
        &options.root,
        &options.root,
        options.max_depth,
        0,
        &exclusions,
        &mut visited,
        &mut found,
    )?;

    found.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(found)
}

fn visit_directory(
    _root: &Path,
    current: &Path,
    max_depth: u32,
    depth: u32,
    exclusions: &HashSet<&str>,
    visited: &mut HashSet<PathBuf>,
    found: &mut Vec<DiscoveredRepository>,
) -> AppResult<()> {
    let canonical = std::fs::canonicalize(current).map_err(|err| {
        if err.kind() == std::io::ErrorKind::NotFound {
            AppError::PathNotFound {
                path: current.display().to_string(),
            }
        } else if err.kind() == std::io::ErrorKind::PermissionDenied {
            AppError::PermissionDenied {
                path: current.display().to_string(),
            }
        } else {
            AppError::Internal {
                details: format!("Unable to read directory {}: {err}", current.display()),
            }
        }
    })?;

    if !visited.insert(canonical.clone()) {
        return Ok(());
    }

    if let Some(repo) = classify_repository_at(current)? {
        found.push(repo);
        // Do not descend into nested repos.
        return Ok(());
    }

    if depth >= max_depth {
        return Ok(());
    }

    let read_dir = match std::fs::read_dir(current) {
        Ok(dir) => dir,
        Err(err) if err.kind() == std::io::ErrorKind::PermissionDenied => return Ok(()),
        Err(err) => {
            return Err(AppError::Internal {
                details: format!("Unable to read {}: {err}", current.display()),
            });
        }
    };

    for entry in read_dir.flatten() {
        let file_type = match entry.file_type() {
            Ok(ft) => ft,
            Err(_) => continue,
        };
        if !file_type.is_dir() {
            continue;
        }
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if exclusions.contains(name_str.as_ref()) {
            continue;
        }
        // Skip .git internal directories when walking inside a worktree parent.
        if name_str == ".git" {
            continue;
        }
        visit_directory(
            _root,
            &entry.path(),
            max_depth,
            depth + 1,
            exclusions,
            visited,
            found,
        )?;
    }

    Ok(())
}

fn classify_repository_at(path: &Path) -> AppResult<Option<DiscoveredRepository>> {
    let git_entry = path.join(".git");
    if git_entry.exists() {
        return Ok(Some(DiscoveredRepository {
            path: path.to_path_buf(),
            is_bare: false,
        }));
    }

    if is_bare_git_dir(path) {
        return Ok(Some(DiscoveredRepository {
            path: path.to_path_buf(),
            is_bare: true,
        }));
    }

    Ok(None)
}

fn is_bare_git_dir(path: &Path) -> bool {
    path.join("HEAD").is_file()
        && path.join("objects").is_dir()
        && path.join("refs").is_dir()
        && !path.join(".git").exists()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::os::unix::fs::symlink;

    #[test]
    fn discovers_nested_repo_and_skips_excluded_dirs() {
        let temp = tempfile::tempdir().expect("tempdir");
        let root = temp.path();

        let repo = root.join("projects").join("alpha");
        fs::create_dir_all(repo.join("src")).expect("mkdir");
        fs::create_dir_all(repo.join(".git")).expect("git dir");

        fs::create_dir_all(root.join("projects").join("node_modules").join("fake")).expect("nm");
        fs::create_dir_all(
            root.join("projects")
                .join("node_modules")
                .join("fake")
                .join(".git"),
        )
        .expect("nm git");

        let options = DiscoveryScanOptions::with_defaults(root.to_path_buf(), 5);
        let found = scan_for_repositories(&options).expect("scan");
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].path, repo);
        assert!(!found[0].is_bare);
    }

    #[test]
    fn detects_bare_repository_layout() {
        let temp = tempfile::tempdir().expect("tempdir");
        let bare = temp.path().join("repo.git");
        fs::create_dir_all(bare.join("objects")).expect("objects");
        fs::create_dir_all(bare.join("refs").join("heads")).expect("refs");
        fs::write(bare.join("HEAD"), "ref: refs/heads/main\n").expect("head");

        let options = DiscoveryScanOptions::with_defaults(temp.path().to_path_buf(), 2);
        let found = scan_for_repositories(&options).expect("scan");
        assert_eq!(found.len(), 1);
        assert!(found[0].is_bare);
    }

    #[test]
    fn avoids_symlink_loops() {
        let temp = tempfile::tempdir().expect("tempdir");
        let root = temp.path().join("root");
        fs::create_dir_all(&root).expect("root");
        let loop_link = root.join("loop");
        symlink(&root, &loop_link).expect("symlink");

        let options = DiscoveryScanOptions::with_defaults(root, 3);
        let found = scan_for_repositories(&options).expect("scan");
        assert!(found.is_empty());
    }
}
