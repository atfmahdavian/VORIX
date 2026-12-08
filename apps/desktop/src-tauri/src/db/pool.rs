use std::path::PathBuf;

use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::SqlitePool;
use std::str::FromStr;

use crate::error::{AppError, AppResult};

pub type DbPool = SqlitePool;

pub async fn init_database(app_data_dir: &PathBuf) -> AppResult<(DbPool, PathBuf)> {
    std::fs::create_dir_all(app_data_dir).map_err(|err| AppError::Internal {
        details: format!("Unable to create app data directory: {err}"),
    })?;

    let db_path = app_data_dir.join("gitmanager.db");
    let url = format!("sqlite://{}?mode=rwc", db_path.display());

    let options = SqliteConnectOptions::from_str(&url)
        .map_err(|err| AppError::Database {
            details: format!("Invalid database URL: {err}"),
        })?
        .create_if_missing(true)
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await?;

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .map_err(|err| {
            tracing::error!(error = %err, "migration failed");
            AppError::Database {
                details: "Database migration failed.".into(),
            }
        })?;

    Ok((pool, db_path))
}
