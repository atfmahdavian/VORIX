use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;

use crate::error::AppResult;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationSettings {
    pub theme: String,
    pub locale: String,
    pub git_executable_path: Option<String>,
    pub default_workspace_id: Option<String>,
    pub onboarding_completed: bool,
    pub sidebar_collapsed: bool,
}

impl Default for ApplicationSettings {
    fn default() -> Self {
        Self {
            theme: "system".into(),
            locale: "en".into(),
            git_executable_path: None,
            default_workspace_id: None,
            onboarding_completed: false,
            sidebar_collapsed: false,
        }
    }
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettingsInput {
    pub theme: Option<String>,
    pub locale: Option<String>,
    pub git_executable_path: Option<Option<String>>,
    pub default_workspace_id: Option<Option<String>>,
    pub onboarding_completed: Option<bool>,
    pub sidebar_collapsed: Option<bool>,
}

pub struct SettingsService;

impl SettingsService {
    pub async fn get(pool: &SqlitePool) -> AppResult<ApplicationSettings> {
        let rows: Vec<(String, String)> =
            sqlx::query_as("SELECT key, value FROM application_settings")
                .fetch_all(pool)
                .await?;

        let mut settings = ApplicationSettings::default();
        for (key, value) in rows {
            match key.as_str() {
                "theme" => settings.theme = value,
                "locale" => settings.locale = value,
                "git_executable_path" => {
                    settings.git_executable_path =
                        if value.is_empty() { None } else { Some(value) };
                }
                "default_workspace_id" => {
                    settings.default_workspace_id =
                        if value.is_empty() { None } else { Some(value) };
                }
                "onboarding_completed" => {
                    settings.onboarding_completed = value == "true";
                }
                "sidebar_collapsed" => {
                    settings.sidebar_collapsed = value == "true";
                }
                _ => {}
            }
        }
        Ok(settings)
    }

    pub async fn update(
        pool: &SqlitePool,
        patch: UpdateSettingsInput,
    ) -> AppResult<ApplicationSettings> {
        let mut settings = Self::get(pool).await?;

        if let Some(theme) = patch.theme {
            match theme.as_str() {
                "system" | "light" | "dark" => settings.theme = theme,
                _ => {
                    return Err(crate::error::AppError::Validation {
                        details: "theme must be system, light, or dark".into(),
                    });
                }
            }
        }
        if let Some(locale) = patch.locale {
            match locale.as_str() {
                "en" | "fa" | "fr" | "ar" | "zh" | "ko" | "de" => settings.locale = locale,
                _ => {
                    return Err(crate::error::AppError::Validation {
                        details: "locale must be en, fa, fr, ar, zh, ko, or de".into(),
                    });
                }
            }
        }
        if let Some(path) = patch.git_executable_path {
            settings.git_executable_path = path.filter(|v| !v.trim().is_empty());
        }
        if let Some(workspace_id) = patch.default_workspace_id {
            settings.default_workspace_id = workspace_id.filter(|v| !v.trim().is_empty());
        }
        if let Some(value) = patch.onboarding_completed {
            settings.onboarding_completed = value;
        }
        if let Some(value) = patch.sidebar_collapsed {
            settings.sidebar_collapsed = value;
        }

        Self::persist(pool, &settings).await?;
        Ok(settings)
    }

    async fn persist(pool: &SqlitePool, settings: &ApplicationSettings) -> AppResult<()> {
        let pairs = [
            ("theme", settings.theme.clone()),
            ("locale", settings.locale.clone()),
            (
                "git_executable_path",
                settings.git_executable_path.clone().unwrap_or_default(),
            ),
            (
                "default_workspace_id",
                settings.default_workspace_id.clone().unwrap_or_default(),
            ),
            (
                "onboarding_completed",
                settings.onboarding_completed.to_string(),
            ),
            ("sidebar_collapsed", settings.sidebar_collapsed.to_string()),
        ];

        for (key, value) in pairs {
            sqlx::query(
                r#"
                INSERT INTO application_settings (key, value, updated_at)
                VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
                ON CONFLICT(key) DO UPDATE SET
                    value = excluded.value,
                    updated_at = excluded.updated_at
                "#,
            )
            .bind(key)
            .bind(value)
            .execute(pool)
            .await?;
        }
        Ok(())
    }
}
