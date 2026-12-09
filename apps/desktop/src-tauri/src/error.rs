use serde::Serialize;
use thiserror::Error;

/// Explicit application errors exposed to the frontend.
/// Never include secrets or raw internal panic text.
#[derive(Debug, Error)]
pub enum AppError {
    #[error("Git executable was not found")]
    GitNotFound,
    #[error("Git command failed")]
    GitExecutionFailed { details: String },
    #[error("Git command timed out")]
    GitTimeout,
    #[error("Git command was cancelled")]
    GitCancelled,
    #[error("Path was not found")]
    PathNotFound { path: String },
    #[error("Path is not a directory")]
    PathNotDirectory { path: String },
    #[error("Permission denied")]
    PermissionDenied { path: String },
    #[error("Database error")]
    Database { details: String },
    #[error("Validation error")]
    Validation { details: String },
    #[error("Resource not found")]
    NotFound { details: String },
    #[error("Resource already exists")]
    AlreadyExists { details: String },
    #[error("Operation conflict")]
    Conflict { details: String },
    #[error("Operation already in progress")]
    OperationInProgress { details: String },
    #[error("Internal application error")]
    Internal { details: String },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppErrorDto {
    pub code: &'static str,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<String>,
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::GitNotFound => "GIT_NOT_FOUND",
            Self::GitExecutionFailed { .. } => "GIT_EXECUTION_FAILED",
            Self::GitTimeout => "GIT_TIMEOUT",
            Self::GitCancelled => "GIT_CANCELLED",
            Self::PathNotFound { .. } => "PATH_NOT_FOUND",
            Self::PathNotDirectory { .. } => "PATH_NOT_DIRECTORY",
            Self::PermissionDenied { .. } => "PERMISSION_DENIED",
            Self::Database { .. } => "DATABASE_ERROR",
            Self::Validation { .. } => "VALIDATION_ERROR",
            Self::NotFound { .. } => "NOT_FOUND",
            Self::AlreadyExists { .. } => "ALREADY_EXISTS",
            Self::Conflict { .. } => "CONFLICT",
            Self::OperationInProgress { .. } => "OPERATION_IN_PROGRESS",
            Self::Internal { .. } => "INTERNAL",
        }
    }

    pub fn into_dto(self) -> AppErrorDto {
        let message = self.to_string();
        let details = match &self {
            Self::GitExecutionFailed { details }
            | Self::Database { details }
            | Self::Validation { details }
            | Self::NotFound { details }
            | Self::AlreadyExists { details }
            | Self::Conflict { details }
            | Self::OperationInProgress { details }
            | Self::Internal { details } => Some(details.clone()),
            Self::PathNotFound { path }
            | Self::PathNotDirectory { path }
            | Self::PermissionDenied { path } => Some(path.clone()),
            _ => None,
        };

        AppErrorDto {
            code: self.code(),
            message,
            details,
        }
    }
}

impl From<sqlx::Error> for AppError {
    fn from(value: sqlx::Error) -> Self {
        tracing::error!(error = %value, "database error");
        Self::Database {
            // Keep the cause visible: an opaque message gives the user nothing to act on.
            details: format!("A local database operation failed: {value}"),
        }
    }
}

impl From<std::io::Error> for AppError {
    fn from(value: std::io::Error) -> Self {
        match value.kind() {
            std::io::ErrorKind::NotFound => Self::PathNotFound {
                path: value.to_string(),
            },
            std::io::ErrorKind::PermissionDenied => Self::PermissionDenied {
                path: value.to_string(),
            },
            _ => Self::Internal {
                details: "A filesystem operation failed.".into(),
            },
        }
    }
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        self.clone_dto().serialize(serializer)
    }
}

impl AppError {
    fn clone_dto(&self) -> AppErrorDto {
        let owned = match self {
            Self::GitNotFound => Self::GitNotFound,
            Self::GitExecutionFailed { details } => Self::GitExecutionFailed {
                details: details.clone(),
            },
            Self::GitTimeout => Self::GitTimeout,
            Self::GitCancelled => Self::GitCancelled,
            Self::PathNotFound { path } => Self::PathNotFound { path: path.clone() },
            Self::PathNotDirectory { path } => Self::PathNotDirectory { path: path.clone() },
            Self::PermissionDenied { path } => Self::PermissionDenied { path: path.clone() },
            Self::Database { details } => Self::Database {
                details: details.clone(),
            },
            Self::Validation { details } => Self::Validation {
                details: details.clone(),
            },
            Self::NotFound { details } => Self::NotFound {
                details: details.clone(),
            },
            Self::AlreadyExists { details } => Self::AlreadyExists {
                details: details.clone(),
            },
            Self::Conflict { details } => Self::Conflict {
                details: details.clone(),
            },
            Self::OperationInProgress { details } => Self::OperationInProgress {
                details: details.clone(),
            },
            Self::Internal { details } => Self::Internal {
                details: details.clone(),
            },
        };
        owned.into_dto()
    }
}

pub type AppResult<T> = Result<T, AppError>;
