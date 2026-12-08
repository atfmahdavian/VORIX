# VORIX — انتشار (Download & Run)

این سند توضیح می‌دهد چطور بیلد نصب‌پذیر برای **macOS / Windows / Linux** ساخته و روی GitHub Releases منتشر شود.

## خروجی‌ها

| پلتفرم | فایل |
|--------|------|
| macOS Apple Silicon | `VORIX_*_aarch64.dmg` |
| macOS Intel | `VORIX_*_x64.dmg` |
| Windows | `VORIX_*_x64-setup.exe` (NSIS) |
| Linux | `VORIX_*.AppImage` و `VORIX_*.deb` |

Workflow: [`.github/workflows/release.yml`](../.github/workflows/release.yml)

## انتشار سریع (توصیه)

نسخه در این فایل‌ها باید یکی باشد:

- `apps/desktop/src-tauri/tauri.conf.json` → `version`
- `apps/desktop/src-tauri/Cargo.toml` → `version`
- `apps/desktop/package.json` → `version`
- ریشهٔ `package.json` → `version`

سپس:

```bash
# از ریشهٔ ریپو، با درخت تمیز
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions بیلد می‌گیرد و Release را با فایل‌های نصب می‌سازد:  
https://github.com/atfmahdavian/VORIX/releases

یا از تب **Actions → release → Run workflow** به‌صورت دستی (پیش‌فرض: draft).

## بیلد محلی

```bash
pnpm install
pnpm build:tauri
```

آرتیفکت‌ها زیر:

`apps/desktop/src-tauri/target/release/bundle/`

فقط برای همان OS که رویش بیلد می‌گیری.

## نکات امنیت سیستم‌عامل

فعلاً **Apple Developer ID / Windows code signing** تنظیم نشده:

- **macOS:** امضای ad-hoc (`signingIdentity: "-"`). اولین بار Right-click → Open؛ در صورت پیام damaged:  
  `xattr -cr /Applications/VORIX.app`
- **Windows:** هشدار SmartScreen ممکن است بیاید → More info → Run anyway
- **Linux:** AppImage را executable کنید؛ Git روی سیستم لازم است

برای تجربهٔ «بدون هشدار» بعداً می‌توان گواهی Apple/Windows را به workflow اضافه کرد.

## دسترسی Actions

Settings → Actions → General → Workflow permissions → **Read and write permissions**  
(تا `GITHUB_TOKEN` بتواند Release بسازد.)
