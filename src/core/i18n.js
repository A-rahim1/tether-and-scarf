import en from '../content/en.js';
import bn from '../content/bn.js';

export const MESSAGES = { en, bn };

export function createI18n(initialLanguage, doc = globalThis.document) {
  let language;
  let formatter;
  let timeFormatter;

  function setLanguage(value) {
    language = value === 'en' ? 'en' : 'bn';
    formatter = new Intl.NumberFormat(language);
    timeFormatter = new Intl.NumberFormat(language, { minimumIntegerDigits: 2 });
    if (doc) {
      doc.documentElement.lang = language;
      doc.title = MESSAGES[language].title;
    }
  }

  function t(key, vars = {}) {
    return (MESSAGES[language][key] ?? en[key] ?? key).replace(/\{(\w+)\}/g, (_, id) => {
      const value = vars[id];
      return typeof value === 'number' ? formatter.format(value) : value ?? '';
    });
  }

  setLanguage(initialLanguage);
  return {
    t, setLanguage,
    get language() { return language; },
    number: (value) => formatter.format(value),
    time: (seconds) => `${formatter.format(Math.floor(seconds / 60))}:${timeFormatter.format(seconds % 60)}`,
  };
}
