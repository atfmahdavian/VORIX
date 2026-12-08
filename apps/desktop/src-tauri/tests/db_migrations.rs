use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use std::str::FromStr;

#[tokio::test]
async fn applies_initial_migration_and_creates_tables() {
    let options = SqliteConnectOptions::from_str("sqlite::memory:")
        .expect("url")
        .create_if_missing(true)
        .foreign_keys(true);

    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .expect("pool");

    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("migrate");

    let tables: Vec<(String,)> = sqlx::query_as(
        r#"
        SELECT name FROM sqlite_master
        WHERE type = 'table'
        ORDER BY name
        "#,
    )
    .fetch_all(&pool)
    .await
    .expect("tables");

    let names: Vec<String> = tables.into_iter().map(|(name,)| name).collect();
    for required in [
        "workspaces",
        "repository_groups",
        "repositories",
        "workspace_repositories",
        "application_settings",
        "recent_repositories",
        "favorite_repositories",
        "operation_history",
        "discovery_exclusions",
    ] {
        assert!(
            names.iter().any(|name| name == required),
            "missing table {required}, have {names:?}"
        );
    }
}
