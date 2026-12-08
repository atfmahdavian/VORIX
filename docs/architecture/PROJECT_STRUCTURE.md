# Project Structure

```
Helix/
├── apps/
│   ├── desktop/                 # Tauri 2 + React + Vite application
│   │   ├── src/                 # Frontend application code
│   │   │   ├── components/      # Shell & feature compositions
│   │   │   ├── hooks/           # TanStack Query hooks
│   │   │   ├── lib/             # Theme, invoke helpers, commit message gen
│   │   │   ├── screens/         # Welcome, Dashboard, Settings, Repository
│   │   │   ├── services/        # Frontend → native / web-api layer
│   │   │   └── stores/          # Zustand UI state
│   │   └── src-tauri/           # Rust native core
│   │       ├── migrations/      # Versioned SQLite migrations
│   │       └── src/             # commands, db, git, services
│   └── web-api/                 # Local Node API for browser edition
├── packages/
│   ├── design-tokens/           # Branding (Helix) + visual tokens
│   ├── git-contracts/           # Typed IPC / RPC command map
│   ├── shared-types/            # Zod schemas / DTO types
│   └── ui/                      # Reusable UI primitives
├── docs/
│   ├── GETTING_STARTED.md       # Day-one onboarding guide
│   ├── adr/                     # Architecture Decision Records
│   ├── architecture/            # Structure & deeper design notes
│   └── product/                 # Product documentation hooks
├── tests/
│   └── e2e/                     # Playwright smoke tests
└── scripts/
    └── web.sh                   # Start web-api + Vite web UI
```

## Package purposes

| Package | Purpose |
|---------|---------|
| `@gitmanager/design-tokens` | Configurable branding + design tokens |
| `@gitmanager/shared-types` | Cross-cutting DTOs and Zod validation |
| `@gitmanager/git-contracts` | Frontend↔native command names and typings |
| `@gitmanager/ui` | Presentational primitives (Button, Dialog, Table, …) |
| `@gitmanager/desktop` | The shippable desktop app |
| `@gitmanager/web-api` | Local Git/catalog API for `pnpm web` |

`workflow-schema` is intentionally deferred until workflow/automation lands.

Day-one guide: [`docs/GETTING_STARTED.md`](../GETTING_STARTED.md).
