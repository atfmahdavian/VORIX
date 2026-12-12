# VORIX — طراحی بازِ رابط کاربری و تجربه کاربری (UI/UX)

این سند نقشهٔ کامل بازطراحی ظاهر و تعامل VORIX (پوشهٔ `gitManager`) است. هر بخش یا قطعیت دارد (مقدار مشخص، فایل مشخص) یا با عنوان «پیشنهاد» و «تصمیم باز» علامت خورده است.

---

## ۰. هدف و محدوده

- **هدف:** رابط مدرن، سبک و آرام با لمسهای «لیکوئید گلس» در حد متعادل، انیمیشن‌های کم و مینیمال، و تجربهٔ کاربری روان و سریع برای کار روزانهٔ Git.
- **محدوده:** توکن‌ها، تایپوگرافی، آیکون‌ها، حرکت، تم لایت/دارک، کامپوننت‌های مشترک (`packages/ui`)، شل برنامه، همهٔ صفحات و overlayها در `apps/desktop`.
- **خارج از محدوده:** منطق Git، قراردادهای IPC (`packages/git-contracts`)، بک‌اند Rust، `web-api`، و تغییر ساختار داده. اگر تغییری در این بخش‌ها لازم شد، باید جدا و با تأیید گزارش شود.
- **پلتفرم هدف:** دسکتاپ macOS (Tauri 2 / WKWebView) در درجهٔ اول؛ حالت وب (`pnpm web`) در درجهٔ دوم. Windows و Linux هم در ساخت هستند و نباید بشکنند.

### تعبیر درخواست‌ها (از متن کاربر)

| درخواست کاربر | تعبیر این سند |
|---|---|
| «رنگ خاکستری نمی‌خواهم» | هیچ سطح یا متنی با خاکستری خنثی (chroma صفر) نباشد؛ همهٔ «خنثی‌ها» باید رنگ آبیِ بسیار کم‌اشباع داشته باشند (سطح «جوهر آبی»، نه خاکستری و نه بنفش). |
| «بنفش خیلی زیاد است» | بنفش از پس‌زمینه‌ها و سطوح بزرگ حذف می‌شود و فقط به‌عنوان یک تینت بسیار ملایم در گرادیان برند و هایلایت‌های کوچک می‌ماند. رنگ غالب UI آبی است. |
| «لایت و دارک با هم تغییر کنند» | دو تم باید هم‌ساختار و هم‌ریتم باشند: همان کامپوننت‌ها، همان سلسله‌مراتب، همان لمس شیشه‌ای؛ و جابه‌جایی تم باید نرم و هماهنگ (crossfade کوتاه روی رنگ‌ها) باشد، نه پرش. |
| «رنگ‌های تیز کم» | نئون صورتی فقط در نقاط بسیار کوچک (نشانگر فوکوس، نقطهٔ وضعیت، هایلایت یک عنصر) و با اشباع کم‌تر از نسخهٔ فعلی. |

---

## ۱. وضعیت فعلی (یافته‌های بررسی)

این یافته‌ها از خواندن کد به‌دست آمده‌اند؛ هر کدام باید در فاز مربوطه رفع شود.

| موضوع | یافته | فایل/مرجع |
|---|---|---|
| توکن‌ها دو جا تعریف شده‌اند | مقادیر هم در `tokens.ts` و هم در `tokens.css` تکرار شده و قابل انحراف هستند | `packages/design-tokens/src/tokens.ts`، `tokens.css` |
| ناسازگاری عرض سایدبار | `tokens.ts` مقدار `248px` و `tokens.css` مقدار `280px` دارد | همان دو فایل |
| فونت‌های بسیار ریز | `text-[11px]` حدود ۱۶۴ بار، `text-[10px]` حدود ۱۲۳ بار، `text-[9px]` ۱۰ بار | `apps/desktop/src/**/*.tsx` |
| اندازه‌های دلخواه | ده‌ها `h-[…]`/`w-[…]`/`rounded-[…]` که مقیاس ثابتی ندارند | همان مسیر |
| رنگ hex داخل TSX | ~۱۱ مورد hex مستقیم در کامپوننت‌ها (باید فقط توکن باشد) | `apps/desktop/src/**/*.tsx` |
| کلاس‌های شیشه‌ای زیاد | `globals.css` حدود ۳٬۷۰۰ خط با دهه‌ها کلاس `gm-*` و ۱۷ بار `backdrop-filter` | `apps/desktop/src/styles/globals.css` |
| آیکون‌ها پراکنده | هیچ کتابخانهٔ آیکون نیست؛ SVGهای دست‌نویس در ~۱۰ فایل (مثلاً `TreeIcons.tsx` با ۷۰۹ خط) با اندازه‌های متفاوت (۱۰، ۱۴، ۱۵، ۱۶px) | `components/shell/TreeIcons.tsx`، `ThemeToggle.tsx` و …|
| انیمیشن‌های بی‌نهایت | `.gm-aurora::after` همیشه متحرک است؛ `gm-liquid:hover` کارت را بالا می‌برد | `globals.css` |
| `transition: all` | دو مورد در TSX | `grep -rn "transition-all"` |
| reduced-motion پراکنده | در سه بلوک جدا و ناقص | `globals.css` خطوط ~۲۷۳، ~۱۲۷۳، ~۲۵۸۱، ~۳۱۵۳ |
| فونت Syne | فونت نمایشی دارد اما در UI روزمره کم‌کاربرد است | `fonts.css`، `--font-display` |
| تم | `data-theme` روی `<html>` اعمال می‌شود؛ `prefers-color-scheme` در حالت system | `lib/theme.ts` |
| RTL | `dir` از locale ست می‌شود؛ `ResizableColumns` جهت را از `dir` می‌گیرد. استفادهٔ `left/right` فیزیکی باید ممیزی شود | `i18n/index.ts`، `App.tsx` |

**نتیجه:** پایهٔ خوبی وجود دارد (توکن، تم، فونت‌های چندزبانه، سه تم برند در توکن‌ها)، اما بیش از حد لایه‌لایه شده و مقیاس‌ها ثابت نیستند. بازطراحی باید **سیستم را ساده کند**، نه اینکه کلاس جدید روی کلاس قبلی بگذارد.

---

## ۲. اصول طراحی

1. **آرام پیش از جذاب.** برنامه‌ای که ساعت‌ها باز است باید چشم را خسته نکند. کنتراست کم‌تر از تیز بودن، و سکون بیش‌تر از حرکت.
2. **شیشه به‌عنوان لایهٔ بالایی، نه پس‌زمینه.** شیشه فقط روی کروم (نوار بالا/پایین، سایدبار)، overlayها (منو، پالت، دیالوگ‌ها) و چند کارت هیرو به کار می‌رود. محتوای اصلی (دیف، تاریخچه، فهرست) روی سطح جامد می‌ماند تا خوانا و سریع باشد.
3. **یک منبع حقیقت برای هر مقدار.** هیچ رنگ، فاصله، شعاع، فونت یا مدت حرکت خارج از توکن‌ها نوشته نمی‌شود.
4. **تراکم مناسب ابزار حرفه‌ای.** این یک ابزار Git است، نه وب‌سایت لندینگ: فاصلهٔ فشرده اما نفس‌گیر نیست. ردیف‌ها ۲۸–۳۲px، فاصلهٔ افقی ۸–۱۲px.
5. **کیبورد اول، ماوس دوم.** هر عمل مهم یک میان‌بر یا از palette قابل‌دسترس باشد؛ فوکوس همیشه قابل دیدن باشد.
6. **بازخورد بی‌صدا ولی قطعی.** هر عمل نوشتنی (commit، push، discard) وضعیت را نشان می‌دهد؛ خطاها با راه‌حل کنار هم می‌آیند (این الگو از قبل در `lib/git-error-*` وجود دارد و باید حفظ شود).
7. **دو تم، یک زبان.** لایت و دارک فقط در مقادیر توکن فرق دارند؛ ساختار و رفتار یکی است.
8. **هر زبان، جهت خودش.** فارسی و عربی راست‌به‌چپ کامل؛ آیکون‌های جهت‌دار آینه می‌شوند؛ هیچ جای چینش به `left/right` فیزیکی وابسته نیست.

---

## ۳. معماری طراحی (لایه‌ها)

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Tokens (منبع حقیقت)                                      │
│    packages/design-tokens/src/tokens.ts  ──generate──►      │
│    packages/design-tokens/src/tokens.css                    │
├─────────────────────────────────────────────────────────────┤
│ 2. Theme bridge                                             │
│    globals.css: @theme (Tailwind 4) نگاشت متغیرها به کلاس‌ها│
│    @custom-variant dark برای [data-theme=dark]              │
├─────────────────────────────────────────────────────────────┤
│ 3. Primitives  (packages/ui)                                │
│    Button · Input · Dialog · Dropdown · ContextMenu · Tabs  │
│    Tooltip · Table · EmptyState · Skeleton · Toast · Kbd    │
├─────────────────────────────────────────────────────────────┤
│ 4. Patterns (apps/desktop/src/components/ui-patterns یا کنار شل)│
│    Panel · Toolbar · ListRow · SectionHeader · Pill · Glass │
├─────────────────────────────────────────────────────────────┤
│ 5. Shell & Screens                                          │
│    TitleBar · Sidebar · StatusBar · ContextBar              │
│    Welcome · Home · Dashboard · Repository · Settings        │
└─────────────────────────────────────────────────────────────┘
```

### قواعد وابستگی
- لایهٔ ۱ به هیچ‌چیز وابسته نیست. لایهٔ ۲ فقط به ۱ وابسته است.
- `packages/ui` فقط به توکن‌ها (CSS variables) وابسته است، نه به فیچرهای اپ، نه به i18n یا store.
- صفحات فقط از primitives و patterns استفاده می‌کنند؛ هیچ `<button>` خام با کلاس‌های ad-hoc نباشد مگر در موارد استثنا که در کامنت توضیح داده شده.
- hex و `rgba(...)` مستقیم در TSX ممنوع است؛ فقط `var(--color-…)` یا کلاس‌های Tailwind که به توکن نگاشت شده‌اند.

### تولید tokens.css از tokens.ts (پیشنهاد، قابل‌اجرا در فاز ۱)
دو فایل نباید دستی هم‌گام نگه داشته شوند. پیشنهاد: `tokens.ts` منبع اصلی باشد و یک اسکریپت کوچک (`packages/design-tokens/scripts/build-css.ts`، بدون ابزار جدید: با `tsx` یا `node` اجرا شود) فایل `tokens.css` را تولید کند. می‌توان فقط `tokens.css` را منبع کرد و `tokens.ts` را برای تایپ‌ها نگه داشت؛ هر دو راه قابل قبول است، اما باید یکی انتخاب و در یک کامنت ثبت شود. یک تست (Vitest) هم‌ارزی دو خروجی را بررسی کند.

---

## ۴. توکن‌ها

### ۴.۱ رنگ — سیستم «جوهر آبی»

قاعدهٔ کلی: **هیچ خنثی‌ای با chroma صفر نیست.** سطوح و متن‌های خنثی به‌سمت آبیِ بسیار کم‌اشباع متمایل‌اند (hue تقریبی ۲۲۰–۲۴۰ در OKLCH، chroma حدود ۰٫۰۰۸–۰٫۰۱۸). بنفش صرفاً در گرادیان برند و یک تینت بسیار ملایم در هایلایت شیشه‌ای مجاز است.

#### رنگ‌های برند و معنایی
| نقش | توضیح | نقش در UI |
|---|---|---|
| `accent` (آبی) | رنگ اصلی تعامل | دکمهٔ primary، لینک، انتخاب، فوکوس، برچسب فعال |
| `accent-hover` | یک پله تیره‌تر/روشن‌تر | hover و active |
| `accent-soft` | پس‌زمینهٔ بسیار ملایم آبی | انتخاب ردیف، بج فعال |
| `brand-violet` (بنفش کم‌رنگ) | فقط در گرادیان برند | لوگو، هیرو، یک بار برای هویت |
| `neon` (صورتی) | تأکید بسیار کوچک | نقطهٔ وضعیت «جدید»، خط هایلایت، حلقهٔ فوکوس دوم؛ **هرگز** متن بدنه یا دکمهٔ بزرگ |
| `success / warning / danger / info` | معنایی | وضعیت‌ها، بج‌ها، دیف |

> نکته: رنگ‌های معنایی باید برای متن و آیکون در پس‌زمینهٔ خودشان حداقل کنتراست ۴٫۵:۱ داشته باشند.

#### پالت پیشنهادی لایت (نقطهٔ شروع)
| توکن | مقدار | کاربرد |
|---|---|---|
| `bg` (canvas) | `#F7F7FB` | پس‌زمینهٔ اپ |
| `surface` | `#FFFFFF` | کارت‌ها، پنل‌ها، ورودی‌ها |
| `surface-subtle` | `#F0F1F8` | نوار ابزار، هدر جدول، hover |
| `surface-muted` | `#E6E8F3` | انتخاب خنثی، track اسلایدر |
| `border` | `#E3E5F0` | خطوط جداکننده |
| `border-strong` | `#C9CDE2` | لبهٔ ورودی و کارت برجسته |
| `text` | `#1B1D2E` | متن اصلی (کنتراست ≈۱۶ روی surface) |
| `text-muted` | `#4F5275` | متن ثانویه (≈۷٫۴ روی surface) |
| `text-subtle` | `#686C91` | متن کمکی؛ باید در اجرا کمی تیره‌تر از `#77739A` قبلی شود تا روی surface از ۴٫۵ رد شود |
| `accent` | `#3F66DD` | دکمهٔ اصلی و لینک (≈۴٫۵ روی surface؛ برای متن کوچک باید تیره‌تر شود یا فقط روی دکمهٔ پر با متن سفید استفاده شود) |
| `neon` | `#C9458C` | تأکید تزئینی (≥۳:۱ برای غیرمتن) |

> **هشدار:** مقادیر بالا از یک بررسی اولیه‌اند. مقدار نهایی هر توکن را **فقط** با اسکریپت کنتراست فاز QA تأیید کنید. هر جا کنتراست متن کمتر از ۴٫۵ شد، توکن را تیره/روشن کنید، نه اینکه استثنا بسازید.

#### پالت پیشنهادی دارک (نقطهٔ شروع)
| توکن | مقدار | کاربرد |
|---|---|---|
| `bg` | `#0D1020` | canvas (آبی‌ـ‌جوهری؛ اگر بنفش به نظر آمد hue را به سمت ۲۳۵ ببرید) |
| `surface` | `#151A2C` | کارت‌ها و پنل‌ها |
| `surface-subtle` | `#1B2238` | نوار ابزار، hover |
| `surface-muted` | `#242C47` | انتخاب خنثی |
| `border` | `#2A3250` | خطوط |
| `border-strong` | `#3D4870` | لبهٔ برجسته |
| `text` | `#E9ECF8` | متن اصلی |
| `text-muted` | `#AEB5D3` | متن ثانویه |
| `text-subtle` | `#8790B5` | متن کمکی (≈۵٫۵ روی surface) |
| `accent` | `#7C98F5` | (≈۶٫۶ روی surface) |
| `neon` | `#E07BBE` | (≈۶٫۶ روی surface) |
| `success` | `#6CC9A3` | |
| `warning` | `#E3B276` | |
| `danger` | `#EE8C9C` | |

> **Shadow/Glow در دارک:** سایه‌های سیاه تقریباً نامرئی‌اند؛ به‌جای آن از **لبهٔ روشن ۱px** (`inset 0 1px 0 rgba(255,255,255,.06)`) و **تفاوت سطح** استفاده کنید.

#### قواعد استفاده از رنگ
- سطح بزرگ (بیش از ~۲۰٪ صفحه) فقط از `bg`، `surface`، `surface-subtle` باشد.
- اشباع بالا (`accent`، `neon`) روی سطح بزرگ ممنوع است؛ فقط روی دکمه، نشانگر و آیتم فعال.
- حداکثر **یک رنگ تأکیدی** در هر ناحیهٔ دید (آبی یا صورتی، نه هر دو پررنگ همزمان).

### ۴.۲ تایپوگرافی

- **Inter** متن UI؛ **Vazirmatn** برای `fa` و `ar` (با fallback به Inter)؛ **JetBrains Mono** برای هش‌ها، مسیرها، کد و دیف.
- **Syne** فقط برای عنوان هیرو در Welcome و برند؛ در UI روزمره حذف شود تا فونت‌های کم‌تر لود شوند (تصمیم باز، پیش‌فرض: حذف از UI روزمره، نگه‌داشتن در Welcome).
- قاعدهٔ ممنوعیت: `text-[9px]`، `text-[10px]`، `text-[11px]` و `text-[12px]` دیگر استفاده نشوند؛ فقط از مقیاس زیر.

| توکن | اندازه / line-height | وزن | کاربرد |
|---|---|---|---|
| `text-micro` | 11px / 14px، `tracking-wide`، uppercase | 600 | برچسب بخش (SECTION)، فقط یک‌بار در هر پنل |
| `text-caption` | 12px / 16px | 500 | متادیتا: زمان، شمارنده، مسیر کوتاه |
| `text-body-sm` | 13px / 18px | 400 | ردیف‌های فشرده، دیف، لیست فایل |
| `text-body` | 14px / 20px | 400 | متن اصلی، فرم، دیالوگ |
| `text-title-sm` | 16px / 22px | 600 | عنوان پنل |
| `text-title` | 20px / 26px | 600 | عنوان صفحه |
| `text-display` | 28–32px / 1.15 | 700 | هیرو Welcome/Home |

- اعداد و شمارنده‌ها: `font-variant-numeric: tabular-nums` (ستون‌های تاریخ، تعداد commit، ↑↓).
- تاریخ‌های شمسی/میلادی (`jalali`) همان‌طور که هستند؛ ولی اندازه و وزن باید همان `text-caption` باشد.
- `letter-spacing` فقط برای uppercase کوچک (`0.04em`–`0.06em`) و عنوان‌های بزرگ منفی (`-0.01em`). بدنهٔ متن صفر.
- در فارسی و عربی: `line-height` را حدود ۰٫۱ بیش‌تر از لاتین بگیرید (Vazirmatn بلندتر است)، و `letter-spacing` در RTL صفر باشد.

### ۴.۳ فاصله‌گذاری (گرید ۴px)

مقیاس: `0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64` پیکسل.
- فاصلهٔ داخلی ردیف فشرده: `py-1.5 px-2` (6/8)
- فاصلهٔ داخلی پنل: `p-3` یا `p-4`
- فاصلهٔ بین بخش‌ها در یک صفحه: `gap-6` (24)
- مقادیر `2.5` و `0.5` یا `1.5` در Tailwind مجازند (همه مضرب ۲ هستند) ولی `3px`، `5px`، `7px`، `9px`، `11px` دلخواه ممنوع.

### ۴.۴ شعاع (Radius)

| توکن | مقدار | کاربرد |
|---|---|---|
| `radius-xs` | 4px | تگ، کلید (kbd)، چک‌باکس |
| `radius-sm` | 6px | دکمهٔ کوچک، ورودی، ردیف |
| `radius-md` | 8px | دکمهٔ معمولی، dropdown item، فیلد |
| `radius-lg` | 12px | کارت، پنل، دیالوگ |
| `radius-xl` | 16px | کارت هیرو، palette |
| `radius-full` | 999px | pill، آواتار، سوئیچ |

قاعدهٔ تودرتو: `radius-inner = radius-outer − padding` (مثلاً کارت ۱۲px با padding ۴px → داخلی ۸px). این قاعده را در primitives رعایت کنید.

### ۴.۵ سایه و عمق

| توکن | لایت | دارک |
|---|---|---|
| `shadow-xs` | `0 1px 2px rgba(20,24,48,.06)` | `inset 0 1px 0 rgba(255,255,255,.04)` |
| `shadow-md` (منو، dropdown) | `0 8px 24px rgba(20,24,48,.10)` | `0 12px 32px rgba(0,0,0,.45)` + لبهٔ ۱px |
| `shadow-lg` (دیالوگ، palette) | `0 24px 56px rgba(20,24,48,.16)` | `0 28px 64px rgba(0,0,0,.6)` + لبهٔ ۱px |
| `shadow-focus` | `0 0 0 2px var(--bg), 0 0 0 4px var(--accent)` | همان |

سه سطح عمق کافی است. سایهٔ رنگی (accent glow) فقط روی دکمهٔ primary در hover و نشانگر «در حال اجرا» مجاز است.

### ۴.۶ مدت و منحنی حرکت

| توکن | مقدار | کاربرد |
|---|---|---|
| `duration-instant` | 80ms | تغییر رنگ hover |
| `duration-fast` | 120ms | دکمه، toggle، tooltip |
| `duration-base` | 180ms | dropdown، tab، accordion |
| `duration-slow` | 260ms | دیالوگ، palette، جابه‌جایی پنل |
| `duration-theme` | 220ms | crossfade تم |
| `ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | ورود |
| `ease-in-out` | `cubic-bezier(0.4, 0, 0.2, 1)` | جابه‌جایی |

قاعده: مدت خروج ≈ ۷۰٪ مدت ورود. (توکن‌های فعلی `motion-*` در `tokens.css` با این مقادیر جایگزین شوند؛ نام‌ها با پیشوند `duration-` یکنواخت شوند.)

### ۴.۷ z-index
لایه‌ها باید ترتیب ثابت داشته باشند: `base 0` → `sticky 10` → `dropdown 40` → `overlay 60` → `modal 70` → `toast 80` → `command 90`. (مقادیر در `tokens.ts` و `tokens.css` هم‌ارز شوند.)

### ۴.۸ ابعاد شل

| توکن | مقدار پیشنهادی | یادداشت |
|---|---|---|
| `sidebar-width` | 248px (باز) | یک مقدار در هر دو فایل؛ ناسازگاری فعلی (248 در ts، 280 در css) رفع شود |
| `sidebar-rail` | 56px | حالت جمع‌شده (آیکون‌ها) |
| `titlebar-height` | 40px | برای فضای traffic light در macOS، padding-left باید از titlebar جداگانه کنترل شود (باید در Tauri config بررسی شود) |
| `contextbar-height` | 40px | نوار زمینه در صفحهٔ repository |
| `statusbar-height` | 26px | |
| `row-height` | 28px (فشرده) / 32px (معمولی) | |
| `control-height` | 28 / 32 / 40px (sm / md / lg) | |
| `hit-target-min` | 24px | حداقل ناحیهٔ کلیک (حتی اگر دیداری کوچک‌تر است) |

---

## ۵. لیکوئید گلس — قواعد «خیلی نه زیاد»

هدف: حس شیشهٔ مایع آرام، نه تزئین. قواعد سخت:

1. **چه چیزی شیشه‌ای است:** TitleBar، StatusBar، لبهٔ Sidebar، منوی dropdown و context menu، palette، دیالوگ‌ها، toast، و **حداکثر یک** کارت هیرو در Home/Dashboard.
2. **چه چیزی شیشه‌ای نیست:** جدول، لیست commit، دیف، ورودی‌های فرم، آیتم‌های درخت، کارت‌های تکراری در لیست. این‌ها سطح جامد (`surface`) هستند.
3. **blur:** `backdrop-filter: blur(14px) saturate(1.2)` (حداکثر 18px). به‌ازای هر صفحه بیش از **۳** عنصر blur همزمان دیده نشود.
4. **شفافیت:** پرکنندهٔ شیشه `surface` با opacity بین ۷۰ تا ۸۵٪ است، نه کم‌تر. متن روی شیشه باید هم‌چنان ۴٫۵:۱ باشد (با بررسی روی پس‌زمینهٔ aurora).
5. **لبهٔ شیشه:** یک `border` ۱px با گرادیان بسیار ملایم (آبی→صورتی با opacity حدود ۲۵–۳۵٪) و هایلایت داخلی `inset 0 1px 0 rgba(255,255,255,.5)` در لایت، `.06` در دارک. گرادیان فقط روی لبه (با mask)، نه روی کل سطح.
6. **Aurora پس‌زمینه:** ثابت (static) و بسیار کم‌شدت. انیمیشن بی‌نهایت حذف شود (فعلاً `::after` همیشه متحرک است). اگر حرکت خواسته شد، مدت ≥ ۳۰ ثانیه و فقط `transform`، و در `prefers-reduced-motion` و `prefers-reduced-transparency` غیرفعال.
7. **Fallback:** اگر `@supports not (backdrop-filter: blur(1px))` یا `prefers-reduced-transparency: reduce`، شیشه به سطح جامد `surface` تبدیل شود.
8. **Hover روی شیشه:** فقط تغییر پرکنندهٔ داخلی یا لبه؛ **بدون** `translateY` (حذف `gm-liquid:hover` بالا بردن).

### بازسازی کلاس‌های شیشه
به‌جای ~۳٬۷۰۰ خط کلاس، این مجموعه کافی است (همه در `globals.css` یا فایل جدا `styles/glass.css`، با نام‌های مختصر):

| کلاس | کاربرد | جایگزین کدام کلاس فعلی |
|---|---|---|
| `.glass-chrome` | نوارهای بالا/پایین و سایدبار | `gm-glass-chrome` |
| `.glass-overlay` | منو، palette، دیالوگ، toast | `gm-glass-strong` |
| `.glass-chip` | دکمه/تگ شیشه‌ای کوچک | `gm-glass-chip` |
| `.glass-hero` | کارت هیرو (حداکثر یکی در صفحه) | `gm-liquid` |
| `.surface` / `.surface-subtle` | کارت و پنل جامد | `gm-glass` در حالت ساده |

کلاس‌های `gm-sidebar-rail-*`، `gm-repo-*`، `gm-tree-*` و … باید به **ترکیب** این primitives و Tailwind تبدیل شوند؛ هدف کاهش تعداد کلاس‌های مخصوص کامپوننت است.

---

## ۶. آیکون‌ها

### ۶.۱ قاعده
- **یک سبک، یک گرید:** خطی (outline)، گرید ۲۴، stroke ۱٫۵ در اندازهٔ ۲۰ و ۱٫۷۵ در اندازهٔ ۱۶ (استاندارد نسبی برای stroke ثابت در بصری‌سازی)، `stroke-linecap="round"`، `stroke-linejoin="round"`.
- **اندازه‌ها (فقط این‌ها):**

| نام | اندازه | کاربرد |
|---|---|---|
| `icon-xs` | 12px | نشانگر داخل بج و pill |
| `icon-sm` | 14px | ردیف فشرده، فیلد |
| `icon-md` | 16px | دکمه، نوار ابزار، منو (پیش‌فرض) |
| `icon-lg` | 20px | هدر پنل، دکمهٔ بزرگ |
| `icon-xl` | 32–48px | حالت خالی، Welcome |

- **رنگ:** `currentColor` همیشه. هیچ آیکونی گرادیان یا رنگ ثابت نداشته باشد (حتی پوشه‌ها: یک رنگ تکی با opacity، مثلاً `text-subtle` برای بسته و `accent` برای باز/فعال).
- **بسته‌بندی:** هر آیکون در یک جعبهٔ مربعی با اندازهٔ کنترل قرار گیرد؛ `aria-hidden` وقتی متن همراه دارد.
- **جهت‌دار (RTL):** فلش‌ها، `chevron`، `arrow`، `back`، `forward`، `redo`، `undo`، `indent`، `external-link` باید در RTL آینه شوند (`rtl:-scale-x-100` در Tailwind 4 یا `[dir=rtl]` در CSS). آیکون‌های غیرجهت‌دار (جستجو، تنظیمات، ستاره) آینه نشوند.

### ۶.۲ پیشنهاد کتابخانه (نیاز به تأیید کاربر)
پیشنهاد: **`lucide-react`** (لایسنس ISC، tree-shakable، همان سبک outline و گرید ۲۴، پوشش گستردهٔ آیکون‌های Git). اضافه کردن آن یک وابستگی جدید است و طبق قاعدهٔ پروژه باید تأیید شود.
- **اگر تأیید شد:** `TreeIcons.tsx`، `ThemeToggle.tsx` و SVGهای پراکنده با معادل lucide جایگزین شوند؛ فقط `FolderIcon` و `BranchIcon` در صورت نیاز سفارشی باقی بمانند. فایل واحد `components/icons/index.ts` به‌عنوان export مرکزی ساخته شود.
- **اگر تأیید نشد:** یک فایل `components/icons/` با همان قواعد بالا بسازید و تمام SVGهای پراکنده را به آن منتقل کنید.

---

## ۷. حرکت (Motion)

### اصول
- **حرکت برای توضیح تغییر است، نه برای زینت.** هر انیمیشن باید یکی از این‌ها را نشان دهد: ورود/خروج یک المان، تغییر حالت، یا جابه‌جایی جهت‌دار.
- **فقط `transform` و `opacity`** متحرک شوند (GPU). `height`، `width`، `top`، `left` با transition ممنوع، مگر در آکاردئون با `grid-template-rows: 0fr→1fr` (روش مدرن و بدون JS).
- **هیچ انیمیشن بی‌نهایتی** جز spinner، و نقطهٔ «در حال اجرا»، نباشد.
- **ترکیب:** حداکثر یک انیمیشن ورود برای هر صفحه (stagger فقط برای لیست کوتاه کارت‌ها، با تأخیر ≤ ۳۰ms و حداکثر ۶ آیتم).

### کتابخانه
- **پیش‌فرض:** CSS transitions و keyframes با توکن‌های بالا. کافی است برای همهٔ موارد این سند.
- **اختیاری (تصمیم باز):** `motion` (Motion for React) فقط برای `AnimatePresence` در دیالوگ/palette و `layout` در تب‌ها. اگر تأیید شد، باید فقط همان موارد را پوشش دهد.
- **View Transitions API:** برای تغییر تم یا ناوبری بین صفحات می‌تواند استفاده شود، اما پشتیبانی WKWebView بسته به نسخهٔ macOS متفاوت است؛ بنابراین **باید** fallback بدون انیمیشن داشته باشد.

### الگوهای مشخص
| تعامل | حرکت | مدت |
|---|---|---|
| hover دکمه/ردیف | تغییر background | 80ms |
| فوکوس | نمایش حلقه | 120ms |
| باز شدن منو/dropdown | `opacity 0→1` + `translateY(-4px)→0` | 180ms |
| دیالوگ/palette | `opacity` + `scale(.98)→1` | 220ms |
| آکاردئون | `grid-template-rows` | 200ms |
| تب فعال | نوار زیرین با `transform: translateX` | 200ms |
| toast | از گوشهٔ پایین، `translateY(8px)` + fade | 200ms |
| skeleton | shimmer ملایم، فقط `background-position` | 1.6s بی‌نهایت (تنها استثنا) |
| تغییر تم | crossfade رنگ‌ها (کلاس `theme-transition` موقت، ~220ms، بعد حذف) | 220ms |

### reduced-motion و reduced-transparency
یک بلوک واحد در `globals.css` (و نه سه بلوک جدا):
- `@media (prefers-reduced-motion: reduce)`: همهٔ transition و animation به ۰ یا جابه‌جایی بدون `transform` تبدیل شود؛ spinner هم کندتر (≥ ۲ ثانیه) اما متوقف نشود.
- `@media (prefers-reduced-transparency: reduce)`: شیشه → سطح جامد.
- کاربر می‌تواند در Settings گزینهٔ «کاهش حرکت» داشته باشد (تصمیم باز؛ پیش‌فرض: پیروی از سیستم).

---

## ۸. تم لایت و دارک

### اصول
- **دو تم، یک ساختار.** هیچ کامپوننتی تم‌محور نوشته نمی‌شود؛ فقط توکن‌ها فرق دارند.
- **سه حالت:** `system` (پیش‌فرض)، `light`، `dark` (همان مقادیر `ThemePreference` موجود).
- **Tailwind 4:** در `globals.css` اضافه شود:
  ```
  @custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));
  ```
  تا `dark:` به `data-theme` وصل شود و به `prefers-color-scheme` وابسته نماند.
- **جابه‌جایی:** وقتی `data-theme` عوض می‌شود، کلاس موقت `theme-transition` روی `<html>` اضافه شود که `transition: background-color, color, border-color, box-shadow 220ms` بدهد و بعد از ۲۵۰ms حذف شود. در `reduced-motion` این کلاس اضافه نشود.
- **تم در بارگذاری اولیه:** برای جلوگیری از فلاش سفید/تیره، اسکریپت کوچک قبل از React در `index.html` مقدار ذخیره‌شده را بخواند و `data-theme` را ست کند. (اگر تنظیمات در SQLite است و به‌زودی در دسترس نیست، پیش‌فرض `system` بر اساس `prefers-color-scheme` ست شود.)
- **`color-scheme`:** روی `:root` برای لایت `light` و روی `[data-theme=dark]` برای `dark` تنظیم شود (کنترل‌های native مثل scrollbar و input درست رنگ می‌گیرند).

### تعادل دو تم
| ویژگی | لایت | دارک |
|---|---|---|
| تأکید | سایه و لبهٔ قوی‌تر | لبهٔ روشن و تفاوت سطح |
| شیشه | سفیدِ ۷۰–۸۰٪ | تیره ۷۰–۸۵٪ |
| اشباع رنگ‌های معنایی | کمی تیره‌تر برای کنتراست | کمی روشن‌تر برای خوانایی |
| aurora | حداکثر opacity ۰٫۵ | حداکثر opacity ۰٫۸ |

در هر دو تم، نسبت کنتراست متن اصلی باید ≥ ۱۲:۱ و متن کمکی ≥ ۴٫۵:۱ باشد.

### تصویر و نمودار
نمودارهای Dashboard (Pulse، Timeline، Contributors) و تصاویر برند باید در هر دو تم خوانا باشند؛ رنگ سری‌ها از مجموعهٔ محدود `chart-1..5` (آبی، آبی‌روشن، صورتی کم‌اشباع، سبز، زرد کم‌اشباع) گرفته شود، نه رنگ‌های دلخواه.

---

## ۹. RTL و چندزبانگی (7 زبان)

- **زبان‌ها:** `en`، `fa`، `ar`، `de`، `fr`، `ko`، `zh` (فایل‌ها در `apps/desktop/src/i18n/locales/`). `fa` و `ar` راست‌به‌چپ.
- **قاعدهٔ فیزیکی ممنوع:** استفاده از `ml-/mr-/pl-/pr-/left-/right-/text-left/text-right/border-l/border-r` ممنوع؛ از `ms-/me-/ps-/pe-/start-/end-/text-start/text-end/border-s/border-e` استفاده شود (logical properties، پشتیبانی کامل در Tailwind 4).
- **جهت‌دار بودن آیکون:** مطابق بخش ۶.
- **اعداد و کد:** در RTL، هش‌ها، مسیرها، URLها و اعداد انگلیسی باید `dir="ltr"` داشته باشند (`<bdi>` یا `<span dir="ltr">`) تا ترتیب خوانده شود. تاریخ جلالی (`fa`) همان الگو.
- **طول متن:** آلمانی و فرانسوی معمولاً ۳۰–۴۰٪ بلندترند. دکمه‌ها `min-width` و `white-space: nowrap` با `text-overflow: ellipsis` داشته باشند؛ هیچ عنوانی با عرض ثابت ۱۲۰px بریده نشود بدون tooltip کامل.
- **فونت:** `font-family` زنجیره‌ای: زبان `fa/ar` → Vazirmatn ➜ Inter ➜ system. با `:lang(fa)` و `:lang(ar)` تنظیم شود.
- **چینش نوار و پنل:** در RTL سایدبار به سمت راست می‌رود (طبق `dir`)؛ `ResizableColumns` قبلاً جهت را هندل می‌کند و باید همچنان کار کند.

---

## ۱۰. کامپوننت‌ها (مشخصات Primitives)

همه در `packages/ui/src/components/`. هر کدام: حالت‌ها (default، hover، active، focus-visible، disabled، loading، error)، اندازه‌ها، و API ساده.

| کامپوننت | وضعیت فعلی | تغییر مورد نیاز |
|---|---|---|
| **Button** | 4 variant (primary/secondary/ghost/danger)، 3 size | variant `subtle` و `icon` اضافه؛ `secondary` بدون `shadow` قوی؛ `danger` فقط برای عملیات مخرب؛ spinner کوچک؛ اندازه‌ها روی `control-height` |
| **IconButton** | در RepositoryFolderList ad-hoc | primitive جدا با `aria-label` اجباری و ناحیهٔ کلیک ≥ 24 |
| **Input / Textarea** | - | ارتفاع ۳۲، `surface`، لبهٔ `border`، فوکوس با `shadow-focus`، آیکون ابتدایی/انتهایی، حالت error با متن کمکی |
| **Select / Dropdown** | `Dropdown.tsx` ۲۹۲ خط | پنل `glass-overlay`، آیتم ۲۸px، جداکننده، شورتکات نمایش‌داده‌شده با `Kbd`، کیبورد کامل (↑↓ Enter Esc Home End) |
| **ContextMenu** | `ContextMenu.tsx` | همان ظاهر Dropdown؛ باز شدن با موقعیت ماوس و ذخیرهٔ فوکوس |
| **Dialog** | `Dialog.tsx` | `glass-overlay`، `shadow-lg`، عرض ۴۸۰/۶۴۰/۸۰۰، فوکوس‌تله، Esc، بستن با کلیک بیرون (بجز عملیات مخرب) |
| **Tabs** | `Tabs.tsx` | نوار زیرین ۲px با حرکت `transform`، `role=tablist`، کیبورد ←→ |
| **Tooltip** | `Tooltip.tsx` | تأخیر ۴۰۰ms، `glass-overlay` کوچک، متن ۱۲px، نمایش شورتکات |
| **Table / List** | `Table.tsx` | ردیف ۲۸–۳۲، هدر `surface-subtle`، ستون‌های عددی `tabular-nums`، hover آرام، selection با `accent-soft` |
| **EmptyState** | `EmptyState.tsx` | آیکون `icon-xl` با رنگ `text-subtle`، عنوان، توضیح، یک CTA |
| **LoadingState / Skeleton** | `LoadingState.tsx` | skeleton جایگزین spinner در لیست‌ها؛ spinner فقط برای دکمه و عملیات کوتاه |
| **Toast / ActionFeedback** | `ActionFeedback.tsx` | `glass-overlay`، سه نوع (success/error/info)، دکمهٔ Retry، auto-dismiss ۴–۶ثانیه برای موفقیت، خطا بماند |
| **Kbd** | - | جدید؛ `radius-xs`، monospace، `surface-subtle` |
| **Badge / Pill** | پراکنده | جدید؛ سه tone (neutral/accent/success/warning/danger)، `text-caption`، `radius-full`، بدون شیشه |
| **Switch / Checkbox** | چک‌باکس سفارشی در درخت | سوئیچ ۳۶×۲۰؛ چک‌باکس ۱۴px با `radius-xs`، تیک سفید روی `accent` |
| **Progress** | `gm-op-bar` | نوار ۲px، `accent`، حالت indeterminate ملایم |
| **Avatar** | - | دایره/مربع با `radius-full`، fallback حروف اول با `accent-soft` |
| **Divider** | - | ۱px با `border` |

### Patterns (کامپوزیت‌های سطح اپ)
- **Panel:** هدر (`text-title-sm` + اکشن‌ها)، بدنه، فوتر اختیاری. سطح `surface` و `radius-lg`.
- **Toolbar:** ارتفاع `contextbar-height`، `glass-chrome` یا `surface-subtle`، گروه‌بندی با جداکنندهٔ ۱px.
- **ListRow:** ۲۸/۳۲px، آیکون + عنوان + متادیتا (`text-caption`) + اکشن hover-only (با نمایش برای فوکوس کیبورد هم).
- **SectionHeader:** `text-micro` uppercase یا `text-title-sm`.
- **StatusChip:** نشان وضعیت Git (clean/dirty/behind/conflict/idle) با نقطهٔ رنگی + متن. این الگو جایگزین کلاس‌های `gm-tree-status--*` می‌شود.
- **GlassCard (hero):** فقط یک‌بار در هر صفحه.

---

## ۱۱. شل برنامه و صفحات

### شل
```
┌──────────────────────────── TitleBar (40) ────────────────────────────┐
│ ▣ VORIX   [ repo ▾ · branch ▾ ]          [search ⌘K]   [theme] [ ⚙ ] │
├──────────────┬────────────────────────────────────────────────────────┤
│ Sidebar 248  │ ContextBar (40)  [Changes|History|Branches|…|GitHub]   │
│ (Repos tree, │────────────────────────────────────────────────────────│
│  nav, search)│                 Main content                           │
│              │                                                        │
│              │                                                        │
├──────────────┴────────────────────────────────────────────────────────┤
│ StatusBar (26): branch · ↑↓ · changes · account · notifications        │
└────────────────────────────────────────────────────────────────────────┘
```
- **TitleBar:** کروم شیشه‌ای کم‌ارتفاع؛ منطقهٔ `data-tauri-drag-region` برای کشیدن پنجره؛ فضای traffic light در macOS (padding-start) — نیاز به بررسی `titleBarStyle` در `tauri.conf` (تصمیم باز / تأیید لازم).
- **Sidebar:** سه بخش: جستجو/افزودن، درخت Repositories (گروه‌ها، پوشه‌ها)، ناوبری پایین (Home، Dashboard، Settings). حالت جمع‌شده (rail ۵۶px) با tooltip.
- **ContextBar:** تب‌های mode (changes/history/branches/remotes/tags/github) با آیکون + برچسب؛ در عرض کم فقط آیکون (با tooltip).
- **StatusBar:** `text-caption`، ارتفاع ۲۶، بدون شیشه قوی (`surface-subtle`).

### صفحات
| صفحه | هدف | الگوی چیدمان |
|---|---|---|
| **Welcome** | اولین اجرا و onboarding | یک ستون مرکزی، هیرو با Syne، سه گام با شماره، CTA اصلی |
| **Home** | نقطهٔ ورود روزانه | شبکه: «ادامه بده» (آخرین ریپو)، Recent، Favorites، Attention، فعالیت اخیر؛ حداکثر یک کارت شیشه‌ای |
| **Dashboard** | نمای کلی فعالیت | کارت‌های آماری کوچک + نمودار؛ نمودارها از `chart-*` |
| **Repository workspace** | کار اصلی | سه ستون قابل تغییر اندازه: فهرست فایل/تغییرات، دیف/محتوا، پنل commit/جزئیات (`ResizableColumns`) |
| **Settings** | تنظیمات | دو ستون: منوی سمت چپ (آیتم‌ها) + محتوا؛ آکاردئون‌ها باید با `grid-rows` باشند و یک‌شکل |
| **Overlays** | Palette، GlobalSearch، Notifications، Tour، OperationOverlay، UpdateBanner | همه `glass-overlay`؛ UpdateBanner به‌صورت نوار باریک بالای محتوا |

### صفحهٔ Repository (جزئیات)
- **Changes:** لیست فایل گروه‌بندی‌شده (staged/unstaged/untracked/conflict) با چک‌باکس؛ پنل دیف با نمای unified/split؛ فرم commit در پایین پنل سوم با دکمهٔ primary و `Kbd` (⌘↵).
- **History:** لیست commit با lane گرافیکی ساده (دو رنگ: accent و neon کم‌اشباع)؛ جزئیات commit در پنل سمت راست.
- **Branches / Remotes / Tags:** جدول با ستون‌های اصلی؛ اکشن‌ها در منوی `⋯` و hover.
- **GitHub (PR/CI/Issues):** کارت‌های وضعیت CI با `StatusChip`؛ لیست PR با avatar و برچسب.
- **حالت‌های خطا:** هر خطای Git با پیام انسانی + راه‌حل (از `lib/git-error-*`) در یک `Panel` با رنگ `danger-muted` نمایش داده شود، نه toast ساده.

---

## ۱۲. تجربهٔ کاربری (UX)

### کیبورد و فرمان‌ها
- **⌘K:** Command palette (حفظ شود، ظاهر شیشه‌ای مینیمال). **⌘P**: جستجوی ریپو. **⌘,**: تنظیمات. **⌘1–6**: تغییر mode. **⌘↵**: commit. **Esc**: بستن overlay.
- هر میان‌بر در منو با `Kbd` نمایش داده شود.
- فهرست میان‌برها باید یک‌جا (`lib/shortcuts.ts`، اگر وجود ندارد) تعریف شود و در Settings قابل دیدن باشد.

### بازخورد و وضعیت
- **Optimistic UI** برای عملیات سبک (stage/unstage، toggle favorite)؛ عملیات شبکه‌ای (fetch/pull/push) با `Progress` و غیرفعال‌سازی دکمه.
- **Undo** در صورت امکان (مثلاً unstage، حذف از لیست) با toast و دکمهٔ Undo.
- **عملیات مخرب** (discard، reset، force-like): دیالوگ تأیید با متن صریح و دکمهٔ `danger`؛ هیچ‌وقت کلیک بیرون تأیید نکند.
- **Empty states:** هر لیست خالی یک پیام مفید + اقدام پیشنهادی دارد (مثلاً «هیچ تغییری نیست» + «Fetch»).
- **Loading:** skeleton برای لیست‌ها؛ spinner فقط در دکمه. بدون صفحهٔ سفید.

### نوشتار (copy)
- کوتاه، فعل‌محور، بدون علامت تعجب. خطاها: «چه شد» + «چه کنید».
- تمام رشته‌ها از i18n. کلیدهای جدید در **هر ۷ زبان** اضافه شوند (نه فقط `en`).

### تراکم و تنظیمات
- تنظیم «تراکم» (فشرده / معمولی) با دو مقدار: فشرده = row 28، معمولی = row 32. (تصمیم باز؛ پیش‌فرض: معمولی.)

---

## ۱۳. دسترس‌پذیری (a11y)

- **کنتراست:** متن ≥ 4٫5:۱، متن بزرگ (≥ 18.66px bold یا ≥ 24px) ≥ 3:۱، غیرمتن (آیکون، مرز مؤثر، حلقهٔ فوکوس) ≥ 3:۱.
- **فوکوس:** همیشه قابل‌دیدن با `shadow-focus` (حلقهٔ ۲px آبی + فاصلهٔ ۲px). هیچ `outline: none` بدون جایگزین.
- **معنا:** وضعیت فقط با رنگ نمایش داده نشود (آیکون یا متن هم باشد).
- **ARIA:** `role`ها در Tabs، Dialog، Menu، Tree (`role=tree`، `treeitem`، `aria-expanded`)، Toast (`role=status`/`alert`)، و `aria-label` برای IconButton.
- **هدف کلیک:** حداقل 24×24 (WCAG 2.2 AA)؛ ترجیحاً 28.
- **forced-colors:** `@media (forced-colors: active)` برای شیشه و سایه: مرز و رنگ سیستم اعمال شود.
- **تست:** Playwright (موجود در پروژه) با axe یا بررسی ساده ARIA؛ کیبورد-only در مسیر اصلی.

---

## ۱۴. عملکرد

- **backdrop-filter** گران است. روی ردیف‌های لیست و جدول ممنوع. تعداد عناصر شیشه‌ای همزمان محدود (بخش ۵).
- **لیست‌های بلند** (درخت ریپوها با صدها آیتم، تاریخچهٔ commit) با virtualization (`@tanstack/react-virtual` اگر لازم شد؛ **وابستگی جدید، نیاز به تأیید**). در فاز اول فقط اندازه‌گیری شود.
- **فونت:** Syne و Vazirmatn فقط زمانی لود شوند که زبان/صفحه نیاز دارد (`font-display: swap` در fonts.css موجود است).
- **انیمیشن:** فقط transform/opacity؛ `will-change` فقط موقع انیمیشن فعال.
- **تم:** تغییر تم نباید re-render درخت را فعال کند؛ فقط `data-theme` عوض شود.
- **بودجه:** اولین نمایش (TTI) روی macOS کم‌تر از ۱ ثانیه روی M-series؛ اندازهٔ CSS بعد از بازسازی کاهش یابد (هدف: کاهش حداقل ۵۰٪ از `globals.css`).

---

## ۱۵. ساختار فایل‌ها (پیشنهادی)

| مسیر | تغییر |
|---|---|
| `packages/design-tokens/src/tokens.ts` | منبع اصلی؛ مقادیر جدید، نام‌گذاری یکنواخت، حذف ناسازگاری sidebar |
| `packages/design-tokens/src/tokens.css` | تولیدشده (یا هم‌گام‌شده با tokens.ts) |
| `packages/design-tokens/scripts/build-css.ts` | جدید (اختیاری) برای تولید CSS |
| `apps/desktop/src/styles/globals.css` | بازنویسی بخش‌های گلس، حرکت، تم؛ حذف کلاس‌های تکراری |
| `apps/desktop/src/styles/glass.css` | جدید: پنج کلاس شیشه‌ای مرحلهٔ ۵ |
| `apps/desktop/src/styles/fonts.css` | بدون تغییر ساختار؛ Syne محدود شود |
| `apps/desktop/index.html` | اسکریپت تم اولیه (بخش ۸) |
| `packages/ui/src/components/*` | بازنویسی primitives (بخش ۱۰) + فایل‌های جدید: `IconButton`, `Badge`, `Kbd`, `Switch`, `Skeleton`, `Toast` |
| `packages/ui/src/index.ts` | export کامپوننت‌های جدید |
| `apps/desktop/src/components/icons/` | جدید: آیکون‌ها (بخش ۶) |
| `apps/desktop/src/components/shell/*` | TitleBar، Sidebar، StatusBar، ContextBar بازطراحی |
| `apps/desktop/src/components/shell/RepositoryFolderList.tsx` (۱۶۳۴ خط) | ساده‌سازی به ترکیب primitives؛ شکستن به فایل‌های کوچک‌تر (TreeRow، TreeGroup، BulkBar) |
| `apps/desktop/src/screens/*` | Home، Dashboard، Welcome، Settings مطابق بخش ۱۱ |
| `apps/desktop/src/components/repository/workspace/*` | ChangesWorkspace، HistoryMode، BranchesMode و … با primitives جدید |
| `apps/desktop/src/i18n/locales/*.ts` | کلیدهای جدید در هر ۷ زبان |

> قاعدهٔ کار: تغییرات **فقط** در لایهٔ ظاهر و تعامل. هیچ منطق Git، IPC یا store تغییر نکند مگر برای خواندن جهت یا کلاس.

---

## ۱۶. فازهای اجرا (ترتیب اجباری)

هر فاز باید قبل از فاز بعد تأیید (verify) شود.

**فاز ۰ — ممیزی و قفل مرجع**
1. شمارش و فهرست کلاس‌های `gm-*` و `text-[Npx]` و hex داخل TSX → فایل `docs/ui-audit.md` (خروجی گزارشی، نه تغییر).
2. اسکرین‌شات مرجع از همه صفحه‌ها در هر دو تم (حالت قبل از تغییر) در `/scratchpad` برای مقایسه.
- *verify:* فهرست کامل و اسکرین‌شات‌ها موجودند.

**فاز ۱ — توکن و بنیاد**
1. مقادیر جدید `tokens.ts`؛ حل ناسازگاری ۲۴۸/۲۸۰؛ تولید یا هم‌گام‌سازی `tokens.css`.
2. `@theme` و `@custom-variant dark` در `globals.css`.
3. مقیاس فونت، فاصله، شعاع، سایه، حرکت.
4. اسکریپت تم اولیه در `index.html` و کلاس `theme-transition`.
- *verify:* `pnpm typecheck`، `pnpm test:unit` (شامل تست هم‌ارزی توکن‌ها)، `pnpm build`.

**فاز ۲ — آیکون و حرکت**
1. تصمیم lucide (بخش ۶) → پیاده‌سازی `components/icons`.
2. حذف انیمیشن بی‌نهایت aurora؛ یک بلوک reduced-motion.
- *verify:* build؛ بررسی بصری در هر دو تم.

**فاز ۳ — primitives**
1. بازنویسی Button، Input، Dialog، Dropdown، ContextMenu، Tabs، Tooltip، Table، EmptyState، LoadingState، Toast.
2. افزودن IconButton، Badge، Kbd، Switch، Skeleton، Progress.
3. تست واحد برای حالت‌ها و کیبورد (Vitest + Testing Library، الگوی `Button.test.tsx` موجود).
- *verify:* `pnpm test:unit` سبز؛ `pnpm lint` بدون خطای جدید.

**فاز ۴ — شل**
1. TitleBar، Sidebar (با rail)، ContextBar، StatusBar.
2. RTL در همهٔ این بخش‌ها (`dir=rtl` در fa/ar).
- *verify:* اسکرین‌شات fa و en در هر دو تم، بدون overflow.

**فاز ۵ — صفحات و overlayها**
1. Welcome، Home، Dashboard، Settings.
2. Repository workspace (Changes، History، Branches، Remotes، Tags، GitHub).
3. Palette، GlobalSearch، Notifications، Tour، OperationOverlay، UpdateBanner.
- *verify:* مرورگر (`pnpm web` یا `dev:web`) و اسکرین‌شات هر صفحه.

**فاز ۶ — QA کامل**
1. اسکریپت کنتراست روی همهٔ جفت‌های توکن (دو تم).
2. کیبورد-only در مسیرهای اصلی (open repo → change → stage → commit).
3. ۷ زبان: بررسی overflow با متن بلندترین زبان (de، fr).
4. reduced-motion و reduced-transparency.
5. Playwright e2e موجود (`pnpm test:e2e`) سبز.
- *verify:* گزارش خروجی هر بررسی؛ هر چیزی که اجرا نشد صریحاً گفته شود.

---

## ۱۷. معیارهای پذیرش

- [ ] هیچ رنگ خاکستری خنثی (chroma صفر) در توکن‌ها و کلاس‌ها باقی نیست.
- [ ] بنفش در سطح بزرگ نیست؛ آبی رنگ غالب UI است.
- [ ] هیچ `text-[9px]`، `text-[10px]`، `text-[11px]`، `text-[12px]` در کد نیست (به‌جای آن توکن‌های بخش ۴.۲).
- [ ] هیچ hex یا `rgba` مستقیم در TSX نیست.
- [ ] همهٔ آیکون‌ها از یک سبک و یک مجموعهٔ اندازه‌اند (بخش ۶).
- [ ] شیشه فقط روی کروم، overlay و یک کارت هیرو در هر صفحه است.
- [ ] هیچ انیمیشن بی‌نهایت غیر از spinner/skeleton وجود ندارد.
- [ ] `prefers-reduced-motion` و `prefers-reduced-transparency` پوشش داده شده‌اند.
- [ ] تم لایت و دارک: هر صفحه در هر دو تم بدون عنصر گم‌شده یا کنتراست ناکافی.
- [ ] جابه‌جایی تم بدون پرش و در ~۲۲۰ms.
- [ ] فارسی و عربی: چیدمان RTL کامل، آیکون‌های جهت‌دار آینه، بدون overflow.
- [ ] همهٔ کلیدهای i18n جدید در هر ۷ زبان حضور دارند.
- [ ] `pnpm typecheck`، `pnpm test:unit`، `pnpm build` سبز؛ `pnpm lint` بدون خطای جدید.
- [ ] هیچ منطق Git، IPC یا store تغییر نکرده است (مگر در صورت لزوم و گزارش‌شده).

---

## ۱۸. تصمیم‌های باز (کاربر باید تأیید کند)

| # | تصمیم | پیش‌فرض پیشنهادی | دلیل |
|---|---|---|---|
| ۱ | افزودن `lucide-react` | بله | آیکون یکدست، سبک، tree-shakable |
| ۲ | افزودن `motion` برای حرکت | خیر (فقط CSS در v1) | کم‌بار نگه‌داشتن حرکت |
| ۳ | افزودن virtualization برای لیست‌ها | فقط بعد از اندازه‌گیری | جلوگیری از وابستگی زودهنگام |
| ۴ | نگه‌داشتن Syne در UI روزمره | خیر (فقط Welcome/Home) | سبک‌تر و آرام‌تر |
| ۵ | تراکم پیش‌فرض | معمولی (row 32) | خوانایی |
| ۶ | تولید tokens.css از tokens.ts | بله | حذف دوگانگی |
| ۷ | گزینهٔ «کاهش حرکت» در Settings | پیروی از سیستم، بدون گزینهٔ جدید | کم‌ترین تغییر |
| ۸ | ساخت titlebar با منطقهٔ traffic light | بررسی `tauri.conf` و تأیید | رفتار macOS |

---

## ۱۹. ریسک‌ها و محدودیت‌ها

- **WKWebView:** بعضی ویژگی‌های CSS جدید (مثل `color-mix`، `@custom-variant`، `mask-composite`) در نسخه‌های قدیم‌تر macOS کار نمی‌کنند. باید fallback داشته باشند یا تست شوند. `color-mix` در tokens.css فعلاً استفاده شده است؛ این مورد در QA بررسی شود.
- **Vazirmatn و Inter:** ارتفاع خط متفاوت؛ بعد از تغییر line-height باید با اسکرین‌شات fa/en مقایسه شود.
- **بازنویسی بزرگ `RepositoryFolderList.tsx`:** ریسک رگرسیون بالا؛ باید با تست‌های موجود (`lib/*.test.ts`) و تست دستی درخت (گروه، پوشه، bulk، drag) پوشش داده شود.
- **این سند بدون اجرای برنامه نوشته شده:** مقادیر کنتراست پیشنهادی باید با اسکریپت تأیید شوند؛ عدد قطعی نیست.

---

## پیوست A: نگاشت سریع کلاس‌های قدیمی به جدید

| قدیم | جدید |
|---|---|
| `gm-glass` | `surface` (یا `glass-overlay` برای overlay) |
| `gm-glass-strong` | `glass-overlay` |
| `gm-glass-chip` | `glass-chip` |
| `gm-glass-chrome` | `glass-chrome` |
| `gm-liquid` | `glass-hero` (حداکثر یکی در صفحه) |
| `gm-aurora` | پس‌زمینهٔ ثابت با opacity کم |
| `gm-press` | `active:scale-[0.98]` محدود به Button |
| `text-[10px]` / `[11px]` | `text-caption` یا `text-micro` |
| `rounded-[var(--radius-md)]` | `rounded-md` (مپ‌شده به توکن) |
| `ml-*` / `pl-*` / `text-left` | `ms-*` / `ps-*` / `text-start` |
| `transition-all` | لیست صریح خواص (`transition-[background-color,color,transform]`) |
