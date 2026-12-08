#[cfg(test)]
mod tests {
    use std::path::PathBuf;
    use std::process::Command;

    use crate::db::init_database;
    use crate::git::detect::detect_git;
    use crate::services::settings::{SettingsService, UpdateSettingsInput};

    #[tokio::test]
    async fn settings_persist_and_git_detection_match_system() {
        let temp = tempfile::tempdir().expect("tempdir");
        let app_data = PathBuf::from(temp.path());
        let (pool, db_path) = init_database(&app_data).await.expect("init db");
        assert!(db_path.exists(), "sqlite file must be created");

        let updated = SettingsService::update(
            &pool,
            UpdateSettingsInput {
                theme: Some("dark".into()),
                onboarding_completed: Some(true),
                ..Default::default()
            },
        )
        .await
        .expect("update settings");

        assert_eq!(updated.theme, "dark");
        assert!(updated.onboarding_completed);

        let loaded = SettingsService::get(&pool).await.expect("get settings");
        assert_eq!(loaded.theme, "dark");
        assert!(loaded.onboarding_completed);

        let system_git = Command::new("git")
            .arg("--version")
            .output()
            .expect("spawn system git");
        assert!(
            system_git.status.success(),
            "system git must be available for this audit assertion"
        );
        let system_version = String::from_utf8_lossy(&system_git.stdout)
            .trim()
            .to_string();

        let installation = detect_git(None).await;
        assert!(
            installation.installed,
            "detect_git should see the real Git install: {:?}",
            installation.error
        );
        assert_eq!(
            installation.version.as_deref(),
            Some(system_version.as_str()),
            "detected Git version must match `git --version` exactly"
        );
        assert!(
            installation
                .executable_path
                .as_deref()
                .is_some_and(|path| !path.is_empty()),
            "executable path must be populated from the real system"
        );
    }
}
