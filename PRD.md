# Product Requirements Document — Phase 1

## Goal

Ship a production-grade foundation for the Forge desktop application: launchable Tauri 2 app, premium shell, local SQLite persistence, Git executable detection, and real (non-fabricated) workspace/repository registration.

## In scope

| Area | Requirement |
|------|-------------|
| Launch | App starts on macOS arm64 development host |
| Navigation | Sidebar, dashboard, onboarding, settings |
| Theme | System / light / dark with persistence |
| Workspace | Select directory, create workspace, persist |
| Git | Detect installed Git version/path; clear not-installed state |
| Repositories | Register real local Git repos into a workspace |
| UX foundations | Command palette, global search shell, notifications shell |
| Quality | Format, lint, typecheck, unit tests, frontend build, Rust checks |

## Phase 2 (implemented)

Core Git management: discovery, clone/init, status, staging/commit, branches, remotes, history, diffs, identity.

## Phase 3 (implemented)

Professional UI/UX redesign: quiet chrome, searchable repository sidebar, Changes|Diff|Commit workspace, History/Branches/Remotes modes, unified Add Repository, light/dark token refinement. See `PHASE_3_REPORT.md`.

## Out of scope (Phase 4+)

- Interactive commit graph visualization
- Merge conflict resolution editor
- Hosted provider OAuth account linking
- Plugins, AI workflows, team sync
- Java / Spring Boot cloud service
- Full commit/file search index

## Functional acceptance criteria

1. User can launch the desktop application.
2. User can navigate between onboarding, dashboard, and settings.
3. User can switch themes; preference survives restart.
4. User can select a local directory and create a workspace.
5. App detects Git version (or shows not-installed state).
6. With no data, UI shows intentional empty states (no fake repos/stats).
7. Closing and reopening preserves settings in SQLite.

## Non-functional

- TypeScript strict mode
- Explicit typed IPC errors (no raw internal leaks)
- Git invoked via argument arrays, never shell string concatenation
- Modular monolith boundaries respected
