use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceRow {
    pub id: String,
    pub name: String,
    pub root_path: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct RepositoryRow {
    pub id: String,
    pub name: String,
    pub path: String,
    pub remote_url: Option<String>,
    pub group_id: Option<String>,
    pub is_bare: bool,
    pub last_scanned_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct RecentRepositoryRow {
    pub repository_id: String,
    pub opened_at: String,
    pub id: String,
    pub name: String,
    pub path: String,
    pub remote_url: Option<String>,
    pub group_id: Option<String>,
    pub is_bare: bool,
    pub last_scanned_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct FavoriteRepositoryRow {
    pub repository_id: String,
    pub favorite_created_at: String,
    pub id: String,
    pub name: String,
    pub path: String,
    pub remote_url: Option<String>,
    pub group_id: Option<String>,
    pub is_bare: bool,
    pub last_scanned_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}
