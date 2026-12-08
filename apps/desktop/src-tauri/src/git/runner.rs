use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::time::timeout;

use crate::error::{AppError, AppResult};

const DEFAULT_TIMEOUT: Duration = Duration::from_secs(30);
const LONG_TIMEOUT: Duration = Duration::from_secs(300);
const MAX_CAPTURE_BYTES: usize = 8 * 1024 * 1024;

pub type StderrProgressCallback = Arc<dyn Fn(String) + Send + Sync>;

#[derive(Clone)]
pub struct GitCommandSpec {
    pub args: Vec<String>,
    pub cwd: Option<PathBuf>,
    pub timeout: Duration,
    pub cancel: Option<Arc<AtomicBool>>,
    pub on_stderr_progress: Option<StderrProgressCallback>,
}

impl GitCommandSpec {
    pub fn with_default_timeout(args: Vec<String>, cwd: Option<PathBuf>) -> Self {
        Self {
            args,
            cwd,
            timeout: DEFAULT_TIMEOUT,
            cancel: None,
            on_stderr_progress: None,
        }
    }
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
        if spec
            .cancel
            .as_ref()
            .is_some_and(|flag| flag.load(Ordering::Relaxed))
        {
            return Err(AppError::GitCancelled);
        }

        let mut command = Command::new(&self.executable);
        command
            .args(&spec.args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);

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

        let progress_cb = spec.on_stderr_progress.clone();
        let cancel = spec.cancel.clone();

        let stdout_task = tokio::spawn(async move {
            let mut buf = Vec::new();
            read_limited(&mut stdout, &mut buf).await?;
            Ok::<_, std::io::Error>(buf)
        });

        let stderr_task = tokio::spawn(async move {
            let mut buf = Vec::new();
            read_limited_with_progress(&mut stderr, &mut buf, progress_cb).await?;
            Ok::<_, std::io::Error>(buf)
        });

        let wait_task = async {
            loop {
                if cancel
                    .as_ref()
                    .is_some_and(|flag| flag.load(Ordering::Relaxed))
                {
                    let _ = child.kill().await;
                    stdout_task.abort();
                    stderr_task.abort();
                    return Err(AppError::GitCancelled);
                }

                match child.try_wait() {
                    Ok(Some(status)) => return Ok(status),
                    Ok(None) => {
                        tokio::time::sleep(Duration::from_millis(50)).await;
                    }
                    Err(err) => {
                        stdout_task.abort();
                        stderr_task.abort();
                        return Err(AppError::GitExecutionFailed {
                            details: sanitize_io_message(&err),
                        });
                    }
                }
            }
        };

        let status = match timeout(spec.timeout, wait_task).await {
            Err(_) => {
                let _ = child.kill().await;
                stdout_task.abort();
                stderr_task.abort();
                return Err(AppError::GitTimeout);
            }
            Ok(Err(err)) => return Err(err),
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

pub fn long_timeout() -> Duration {
    LONG_TIMEOUT
}

async fn read_limited<R: AsyncReadExt + Unpin>(
    reader: &mut R,
    buf: &mut Vec<u8>,
) -> std::io::Result<()> {
    read_limited_with_progress(reader, buf, None).await
}

async fn read_limited_with_progress<R: AsyncReadExt + Unpin>(
    reader: &mut R,
    buf: &mut Vec<u8>,
    progress: Option<StderrProgressCallback>,
) -> std::io::Result<()> {
    let mut chunk = [0_u8; 8192];
    let mut pending = String::new();
    loop {
        let n = reader.read(&mut chunk).await?;
        if n == 0 {
            if let Some(cb) = &progress {
                if !pending.is_empty() {
                    cb(pending.clone());
                }
            }
            break;
        }
        let remaining = MAX_CAPTURE_BYTES.saturating_sub(buf.len());
        if remaining > 0 {
            buf.extend_from_slice(&chunk[..n.min(remaining)]);
        }

        if let Some(cb) = &progress {
            pending.push_str(&String::from_utf8_lossy(&chunk[..n]));
            while let Some(pos) = pending.find('\n') {
                let line = pending.drain(..=pos).collect::<String>();
                let trimmed = line.trim_end();
                if !trimmed.is_empty() {
                    cb(trimmed.to_string());
                }
            }
        }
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
            .run_checked(GitCommandSpec::with_default_timeout(
                vec!["--version".into()],
                None,
            ))
            .await
            .expect("git --version");
        assert!(output.stdout.to_lowercase().contains("git version"));
    }

    #[tokio::test]
    async fn cancel_flag_aborts_before_start() {
        let Ok(git) = which("git") else {
            return;
        };
        let flag = Arc::new(AtomicBool::new(true));
        let runner = GitRunner::new(git);
        let err = runner
            .run(GitCommandSpec {
                args: vec!["status".into()],
                cwd: None,
                timeout: default_timeout(),
                cancel: Some(flag),
                on_stderr_progress: None,
            })
            .await
            .expect_err("cancelled");
        assert!(matches!(err, AppError::GitCancelled));
    }
}
