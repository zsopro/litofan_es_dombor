/**
 * JSON-alapú többnyelvűsítő modul (i18n)
 * Betölti a kiválasztott nyelvi fájlt (pl. locales/hu.json), és frissíti a [data-i18n] elemeket.
 */
export class I18nManager {
  constructor(defaultLang = "hu", fallbackLang = "hu") {
    this.defaultLang = defaultLang;
    this.fallbackLang = fallbackLang;
    this.currentLang = localStorage.getItem("app_lang") || defaultLang;
    this.dictionaries = {};
  }

  async loadLanguage(lang) {
    if (!this.dictionaries[lang]) {
      const response = await fetch(`./locales/${lang}.json`);
      if (!response.ok) {
        throw new Error(`Nyelvi fájl nem tölthető be: ${lang}`);
      }
      this.dictionaries[lang] = await response.json();
    }
    this.currentLang = lang;
    localStorage.setItem("app_lang", lang);
    this.applyTranslations();
  }

  t(key) {
    const dict = this.dictionaries[this.currentLang] || {};
    const fallback = this.dictionaries[this.fallbackLang] || {};
    return dict[key] ?? fallback[key] ?? key;
  }

  applyTranslations(root = document) {
    root.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = this.t(key);
    });
    root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", this.t(key));
    });
  }
}