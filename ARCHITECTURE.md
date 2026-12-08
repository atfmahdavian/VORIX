# Architecture

## Style

**Modular monolith** on the desktop, with a future **separate cloud backend**.

```
┌────────────────────────────────────────────────────────────┐
│ React + TypeScript (Vite)                                  │
│  UI kit · Zustand (UI) · TanStack Query (async/cache) · Zod │
└─────────────────────────── IPC (typed commands) ───────────┘
┌────────────────────────────────────────────────────────────┐
│ Tauri 2 command handlers                                   │
│  thin adapters → application services                      │
└────────────────────────────────────────────────────────────┘
┌───────────────┬─────────────────┬──────────────────────────┐
│ Git runner    │ SQLite / SQLx   │ Config / diagnostics     │
│ (native git)  │ migrations      │ OS paths                 │
└───────────────┴─────────────────┴──────────────────────────┘

Later (not in desktop runtime):
┌────────────────────────────────────────────────────────────┐
│ Java / Spring Boot cloud service (auth, sync, policy, …)   │
└────────────────────────────────────────────────────────────┘
```

## Why these choices

| Choice | Reason |
|--------|--------|
| **Tauri 2** | Small native shell, web UI productivity, strong security model for desktop |
| **Rust core** | Safe systems code for process execution, FS, and persistence |
| **Native Git CLI** | Correctness and compatibility; Git remains source of truth |
| **SQLite + SQLx** | Local-first, versioned migrations, typed queries |
| **Zustand + TanStack Query** | Clear split: ephemeral UI state vs async/native data |
| **Future Spring Boot** | Enterprise integration/auth/sync without bloating the desktop binary |

## Boundaries

- **UI components** (`packages/ui`, screen compositions in `apps/desktop`)
- **UI state** (`zustand` stores)
- **Frontend services** (`apps/desktop/src/services`) wrap IPC
- **Contracts** (`packages/git-contracts`, `packages/shared-types`)
- **Command handlers** (`src-tauri/src/commands`) — no business logic dumps
- **Application services** (`src-tauri/src/services`)
- **Git process layer** (`src-tauri/src/git`)
- **Persistence** (`src-tauri/src/db` + `migrations/`)

## Data truth

Derived Git status is **never** permanent truth. SQLite stores workspace membership, preferences, favorites, recents, and operation history. Live Git state is always refreshable from the repository via the Git runner.

## Error model

All IPC failures map to `AppError` with stable codes (`GIT_NOT_FOUND`, `VALIDATION_ERROR`, …). Messages are user-safe; secrets and raw panic text are not forwarded.
