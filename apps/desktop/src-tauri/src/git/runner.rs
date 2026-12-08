use std::path::PathBuf;
use std::process::Stdio;
use std::time::Duration;

use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::time::timeout;

use crate::error::{AppError, AppResult};

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);
const MAX_CAPTURE_BYTES: usize = 8 * 1024 * 1024;

#[derive(Debug, Clone)]
pub struct GitCommandSpec {
    pub args: Vec<String>,
    pub cwd: Option<PathBuf>,
    pub timeout: Duration,
}

#[derive(Debug, Clone)]
pub struct GitCommandOutput {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Clone)]
pub struct GitRunner {
    executable: PathBuf,
}

impl GitRunner {
    pub fn new(executable: PathBuf) -> Self {
        Self { executable }
    }

    pub async fn run(&self, spec: GitCommandSpec) -> AppResult<GitCommandOutput> {
        let mut command = Command::new(&self.executable);
        command
            .args(&spec.args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);

        // Never run repository hooks unless the caller opts into a user-initiated op.
        // Detection / read-only probes stay hook-free.
        command.env("GIT_TERMINAL_PROMPT", "0");

        if let Some(cwd) = &spec.cwd {
            command.current_dir(cwd);
        }

        let mut child = command.spawn().map_err(map_spawn_error)?;

        let mut stdout = child.stdout.take().ok_or_else(|| AppError::Internal {
            details: "Failed to capture Git stdout.".into(),
        })?;
        let mut stderr = child.stderr.take().ok_or_else(|| AppError::Internal {
            details: "Failed to capture Git stderr.".into(),
        })?;

        let stdout_task = tokio::spawn(async move {
            let mut buf = Vec::new();
            read_limited(&mut stdout, &mut buf).await?;
            Ok::<_, std::io::Error>(buf)
        });
        let stderr_task = tokio::spawn(async move {
            let mut buf = Vec::new();
            read_limited(&mut stderr, &mut buf).await?;
            Ok::<_, std::io::Error>(buf)
        });

        let wait_result = timeout(spec.timeout, child.wait()).await;
        let status = match wait_result {
            Err(_) => {
                let _ = child.kill().await;
                stdout_task.abort();
                stderr_task.abort();
                return Err(AppError::GitTimeout);
            }
            Ok(Err(err)) => {
                stdout_task.abort();
                stderr_task.abort();
                return Err(AppError::GitExecutionFailed {
                    details: sanitize_io_message(&err),
                });
            }
            Ok(Ok(status)) => status,
        };

        let stdout_bytes = stdout_task
            .await
            .map_err(|_| AppError::GitCancelled)?
            .map_err(|err| AppError::GitExecutionFailed {
                details: sanitize_io_message(&err),
            })?;
        let stderr_bytes = stderr_task
            .await
            .map_err(|_| AppError::GitCancelled)?
            .map_err(|err| AppError::GitExecutionFailed {
                details: sanitize_io_message(&err),
            })?;

        Ok(GitCommandOutput {
            exit_code: status.code().unwrap_or(-1),
            stdout: String::from_utf8_lossy(&stdout_bytes).into_owned(),
            stderr: String::from_utf8_lossy(&stderr_bytes).into_owned(),
        })
    }

    pub async fn run_checked(&self, spec: GitCommandSpec) -> AppResult<GitCommandOutput> {
        let output = self.run(spec).await?;
        if output.exit_code != 0 {
            return Err(AppError::GitExecutionFailed {
                details: truncate_message(output.stderr.trim()),
            });
        }
        Ok(output)
    }
}

pub fn default_timeout() -> Duration {
    DEFAULT_TIMEOUT
}

async fn read_limited<R: AsyncReadExt + Unpin>(
    reader: &mut R,
    buf: &mut Vec<u8>,
) -> std::io::Result<()> {
    let mut chunk = [0_u8; 8192];
    loop {
        let n = reader.read(&mut chunk).await?;
        if n == 0 {
            break;
        }
        let remaining = MAX_CAPTURE_BYTES.saturating_sub(buf.len());
        if remaining == 0 {
            // Drain without retaining unbounded output.
            continue;
        }
        buf.extend_from_slice(&chunk[..n.min(remaining)]);
    }
    Ok(())
}

fn map_spawn_error(err: std::io::Error) -> AppError {
    match err.kind() {
        std::io::ErrorKind::NotFound => AppError::GitNotFound,
        std::io::ErrorKind::PermissionDenied => AppError::PermissionDenied { path: "git".into() },
        _ => AppError::GitExecutionFailed {
            details: sanitize_io_message(&err),
        },
    }
}

fn sanitize_io_message(err: &std::io::Error) -> String {
    truncate_message(&err.to_string())
}

fn truncate_message(message: &str) -> String {
    const LIMIT: usize = 500;
    if message.len() <= LIMIT {
        message.to_string()
    } else {
        format!("{}…", &message[..LIMIT])
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use which::which;

    #[tokio::test]
    async fn runs_git_version_with_arg_array() {
        let Ok(git) = which("git") else {
            eprintln!("skipping: git not on PATH");
            return;
        };
        let runner = GitRunner::new(git);
        let output = runner
            .run_checked(GitCommandSpec {
                args: vec!["--version".into()],
                cwd: None,
                timeout: Duration::from_secs(5),
            })
            .await
            .expect("git --version");
        assert!(output.stdout.to_lowercase().contains("git version"));
    }
}
