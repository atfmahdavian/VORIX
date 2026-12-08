# Phase 1 Report — Foundation, Architecture & Premium Desktop Shell

**Internal ID:** `gitmanager`  
**Working display name:** Forge  
**Host verified:** macOS 27.0.1 · arm64 (Apple Silicon)  
**Date:** 2026-12-08  
**Audit:** Independent Phase 1 verification completed before Phase 2 approval

## Implemented features

- pnpm monorepo with `apps/desktop` and packages: `design-tokens`, `shared-types`, `git-contracts`, `ui`
- Cargo workspace at repo root (`Cargo.toml`) wrapping `apps/desktop/src-tauri`
- Tauri 2 + React 19 + TypeScript (strict) + Vite + Tailwind CSS 4
- Premium application shell: title bar, sidebar, main content, status bar
- Foundations for command palette, global search, and notifications center
- Screens: Welcome/Onboarding, Dashboard, Settings
- Theme switching (system / light / dark) persisted in SQLite
- Workspace directory selection + create workspace persistence
- Git executable detection (`git --version`) with not-installed messaging
- Register real local Git repositories into a workspace (no fabricated repos/stats)
- Recents + favorites persistence
- Diagnostics (app version, platform, arch, Git, DB path)
- Typed IPC contracts and sanitized `AppError` DTOs
- SQLite schema + SQLx migrations
- Safe Git process runner (arg arrays, timeouts, capped capture, separate stdout/stderr)

## Architecture decisions

Documented in `ARCHITECTURE.md` and `docs/adr/`:

1. Tauri 2 desktop shell  
2. Native Git CLI as source of truth  
3. SQLite + SQLx migrations  
4. Future Spring Boot cloud as a **separate** service  
5. Zustand (UI) + TanStack Query (async/native) + Zod

## Project structure

See `docs/architecture/PROJECT_STRUCTURE.md`.

## Database schema

Migration `apps/desktop/src-tauri/migrations/001_initial.sql` creates:

- `workspaces`
- `repository_groups`
- `repositories`
- `workspace_repositories`
- `application_settings`
- `recent_repositories`
- `favorite_repositories`
- `operation_history`

**Live audit evidence (Forge.app launch):**

- Path: `~/Library/Application Support/app.gitmanager.desktop/gitmanager.db`
- `_sqlx_migrations`: version `1` / description `initial` / `success=1`
- Tables present: all 8 domain tables + `_sqlx_migrations` (9 total)
- Running process held open FDs on `gitmanager.db` (`lsof +D` showed 4 handles for PID of `gitmanager-desktop`)

## Commands implemented

| Command | Purpose |
|---------|---------|
| `get_settings` / `update_settings` / `complete_onboarding` | Preferences |
| `detect_git` | Git install probe |
| `get_diagnostics` | Environment diagnostics |
| `list_workspaces` / `create_workspace` | Workspaces |
| `select_directory` | Native folder picker |
| `list_repositories` / `register_repository` | Repository registry |
| `list_recent_repositories` / `mark_repository_opened` | Recents |
| `list_favorite_repositories` / `toggle_favorite_repository` | Favorites |

**IPC wiring audit:** production bundle `apps/desktop/dist/assets/*.js` contains `__TAURI_INTERNALS__` plus `detect_git`, `get_settings`, `get_diagnostics`, `list_workspaces`, `update_settings`. Browser-only fallbacks in `native.ts` are gated by `isTauriRuntime()` and are **not** used inside Forge.app.

## Independent verification results (re-run)

| Command | Exit | Result |
|---------|------|--------|
| `pnpm typecheck` | 0 | All workspace packages passed |
| `pnpm lint` | 0 | Desktop ESLint passed; token/ui packages report no lint config |
| `pnpm test` | 0 | Vitest: UI 2 passed, desktop 1 passed; packages without tests use `--passWithNoTests`; Rust workspace tests passed |
| `pnpm test:e2e` | 0 | Playwright 2 passed (Vite UI shell) |
| `pnpm build` | 0 | `tsc --noEmit && vite build` succeeded |
| `cargo fmt --check` | 0 | Clean |
| `cargo clippy --workspace --all-targets -- -D warnings` | 0 | Clean |
| `cargo test --workspace` | 0 | Git runner, migrations, settings/Git audit tests passed |

### Additional live / system checks

| Check | Result |
|-------|--------|
| `Forge.app` launch | **Passed** — process `…/Forge.app/Contents/MacOS/gitmanager-desktop` running (bundle id `app.gitmanager.desktop`) |
| SQLite init + migration on launch | **Passed** — DB created; migration `1/initial` success |
| Frontend ↔ Rust (non-mocked) | **Passed (instrumented)** — live app opens real SQLite via Rust pool; production JS invokes Tauri commands (not browser mocks). Interactive UI click-through blocked in this environment (macOS Accessibility + Screen Recording denied for Cursor Computer Use / osascript). |
| Git detection vs system | **Passed** — `detect_git(None)` version **exactly matched** `/usr/bin/git --version` → `git version 2.54.0 (Apple Git-157)` |
| Diagnostics source | **Passed** — uses `std::env::consts::{OS,ARCH}`, configured/PATH Git probe, and real DB path |
| Tauri `.app` rebuild this audit | **Passed** — `target/release/bundle/macos/Forge.app` (7.29 MiB) |
| DMG | Not re-attempted; bundle targets remain `["app"]` |

### Defects found and fixed during audit

1. **`pnpm test` failed** — `shared-types` / `git-contracts` Vitest scripts exited 1 with no tests → fixed with `--passWithNoTests`.
2. **No Cargo workspace** — requested `cargo … --workspace` commands would not work from repo root → added root `Cargo.toml` workspace + moved release profile to workspace root.
3. **Not a Git repository** — required for the foundation commit → initialized at commit time.

## Known limitations

- No clone/fetch/push/pull, commit graph, staging, or conflict tooling yet
- Global search / notifications are intentional foundations (honest empty states)
- Provider OAuth / OS credential storage not implemented (documented for later)
- Playwright covers the Vite UI shell, not a full WebDriver harness of the native `.app`
- Interactive screen walkthrough of Forge.app UI was blocked here by missing Accessibility/Screen Recording permissions for automation; process launch + DB + Git/service proofs were used instead
- Linux / Windows builds were **not** executed on this host

## Remaining work / exact next steps for Phase 2

1. Repository discovery under a workspace root (safe walk + Git probes)  
2. Clone from remote URL into workspace (user-initiated; credential prompt design)  
3. Live status refresh (branch, dirty, ahead/behind) via structured Git output — never persisted as truth  
4. Basic Git operations UI: status, stage, commit, log  
5. Diff viewer foundation  
6. Stronger Playwright/Tauri desktop harness  
7. CI matrix for Linux/Windows when runners are available  

## How to run

```bash
pnpm install
pnpm approve-builds esbuild -y   # first time only, if pnpm blocks build scripts
pnpm dev                         # Tauri desktop
```

Built app (this host):

`target/release/bundle/macos/Forge.app`

## Phase 2 status

Phase 1 foundation verified on macOS arm64. **Not starting Phase 2 until explicit approval.**
