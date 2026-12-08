# Project Structure

```
gitManager/
├── apps/
│   └── desktop/                 # Tauri 2 + React + Vite application
│       ├── src/                 # Frontend application code
│       │   ├── components/      # Shell & feature compositions
│       │   ├── hooks/           # TanStack Query hooks
│       │   ├── lib/             # Theme, invoke helpers
│       │   ├── components/repository/  # Diff, dialogs, change lists
│       │   ├── screens/         # Welcome, Dashboard, Settings, Repository
│       │   ├── services/        # Frontend → native service layer
│       │   └── stores/          # Zustand UI state
│       └── src-tauri/           # Rust native core
│           ├── migrations/      # Versioned SQLite migrations (001, 002, …)
│           └── src/
│               ├── commands/    # Tauri command handlers
│               ├── db/          # Pool + row models
│               ├── git/         # Runner, porcelain parse, discovery
│               └── services/    # Status, staging, commit, branch, remote, …
├── packages/
│   ├── design-tokens/           # Branding + visual tokens + CSS variables
│   ├── git-contracts/           # Typed IPC command map
│   ├── shared-types/            # Zod schemas / DTO types
│   └── ui/                      # Reusable UI primitives
├── docs/
│   ├── adr/                     # Architecture Decision Records
│   ├── architecture/            # Structure & deeper design notes
│   └── product/                 # Product documentation hooks
├── tests/
│   └── e2e/                     # Playwright smoke tests
└── scripts/                     # Future automation helpers
```

## Package purposes

| Package | Purpose |
|---------|---------|
| `@gitmanager/design-tokens` | Configurable branding + design tokens |
| `@gitmanager/shared-types` | Cross-cutting DTOs and Zod validation |
| `@gitmanager/git-contracts` | Frontend↔native command names and typings |
| `@gitmanager/ui` | Presentational primitives (Button, Dialog, Table, …) |
| `@gitmanager/desktop` | The shippable desktop app |

`workflow-schema` is intentionally deferred until workflow/automation lands.
