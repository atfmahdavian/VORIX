# Development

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
| `pnpm dev` | Tauri desktop development |
| `pnpm build` | Production frontend build |
| `pnpm typecheck` | TypeScript across packages |
| `pnpm lint` | ESLint where configured |
| `pnpm test:unit` | Vitest + Rust unit/integration tests |
| `pnpm check:rust` | `cargo check` + `clippy -D warnings` |
| `pnpm check` | Format check + lint + types + unit tests + frontend build + Rust |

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
