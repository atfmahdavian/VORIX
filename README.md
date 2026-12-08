<div align="center">

<img src="apps/desktop/public/brand/vorix-app-icon.png" alt="VORIX" width="160" />

# VORIX

**Manage · Sync · Grow**

A refined, local-first Git workspace for people who live in repositories —  
precise operations, clear diffs, and an uncluttered desktop.

[![Designed by atfmahdavian](https://img.shields.io/badge/designed%20by-atfmahdavian-4C82FF?style=flat-square)](https://github.com/atfmahdavian)
[![Tauri 2](https://img.shields.io/badge/desktop-Tauri%202-FF2EA6?style=flat-square)](https://v2.tauri.app/)
[![Downloads](https://img.shields.io/github/v/release/atfmahdavian/VORIX?style=flat-square&label=release)](https://github.com/atfmahdavian/VORIX/releases/latest)

<br />

<a href="https://github.com/atfmahdavian/VORIX/releases/latest"><img src="apps/desktop/public/brand/vorix-logo.png" alt="VORIX mark" width="220" /></a>

**[↓ Download for macOS · Windows · Linux](https://github.com/atfmahdavian/VORIX/releases/latest)**

</div>

---

## Download & run

Installers are built by CI and published on **[GitHub Releases](https://github.com/atfmahdavian/VORIX/releases/latest)**.

| Your system | Get this file |
|-------------|---------------|
| **macOS** (Apple Silicon / M1+) | `.dmg` · `aarch64` |
| **macOS** (Intel) | `.dmg` · `x64` |
| **Windows** | `.exe` NSIS setup |
| **Linux** | `.AppImage` (portable) or `.deb` (Debian/Ubuntu) |

### First open

- **macOS:** Right-click the app → **Open**. If Gatekeeper says it’s damaged:  
  `xattr -cr /Applications/VORIX.app`
- **Windows:** SmartScreen may warn on unsigned builds → **More info** → **Run anyway**
- **Linux AppImage:** `chmod +x VORIX_*.AppImage && ./VORIX_*.AppImage`

You still need **Git** installed on the machine (VORIX drives the system `git` CLI).

> No release assets yet? Build from source below, or cut a release with `./scripts/cut-release.sh 0.1.0` then `git push origin HEAD && git push origin v0.1.0`.  
> Details: **[docs/RELEASE.md](docs/RELEASE.md)**

---

## Why VORIX?

Most Git tools either bury you in chrome or force you into someone else’s cloud.  
**VORIX** keeps the work on *your* disk and puts the everyday Git loop front and center:

| You need | VORIX gives you |
|----------|-----------------|
| See what changed | Staged / unstaged file lists with readable diffs |
| Commit with confidence | Composer + optional message from changes · `⌘/Ctrl+Enter` |
| Stay in sync | Fetch · pull · push without leaving the workspace |
| Manage many repos | Library, folders, bulk sync, favorites & recents |
| Own your setup | Theme, locale (LTR/RTL), Git path & identity in Settings |

Your repositories never leave your machine. Metadata lives in a local SQLite catalog; Git itself stays the source of truth.

---

## Two ways to run it

| Mode | Command | Best for |
|------|---------|----------|
| **Desktop** (recommended) | `pnpm dev` | Native Tauri window — full filesystem & dialogs |
| **Web shell** | `pnpm web` | Same UI in the browser + local Node Git API |

> Opening Vite alone (port `1420` without `pnpm web` / `pnpm dev`) is **preview-only** — repository operations will not work.

---

## Features

- **Workspace library** — open one repo, import a tree of repos, clone, or init new
- **Local folders** — organize repos into folders (local only — not remotes); drag & drop supported
- **Changes** — stage / unstage, inspect diffs, commit, discard with confirmation
- **History** — commit timeline + Git identity profile
- **Branches & remotes** — create, switch, track, and sync
- **Dashboard** — library overview and contributor activity
- **i18n + RTL** — English, فارسی, Français, العربية, 中文, 한국어, Deutsch
- **Guided tour** — gentle onboarding for first-time setup
- **Safe Git defaults** — no force-push · pull is fast-forward only · credentials stay with system helpers / SSH agent

---

## Quick start

### Prerequisites

| Tool | Minimum |
|------|---------|
| [Git](https://git-scm.com/) | recent |
| [Node.js](https://nodejs.org/) | 20+ |
| [pnpm](https://pnpm.io/) | 9+ |
| [Rust](https://rustup.rs/) (desktop) | stable |

**macOS:** `xcode-select --install` · `brew install openssl sqlite`  
**Linux / Windows:** follow [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/)

### Install & run

```bash
git clone https://github.com/atfmahdavian/VORIX.git
cd VORIX
pnpm install

pnpm dev    # desktop app
# or
pnpm web    # browser UI → http://127.0.0.1:1420
```

### First minutes in the app

1. Create a workspace folder when Welcome asks  
2. Add repositories — **Open one** · **Import many** · **Clone** · **Start new**  
3. Open a repo from the sidebar and work in **Changes / History / Branches / Remotes**  
4. Set Git name & email in **Settings** if commits complain about identity  

---

## Scripts

| Command | What it does |
|---------|----------------|
| `pnpm dev` | Desktop (Tauri) |
| `pnpm web` | Web UI + local Git API |
| `pnpm web:api` / `pnpm web:ui` | API only / UI only |
| `pnpm typecheck` | TypeScript across packages |
| `pnpm lint` | ESLint |
| `pnpm test:unit` | Vitest + Rust tests |
| `pnpm test:e2e` | Playwright smoke |
| `pnpm build` / `pnpm build:web` | Frontend builds |
| `pnpm build:tauri` | Desktop binary / bundle |
| `pnpm check` | Full quality pipeline |

---

## Architecture (short)

```text
VORIX/
├── apps/
│   ├── desktop/     # React + Vite + Tauri / Rust
│   └── web-api/     # Local Node RPC for pnpm web
├── packages/
│   ├── design-tokens/   # Brand + visual tokens
│   ├── shared-types/    # DTOs / Zod
│   ├── git-contracts/   # Typed IPC map
│   └── ui/              # Shared primitives
├── docs/GUIDE.md
└── tests/e2e/
```

- **UI** → typed `nativeApi` → Tauri `invoke` *or* `POST /api/rpc` (web)  
- **Git** runs as native CLI with argument arrays (no shell strings)  
- **SQLite** stores membership, settings, favorites, recents — not live Git status  

Full onboarding, architecture diagrams, and security notes: **[docs/GUIDE.md](docs/GUIDE.md)**  
(راهنمای فارسی هم همان‌جاست.)

---

## Brand

<div align="center">

| App icon | Emblem |
|:--------:|:------:|
| <img src="apps/desktop/public/brand/vorix-app-icon.png" alt="VORIX app icon" width="96" /> | <img src="apps/desktop/public/brand/vorix-logo.png" alt="VORIX emblem" width="120" /> |

</div>

- **Product name:** VORIX  
- **Tagline:** Manage · Sync · Grow  
- **Designed by:** [atfmahdavian](https://github.com/atfmahdavian)  
- **Internal packages:** `@gitmanager/*` (stable monorepo ids)

---

## Releases (maintainers)

```bash
./scripts/cut-release.sh 0.1.1   # bumps version files + creates tag v0.1.1
git push origin HEAD && git push origin v0.1.1
```

GitHub Actions (`.github/workflows/release.yml`) builds **macOS arm64 + x64**, **Windows**, and **Linux** and attaches installers to the Release.  
See **[docs/RELEASE.md](docs/RELEASE.md)**.

---

## Contributing

1. Branch from `main`  
2. Keep changes focused — UI in `apps/desktop`, contracts in `packages/*`, Rust in `apps/desktop/src-tauri`  
3. Run `pnpm typecheck && pnpm test:unit` before opening a PR  

Issues and ideas are welcome on GitHub.

---

<div align="center">

<img src="apps/desktop/public/brand/vorix-logo.png" alt="VORIX" width="72" />

**VORIX** — a calm place for your local Git work.

Made with care by **atfmahdavian**

</div>
