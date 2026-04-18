import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "../i18n/en.json";
import zhTW from "../i18n/zh-TW.json";

/**
 * Initialize i18n for test environment.
 * Uses English translations so existing test assertions
 * (e.g., screen.getByText("No Teams Yet")) continue to pass.
 *
 * Includes LanguageDetector with localStorage caching so
 * language persistence tests work correctly.
 *
 * Import this file at the top of any component test that renders
 * components using useTranslation().
 */
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    lng: "en",
    fallbackLng: "en",
    supportedLngs: ["en", "zh-TW"],
    resources: {
      en: { translation: en },
      "zh-TW": { translation: zhTW },
    },
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["localStorage"],
      lookupLocalStorage: "i18n-lang",
      caches: ["localStorage"],
    },
  });

export default i18n;
