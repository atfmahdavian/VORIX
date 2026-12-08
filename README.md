# Helix

Local-first Git workspace — precise status, diffs, commits, branches, and remotes in a calm desktop (and optional web) shell.

**Product name:** Helix  
**Internal packages:** `@gitmanager/*`

## First time here?

Read the full onboarding guide (Persian, step-by-step):

**[docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)**

It covers prerequisites, clone/install, desktop vs web, first workspace, product tour, code map, scripts, and troubleshooting.

## Quick start

```bash
pnpm install

# Desktop app (recommended for real Git work)
pnpm dev

# Or browser + local Git API
pnpm web
# → http://127.0.0.1:1420
```

Opening Vite alone without `pnpm web` / `pnpm dev` is preview-only — repository operations will not work.

## Docs

| Doc | Purpose |
|-----|---------|
| [Getting started](docs/GETTING_STARTED.md) | Day-one onboarding |
| [Development](DEVELOPMENT.md) | Scripts & environment |
| [Project structure](docs/architecture/PROJECT_STRUCTURE.md) | Folder map |

Designed by **atfmahdavian**.
