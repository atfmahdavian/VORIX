# راهنمای شروع Helix — از صفر تا اولین کامیت

این سند برای کسی است که **اولین بار** وارد پروژه می‌شود. بعد از خواندنش باید بتوانی پروژه را کلون کنی، اجرا کنی، یک ریپوی محلی باز کنی، تغییر بدهی و کامیت بزنی — بدون سردرگمی بین نسخهٔ دسکتاپ و وب.

---

## ۱) Helix چیست؟

**Helix** یک اپلیکیشن مدیریت Git محلی است:

- ریپوها روی **دیسک خودت** هستند (نه فقط روی GitHub)
- عملیات واقعی Git را اجرا می‌کند: status، stage، commit، branch، fetch/pull/push، history، diff
- دو حالت اجرا دارد:
  - **Desktop** — اپ Tauri (پنجرهٔ native)
  - **Web** — همان UI در مرورگر + یک API محلی Node که Git را روی ماشین تو صدا می‌زند

نام نمایشی محصول: **Helix**  
شناسه‌های داخلی پکیج‌ها هنوز `@gitmanager/*` هستند (عمدی؛ برای ثبات importها).

---

## ۲) پیش‌نیازها

قبل از هر چیز این‌ها را نصب کن:

| ابزار | حداقل نسخه | چک کردن |
|--------|------------|---------|
| Git | هر نسخهٔ جدید | `git --version` |
| Node.js | ۲۰+ | `node -v` |
| pnpm | ۹+ | `pnpm -v` |
| Rust (stable) | برای دسکتاپ | `rustc -V` و `cargo -V` |

### macOS

```bash
xcode-select --install   # اگر هنوز نصب نشده
brew install openssl sqlite
```

WebKit همراه macOS است؛ چیزی جدا برای Tauri لازم نیست.

### Linux

وابستگی‌های Tauri 2 را از مستندات رسمی نصب کن:  
https://v2.tauri.app/start/prerequisites/

### Windows

Visual Studio Build Tools + WebView2 طبق همان پیش‌نیازهای Tauri.

---

## ۳) کلون و نصب

```bash
# اگر ریپو روی GitHub به Helix تغییر نام داده شده:
git clone https://github.com/atfmahdavian/Helix.git
cd Helix

# اگر هنوز نام قدیمی بود:
# git clone https://github.com/atfmahdavian/gitManager.git
# cd gitManager

pnpm install
```

`pnpm install` همهٔ workspaceها را می‌گیرد: `apps/desktop`, `apps/web-api`, و `packages/*`.

---

## ۴) کدام حالت را اجرا کنم؟

| هدف | دستور | آدرس / نتیجه |
|-----|--------|---------------|
| کار واقعی روی ریپوهای محلی (پیشنهادی) | `pnpm dev` | پنجرهٔ دسکتاپ Helix |
| کار در مرورگر بدون نصب `.app` | `pnpm web` | http://127.0.0.1:1420 |
| فقط UI بدون backend | `pnpm --filter @gitmanager/desktop dev` | پیش‌نمایش؛ Git واقعی کار نمی‌کند |

### نکتهٔ خیلی مهم

باز کردن فقط `http://127.0.0.1:1420` **بدون** `pnpm web` یا `pnpm dev` یعنی حالت Preview:  
لیست‌ها خالی می‌مانند و «Open repository» خطا می‌دهد. برای Git واقعی حتماً یکی از دو حالت بالا را بزن.

---

## ۵) اولین اجرای دسکتاپ (گام‌به‌گام)

```bash
pnpm dev
```

1. پنجرهٔ Helix باز می‌شود (گاهی Vite روی پورت `1420` هم بالا می‌آید؛ آن تب مرورگر جایگزین اپ نیست).
2. در **Welcome** یک پوشهٔ workspace روی دیسک انتخاب کن (مثلاً پوشه‌ای که پروژه‌هایت داخلش هستند).
3. **Create workspace** بزن.
4. **Open existing** → یک پوشهٔ `.git`دار انتخاب کن، یا Clone / Init / Discover.
5. از سایدبار، ریپو را باز کن.

### فولدرهای محلی (Local folders)

- این فولدرها فقط داخل Helix هستند؛ remote گیت نیستند.
- می‌توانی ریپوها را با drag-and-drop بین فولدرها جابه‌جا کنی.
- دکمه‌های Fetch / Pull / Push برای چند ریپوی انتخاب‌شده کار می‌کنند.

---

## ۶) اولین اجرای وب

```bash
pnpm web
```

این اسکریپت:

1. `apps/web-api` را روی `http://127.0.0.1:1422` بالا می‌آورد
2. UI را با `VITE_RUNTIME=web` روی `http://127.0.0.1:1420` سرو می‌کند
3. درخواست‌های `/api/*` را به API پروکسی می‌کند

دادهٔ کاتالوگ وب در این مسیر ذخیره می‌شود:

```text
~/.gitmanager-web/store.json
```

دیالوگ انتخاب پوشه از **پروسهٔ API** (همان ماشین تو) باز می‌شود، نه از sandbox مرورگر.

---

## ۷) تور محصول — بعد از باز کردن یک ریپو

### Changes

- ستون چپ: فایل‌های staged / unstaged / untracked
- وسط: diff
- راست: **Commit**
  - پیام را دستی بنویس، یا **Generate from changes** بزن تا از روی فایل‌های Changed یک پیام conventional ساخته شود
  - فقط فایل‌های **staged** کامیت می‌شوند
  - میانبر: `⌘Enter` / `Ctrl+Enter`

### History

- لیست کامیت‌ها + پروفایل Git فعلی بالای لیست
- با انتخاب کامیت، فایل‌ها و diff همان کامیت را می‌بینی

### Branches / Remotes

- ساخت، checkout، rename، delete برنچ
- مدیریت remote و fetch / pull / push

### Settings

- Appearance (تم System / Light / Dark)
- مسیر باینری Git
- **Git profile** (نام و ایمیل نویسندهٔ کامیت)
- About و diagnostics

اگر کامیت با خطای identity شکست خورد، در Settings پروفایل را پر کن (local یا global).

---

## ۸) نقشهٔ کد (کجا چی هست؟)

```text
Helix/
├── apps/
│   ├── desktop/          # UI React + Vite + هستهٔ Tauri/Rust
│   │   ├── src/          # فرانت‌اند
│   │   └── src-tauri/    # Rust: Git runner، SQLite، IPC
│   └── web-api/          # API محلی برای نسخهٔ وب
├── packages/
│   ├── design-tokens/    # برند Helix + رنگ/تایپ/موشن
│   ├── shared-types/     # DTO و Zod
│   ├── git-contracts/    # نام و تایپ دستورات IPC
│   └── ui/               # Button، Dialog، Tabs، …
├── docs/                 # همین راهنما + معماری
├── scripts/web.sh        # اجرای همزمان UI + web-api
└── tests/e2e/            # Playwright smoke
```

جزئیات بیشتر: [`docs/architecture/PROJECT_STRUCTURE.md`](./architecture/PROJECT_STRUCTURE.md)

### جریان داده (ساده)

1. UI یک متد از `nativeApi` صدا می‌زند (`apps/desktop/src/services/native.ts`)
2. اگر داخل Tauri باشی → `invoke` به Rust
3. اگر `VITE_RUNTIME=web` باشد → `POST /api/rpc` به `web-api`
4. در غیر این صورت → preview محدود (بدون Git واقعی)

قرارداد دستورات: `packages/git-contracts`

---

## ۹) اسکریپت‌های روزمره

از ریشهٔ ریپو:

| دستور | کار |
|--------|-----|
| `pnpm dev` | دسکتاپ Tauri |
| `pnpm web` | نسخهٔ وب کامل |
| `pnpm typecheck` | TypeScript همهٔ پکیج‌ها |
| `pnpm lint` | ESLint |
| `pnpm test:unit` | Vitest + تست‌های Rust |
| `pnpm test:e2e` | Playwright |
| `pnpm build` | بیلد فرانت |
| `pnpm build:tauri` | بیلد باینری دسکتاپ |
| `pnpm check` | pipeline کامل کیفیت |

جزئیات محیط توسعه: [`DEVELOPMENT.md`](../DEVELOPMENT.md)

---

## ۱۰) گردش کار پیشنهادی برای کدنویسی

1. برنچ بساز: `git checkout -b feature/my-change`
2. برای UI: معمولاً `apps/desktop/src/...` و در صورت نیاز `packages/ui` یا `design-tokens`
3. برای Git/IPC جدید:
   - تایپ در `packages/shared-types` و `packages/git-contracts`
   - پیاده‌سازی Rust در `apps/desktop/src-tauri`
   - در صورت نیاز همان دستور را در `apps/web-api/src/rpc.ts` هم اضافه کن
4. چک کن: `pnpm typecheck && pnpm test:unit`
5. با خود Helix روی یک ریپوی واقعی smoke بگیر (stage → generate message → commit)

برند و اسم نمایشی: `packages/design-tokens/src/branding.ts`

---

## ۱۱) عیب‌یابی سریع

| مشکل | علت محتمل | کار |
|------|-----------|-----|
| در مرورگر ریپو اضافه نمی‌شود | Preview بدون backend | `pnpm web` یا `pnpm dev` |
| Git not found | PATH یا مسیر اشتباه | Settings → Git path |
| Cannot commit / who are you | identity خالی | Settings → Git profile |
| پورت 1420 اشغال است | پروسهٔ قبلی Vite | آن را ببند یا بکش |
| وب بالا نمی‌آید | API روی 1422 نیست | لاگ `scripts/web.sh` / `pnpm web:api` |
| Drag فولدر کار نمی‌کند | باید روی خود فولدر رها کنی | ریپو را روی ردیف فولدر drop کن |

---

## ۱۲) چک‌لیست روز اول (۱۵ دقیقه)

- [ ] `node -v` و `pnpm -v` و `git --version` و `rustc -V` OK
- [ ] `pnpm install` بدون خطا
- [ ] `pnpm dev` پنجره را باز کرد
- [ ] یک workspace ساختم
- [ ] یک ریپوی محلی باز کردم
- [ ] یک فایل را stage کردم و با Generate/دستی کامیت زدم
- [ ] Settings را دیدم و تم را عوض کردم
- [ ] (اختیاری) یک‌بار `pnpm web` را هم امتحان کردم

اگر این لیست سبز شد، تو دیگر «تازه‌وارد گیج» نیستی — می‌توانی فیچر بسازی.

---

## ۱۳) لینک‌های بعدی

- توسعه و اسکریپت‌ها: [`DEVELOPMENT.md`](../DEVELOPMENT.md)
- ساختار پوشه‌ها: [`docs/architecture/PROJECT_STRUCTURE.md`](./architecture/PROJECT_STRUCTURE.md)
- تصمیم‌های معماری: [`docs/adr/`](./adr/)

طراح: **atfmahdavian** (فوتر اپ).
