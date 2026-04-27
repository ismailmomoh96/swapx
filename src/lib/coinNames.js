/**
 * Coin name localization utility.
 * Returns the display name for a coin code in the current language.
 * Tickers, API calls, and backend data are never affected.
 */

const RU_NAMES = {
  BTC:  'Биткоин',
  ETH:  'Эфириум',
  USDT: 'Тезер',
  LTC:  'Лайткоин',
  XRP:  'Рипл',
  TRX:  'Трон',
  BNB:  'Бинанс Коин',
  DOGE: 'Догикоин',
  SOL:  'Солана',
  ADA:  'Кардано',
};

/**
 * Returns the localized display name for a coin.
 * @param {string} code   - Coin ticker, e.g. "BTC"
 * @param {string} name   - Default English name from API
 * @param {string} lang   - Active language code, e.g. "ru"
 * @returns {string}
 */
export function getCoinName(code, name, lang) {
  if (lang === 'ru' && code) {
    const upper = code.toUpperCase();
    if (RU_NAMES[upper]) return RU_NAMES[upper];
  }
  return name || code || '';
}

/**
 * Returns the active language code from localStorage.
 * @returns {string}
 */
export function getActiveLang() {
  return localStorage.getItem('swapx_lang') || 'en';
}