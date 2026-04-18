import { useTranslation } from "react-i18next";
import "./LanguageSwitcher.css";

/**
 * Compact language toggle for switching between English and Traditional Chinese.
 *
 * Renders two buttons ("EN" and "中") as a radio group.
 * Active language is visually highlighted with the acid color.
 * Language selection is persisted to localStorage via i18next detection.
 */
export function LanguageSwitcher(): JSX.Element {
  const { i18n } = useTranslation();
  const isZh = i18n.language.startsWith("zh");

  return (
    <div className="language-switcher" role="radiogroup" aria-label="Language">
      <button
        className={`language-switcher__btn${!isZh ? " language-switcher__btn--active" : ""}`}
        role="radio"
        aria-checked={!isZh}
        onClick={() => void i18n.changeLanguage("en")}
      >
        EN
      </button>
      <button
        className={`language-switcher__btn${isZh ? " language-switcher__btn--active" : ""}`}
        role="radio"
        aria-checked={isZh}
        onClick={() => void i18n.changeLanguage("zh-TW")}
      >
        中
      </button>
    </div>
  );
}
