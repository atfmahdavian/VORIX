use std::path::Path;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use crate::error::AppResult;
use crate::git::runner::{default_timeout, GitCommandSpec, GitRunner, StderrProgressCallback};
use crate::git::status::{parse_porcelain_v2_status, RepositoryStatus};

pub struct StatusService;

impl StatusService {
    pub async fn load_status(
        runner: &GitRunner,
        repo_path: &Path,
        cancel: Option<Arc<AtomicBool>>,
        progress: Option<StderrProgressCallback>,
    ) -> AppResult<RepositoryStatus> {
        let output = runner
            .run_checked(GitCommandSpec {
                args: vec![
                    "status".into(),
                    "--porcelain=v2".into(),
                    "-z".into(),
                    "--branch".into(),
                ],
                cwd: Some(repo_path.to_path_buf()),
                timeout: default_timeout(),
                cancel,
                on_stderr_progress: progress,
            })
            .await?;

        Ok(parse_porcelain_v2_status(output.stdout.as_bytes()))
    }
}
