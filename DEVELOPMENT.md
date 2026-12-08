# Development

New to the repo? Start with **[docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)** (full day-one guide), then use this file for scripts and environment details.

## Prerequisites

- macOS, Linux, or Windows with Tauri 2 system dependencies
- Node.js ≥ 20
- pnpm ≥ 9
- Rust stable (edition 2021 toolchain)
- Git installed for full Git features

### macOS notes (this repo’s current host)

```bash
xcode-select --install   # if needed
brew install openssl sqlite
# WebKit comes with macOS; no extra webkitgtk package required
```

### Linux (reference)

Install WebKitGTK and related Tauri dependencies per [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

## Setup

```bash
pnpm install
pnpm --filter @gitmanager/desktop tauri dev
```

## Common scripts (repo root)

| Script | Purpose |
|--------|---------|
| `pnpm dev` | Tauri desktop development (installable app) |
| `pnpm web` | **Web edition** — browser UI + local Git API (no `.app` install) |
| `pnpm web:api` | Only the local web API on `http://127.0.0.1:1422` |
| `pnpm web:ui` | Only the Vite UI with `VITE_RUNTIME=web` |
| `pnpm build` | Production frontend build |
| `pnpm build:web` | Production web frontend build |
| `pnpm typecheck` | TypeScript across packages |
| `pnpm lint` | ESLint where configured |
| `pnpm test:unit` | Vitest + Rust unit/integration tests |
| `pnpm check:rust` | `cargo check` + `clippy -D warnings` |
| `pnpm check` | Format check + lint + types + unit tests + frontend build + Rust |

### Web edition

```bash
pnpm install
pnpm web
# open http://127.0.0.1:1420
```

The web UI talks to `apps/web-api`, which runs Git on your machine and stores catalog data in `~/.gitmanager-web/store.json`. Folder pickers use the OS dialog from the API process. This is not a public multi-tenant SaaS; it is a browser front-end for local Git.

## Project layout

See `docs/architecture/PROJECT_STRUCTURE.md`.

## Database

Migrations live in `apps/desktop/src-tauri/migrations` and run automatically on app start via SQLx.

## Testing notes

- Vitest covers UI primitives, status mapping helpers, and commit validation.
- Rust unit tests cover porcelain/NUL/diff parsing; integration tests use temporary local Git remotes (no network).
- Playwright smoke tests exercise the Vite UI shell (including repository empty state); they do not claim full native Tauri WebDriver coverage.
- Packages without tests may use Vitest `--passWithNoTests` so workspace `pnpm test` can complete — that is **not** feature coverage.

## Branding

Display name and tagline are configured in `packages/design-tokens/src/branding.ts`.
