# VORIX — راهنما

یک سند برای شروع، توسعه، معماری و امنیت. (طراح: **atfmahdavian**)

---

## VORIX چیست؟

اپ مدیریت Git محلی:

- ریپوها روی دیسک خودت هستند
- status، stage، commit، branch، fetch/pull/push، history، diff
- **Desktop** (`pnpm dev`) — Tauri native
- **Web** (`pnpm web`) — همان UI در مرورگر + API محلی Node

نام محصول: **VORIX** · پکیج‌های داخلی: `@gitmanager/*`

---

## پیش‌نیازها

| ابزار | حداقل | چک |
|--------|--------|-----|
| Git | جدید | `git --version` |
| Node.js | ۲۰+ | `node -v` |
| pnpm | ۹+ | `pnpm -v` |
| Rust stable | برای دسکتاپ | `rustc -V` |

**macOS:** `xcode-select --install` · `brew install openssl sqlite`  
**Linux / Windows:** [پیش‌نیازهای Tauri 2](https://v2.tauri.app/start/prerequisites/)

---

## کلون و نصب

```bash
git clone https://github.com/atfmahdavian/VORIX.git
cd VORIX
pnpm install
```

---

## اجرا

| هدف | دستور | نتیجه |
|-----|--------|--------|
| دسکتاپ (پیشنهادی) | `pnpm dev` | پنجرهٔ VORIX |
| وب کامل | `pnpm web` | http://127.0.0.1:1420 |
| فقط UI بدون backend | Vite alone | Preview — Git واقعی کار نمی‌کند |

باز کردن فقط پورت `1420` بدون `pnpm web` / `pnpm dev` = preview خالی.

### اولین استفاده (دسکتاپ)

1. `pnpm dev`
2. Welcome → پوشهٔ workspace → Create
3. ریپو اضافه کن:
   - **Open one repo** — یک فولدر با `.git`
   - **Import many** — پوشهٔ والد؛ همهٔ ریپوهای داخلش
   - **Clone** / **Start new**
4. از سایدبار باز کن

فولدرهای داخل VORIX فقط برای سازماندهی محلی‌اند (remote نیستند). Drag ریپو روی فولدرها کار می‌کند.

### وب

```bash
pnpm web
```

`web-api` روی `:1422` · UI روی `:1420` · کاتالوگ: `~/.gitmanager-web/store.json`

---

## تور محصول

- **Changes** — staged/unstaged، diff، Commit (+ Generate from changes)، `⌘/Ctrl+Enter`
- **History** — کامیت‌ها + پروفایل Git
- **Branches / Remotes** — برنچ و remote و sync
- **Settings** — تم، مسیر Git، Git profile، diagnostics

اگر commit به‌خاطر identity خطا داد → Settings → Git profile.

---

## انتشار نصب‌پذیر (Download & Run)

بیلد CI برای macOS / Windows / Linux و GitHub Releases: **[RELEASE.md](RELEASE.md)**

```bash
./scripts/cut-release.sh 0.1.0
git push origin HEAD && git push origin v0.1.0
```

---

## اسکریپت‌ها

| دستور | کار |
|--------|-----|
| `pnpm dev` | دسکتاپ Tauri |
| `pnpm web` | وب کامل |
| `pnpm web:api` / `pnpm web:ui` | فقط API یا فقط UI |
| `pnpm typecheck` | TypeScript |
| `pnpm lint` | ESLint |
| `pnpm test:unit` | Vitest + Rust |
| `pnpm test:e2e` | Playwright smoke |
| `pnpm build` / `pnpm build:web` | بیلد فرانت |
| `pnpm build:tauri` | باینری دسکتاپ |
| `pnpm check:rust` | cargo check + clippy |
| `pnpm check` | pipeline کامل |

Migrations در `apps/desktop/src-tauri/migrations` هنگام استارت اجرا می‌شوند.  
برند: `packages/design-tokens/src/branding.ts`

### تست

- Vitest: UI primitives، status helpers، commit validation
- Rust: parse تست‌ها + integration با remote موقت محلی
- Playwright: shell smoke (نه پوشش کامل native)

---

## نقشهٔ کد

```text
VORIX/
├── apps/
│   ├── desktop/          # React + Vite + Tauri/Rust
│   │   ├── src/          # UI، hooks، services، stores
│   │   └── src-tauri/    # commands، git، db، migrations
│   └── web-api/          # API محلی برای pnpm web
├── packages/
│   ├── design-tokens/    # برند + توکن‌ها
│   ├── shared-types/     # DTO / Zod
│   ├── git-contracts/    # قرارداد IPC
│   └── ui/               # primitives
├── scripts/web.sh
└── tests/e2e/
```

### جریان داده

```mermaid
sequenceDiagram
  participant UI as React UI
  participant API as nativeApi
  participant Core as Tauri / web-api
  participant Git as git CLI
  participant DB as SQLite / store

  UI->>API: command + payload
  alt Desktop Tauri
    API->>Core: invoke
  else Web runtime
    API->>Core: POST /api/rpc
  else Preview only
    API-->>UI: limited stubs
  end
  Core->>Git: args array
  Core->>DB: metadata
  Core-->>UI: typed DTO / AppError
```

1. UI → `nativeApi` (`apps/desktop/src/services/native.ts`)
2. Tauri → `invoke` به Rust
3. `VITE_RUNTIME=web` → `POST /api/rpc` به web-api
4. در غیر این صورت → preview محدود

### فیچر جدید

1. برنچ بساز
2. UI: `apps/desktop/src/...` (± `packages/ui` / tokens)
3. Git/IPC: تایپ در shared-types + git-contracts → Rust → در صورت نیاز `web-api/src/rpc.ts`
4. `pnpm typecheck && pnpm test:unit` + smoke روی ریپوی واقعی

---

## عیب‌یابی

| مشکل | کار |
|------|-----|
| مرورگر ریپو اضافه نمی‌کند | `pnpm web` یا `pnpm dev` |
| Git not found | Settings → Git path |
| who are you | Settings → Git profile |
| پورت 1420 اشغال | پروسهٔ قبلی Vite را ببند |
| وب بالا نمی‌آید | `pnpm web:api` / لاگ `scripts/web.sh` |

---

## معماری

**Modular monolith** دسکتاپ؛ cloud جدا (آینده).

```mermaid
flowchart TB
  UI["React + TypeScript<br/>Zustand · TanStack Query · Zod"]
  IPC["IPC / RPC typed contracts"]
  CMD["Tauri command handlers"]
  SVC["Application services"]
  GIT["Git runner<br/>arg arrays · timeout"]
  DB["SQLite + SQLx<br/>metadata only"]
  CLOUD["Future Spring Boot cloud<br/>optional"]

  UI <--> IPC
  IPC <--> CMD
  CMD --> SVC
  SVC --> GIT
  SVC --> DB
  CLOUD -.->|"later sync / auth"| SVC
```

| انتخاب | دلیل |
|--------|------|
| Tauri 2 | شل سبک + UI وب + مدل امنیتی |
| Rust core | اجرای پروسه، FS، persistence |
| Native Git CLI | سازگاری؛ Git منبع حقیقت |
| SQLite + SQLx | local-first، migration نسخه‌دار |
| Zustand + TanStack Query | UI ephemeral vs دادهٔ async |
| Spring Boot (آینده) | sync/auth جدا از باینری دسکتاپ |

**حقیقت داده:** وضعیت Git در SQLite ذخیرهٔ دائمی نیست. SQLite فقط membership، تنظیمات، favorites، recents، history عملیات. وضعیت زنده همیشه از Git refresh می‌شود.

**خطاها:** همهٔ IPC → `AppError` با کد پایدار؛ پیام user-safe بدون secret.

### مرزها

```mermaid
flowchart LR
  subgraph frontend
    Screens --> UIKit["packages/ui"]
    Screens --> Stores["Zustand"]
    Screens --> Hooks["TanStack Query"]
    Hooks --> Native["nativeApi"]
  end
  subgraph contracts
    Native --> Types["shared-types"]
    Native --> Map["git-contracts"]
  end
  subgraph native
    Native --> Commands
    Commands --> Services
    Services --> Git
    Services --> Db
  end
```

- UI: `packages/ui` + screens
- UI state: Zustand
- Frontend services: wrap IPC
- Contracts: `git-contracts` / `shared-types`
- Commands: نازک · Services: منطق · `git/`: پروسه · `db/`: persistence

---

## امنیت

- Git فقط با **آرایهٔ آرگومان** (نه shell string)
- timeout، kill-on-drop، سقف خروجی
- `GIT_TERMINAL_PROMPT=0` برای probeهای read-only
- force-push نداریم؛ pull = `--ff-only`
- عملیات مخرب نیاز به تأیید UI
- mutating ops سریال per path
- credential در SQLite/plain text ذخیره نمی‌شود — helper سیستم / SSH agent
- CSP وب‌ویو؛ dialog پوشه از پلاگین Tauri

---

## تصمیم‌های معماری (ADR خلاصه)

1. **Tauri 2** + React/Vite + Rust
2. **Native `git` CLI** به‌عنوان منبع حقیقت
3. **SQLite + SQLx** با migration
4. **Spring Boot** فقط به‌صورت سرویس جدا در آینده
5. **Zustand** برای UI · **TanStack Query** برای native/async · **Zod** برای شکل‌ها
