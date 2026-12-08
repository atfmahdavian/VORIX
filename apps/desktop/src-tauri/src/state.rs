use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use tokio::sync::RwLock;

use crate::db::DbPool;
use crate::services::repo_lock::RepoLockRegistry;

#[derive(Clone)]
pub struct AppState {
    pub pool: DbPool,
    pub database_path: PathBuf,
    pub app_version: Arc<str>,
    pub cancel_flags: Arc<CancelRegistry>,
    pub repo_locks: Arc<RepoLockRegistry>,
}

#[derive(Default)]
pub struct CancelRegistry {
    flags: RwLock<HashMap<String, Arc<AtomicBool>>>,
}

impl CancelRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn flag_for(&self, operation_id: &str) -> Arc<AtomicBool> {
        if let Some(existing) = self.flags.read().await.get(operation_id) {
            return Arc::clone(existing);
        }
        let mut write = self.flags.write().await;
        let entry = write
            .entry(operation_id.to_string())
            .or_insert_with(|| Arc::new(AtomicBool::new(false)));
        Arc::clone(entry)
    }

    pub async fn request_cancel(&self, operation_id: &str) {
        let flag = self.flag_for(operation_id).await;
        flag.store(true, std::sync::atomic::Ordering::Relaxed);
    }

    pub async fn clear(&self, operation_id: &str) {
        let mut write = self.flags.write().await;
        write.remove(operation_id);
    }
}
