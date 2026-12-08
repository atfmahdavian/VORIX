import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import type { AppLocale } from "@gitmanager/shared-types";
import { ar } from "./locales/ar";
import { de } from "./locales/de";
import { en } from "./locales/en";
import { fa } from "./locales/fa";
import { fr } from "./locales/fr";
import { ko } from "./locales/ko";
import { zh } from "./locales/zh";

export const APP_LOCALES = ["en", "fa", "fr", "ar", "zh", "ko", "de"] as const satisfies readonly AppLocale[];

export const RTL_LOCALES = new Set<AppLocale>(["fa", "ar"]);

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return APP_LOCALES.includes(value as AppLocale);
}

export function localeDirection(locale: AppLocale): "ltr" | "rtl" {
  return RTL_LOCALES.has(locale) ? "rtl" : "ltr";
}

export function applyDocumentLocale(locale: AppLocale): void {
  if (typeof document === "undefined") return;
  const dir = localeDirection(locale);
  const lang = locale === "zh" ? "zh-CN" : locale;
  document.documentElement.lang = lang;
  document.documentElement.dir = dir;
  document.documentElement.dataset.locale = locale;
  document.body.dir = dir;
  document.body.lang = lang;
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fa: { translation: fa },
    fr: { translation: fr },
    ar: { translation: ar },
    zh: { translation: zh },
    ko: { translation: ko },
    de: { translation: de },
  },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18n.on("languageChanged", (lng) => {
  if (isAppLocale(lng)) applyDocumentLocale(lng);
});

export default i18n;
