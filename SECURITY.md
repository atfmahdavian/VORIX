# Security

## Git process execution

- Resolve the Git executable via configured absolute path or `PATH` lookup (`which`).
- Invoke with **argument arrays** only (`tokio::process::Command` + `.args([...])`).
- Never interpolate untrusted strings into a shell command line.
- Support **timeouts** and process kill-on-drop; capture stdout/stderr separately.
- Cap captured output size to avoid unbounded memory growth.
- Paths with spaces and Unicode are passed as intact OS path values (no shell).
- Missing Git installs surface as `GIT_NOT_FOUND`, not opaque failures.
- Distinguish Git, filesystem, permission, and application errors via `AppError` codes.
- Detection / read-only probes set `GIT_TERMINAL_PROMPT=0`.
- Repository hooks/scripts are **not** auto-run outside explicit user-initiated Git operations.

## Credentials

- Do **not** store credentials in plain text.
- Phase 1 does not implement remote authentication.
- Future auth must use OS credential storage (e.g. macOS Keychain, Windows Credential Manager, libsecret) through a dedicated secure integration.

## IPC / UI

- Typed contracts between frontend and native core.
- Errors returned to the UI are sanitized DTOs.
- Dialog-based directory selection uses the Tauri dialog plugin (no arbitrary FS grants by default).

## Database

- SQLite file lives in the OS app data directory.
- Foreign keys enabled; migrations versioned.
- No secrets tables in Phase 1.

## Supply chain / desktop

- Prefer pinned compatible stable dependency ranges.
- Tauri CSP configured for the webview.
- Future plugins must be capability-scoped.
