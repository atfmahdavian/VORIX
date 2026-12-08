use std::path::PathBuf;
use std::sync::Arc;

use crate::db::DbPool;

#[derive(Clone)]
pub struct AppState {
    pub pool: DbPool,
    pub database_path: PathBuf,
    pub app_version: Arc<str>,
}
