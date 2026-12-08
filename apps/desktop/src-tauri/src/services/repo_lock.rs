use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;

use tokio::sync::{Mutex, RwLock};

use crate::error::{AppError, AppResult};

pub struct RepoLockRegistry {
    locks: RwLock<HashMap<String, Arc<Mutex<()>>>>,
}

impl RepoLockRegistry {
    pub fn new() -> Self {
        Self {
            locks: RwLock::new(HashMap::new()),
        }
    }

    pub async fn lock_key(&self, key: &str) -> Arc<Mutex<()>> {
        if let Some(existing) = self.locks.read().await.get(key) {
            return Arc::clone(existing);
        }
        let mut write = self.locks.write().await;
        let entry = write
            .entry(key.to_string())
            .or_insert_with(|| Arc::new(Mutex::new(())));
        Arc::clone(entry)
    }

    pub async fn lock_path(&self, path: &Path) -> Arc<Mutex<()>> {
        let key = canonical_lock_key(path);
        self.lock_key(&key).await
    }

    pub async fn try_acquire(&self, path: &Path) -> AppResult<tokio::sync::OwnedMutexGuard<()>> {
        let mutex = self.lock_path(path).await;
        match mutex.try_lock_owned() {
            Ok(guard) => Ok(guard),
            Err(_) => Err(AppError::OperationInProgress {
                details: format!(
                    "Another Git operation is in progress for {}",
                    path.display()
                ),
            }),
        }
    }
}

fn canonical_lock_key(path: &Path) -> String {
    path.canonicalize()
        .unwrap_or_else(|_| path.to_path_buf())
        .display()
        .to_string()
}

impl Default for RepoLockRegistry {
    fn default() -> Self {
        Self::new()
    }
}
