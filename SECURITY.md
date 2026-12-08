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
- Force-push is not offered. Pull uses `--ff-only` and surfaces conflicts.
- Destructive discard/delete operations require explicit UI confirmation.
- Mutating repository operations are serialized per path.

## Credentials

- Do **not** store credentials in plain text or SQLite.
- Phase 2 remote ops (clone/fetch/pull/push) rely on the system Git credential helper and SSH agent.
- Credentials, tokens, and private keys must never be logged or returned over IPC.
- Future hosted OAuth remains out of Phase 2 and must use OS credential storage.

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
