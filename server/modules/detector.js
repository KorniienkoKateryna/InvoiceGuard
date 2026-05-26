/**
 * Модуль інтелектуального виявлення листів-рахунків.
 * Визначає ймовірність того, що вхідний лист є рахунком
 * на основі аналізу тексту, заголовків та структури.
 *
 * Використовує бальну систему (scoring):
 *   - ключові слова рахунків/інвойсів
 *   - наявність фінансових реквізитів (IBAN, ЄДРПОУ, суми)
 *   - характерні фрази (оплата, до сплати, рахунок)
 *   - заголовки листа (subject)
 *
 * Поріг: >= 3 балів → лист класифікується як рахунок.
 */

/**
 * Ключові слова, характерні для листів-рахунків.
 * Ваги: 2 — високий індикатор, 1 — середній.
 */
const INVOICE_KEYWORDS = [
  // Українські (вага 2)
  { word: 'рахунок', weight: 2 },
  { word: 'рахунок-фактура', weight: 3 },
  { word: 'інвойс', weight: 3 },
  { word: 'до сплати', weight: 3 },
  { word: 'оплатити', weight: 2 },
  { word: 'оплата за', weight: 2 },
  { word: 'рахунок на оплату', weight: 3 },
  { word: 'акт виконаних робіт', weight: 2 },
  { word: 'рахунок №', weight: 3 },
  { word: 'рах.', weight: 2 },
  { word: 'сума до сплати', weight: 3 },
  { word: 'термін оплати', weight: 2 },
  { word: 'призначення платежу', weight: 2 },
  { word: 'прошу оплатити', weight: 3 },
  { word: 'просимо оплатити', weight: 3 },
  { word: 'банківські реквізити', weight: 2 },
  { word: 'платіжне доручення', weight: 2 },

  // Англійські (вага 2)
  { word: 'invoice', weight: 2 },
  { word: 'payment due', weight: 2 },
  { word: 'amount due', weight: 2 },
  { word: 'bill', weight: 1 },
  { word: 'payment request', weight: 2 },
  { word: 'remittance', weight: 2 },
  { word: 'balance due', weight: 2 },
  { word: 'pay now', weight: 1 },
  { word: 'total amount', weight: 2 },
  { word: 'please pay', weight: 2 },

  // Загальні фінансові (вага 1)
  { word: 'грн', weight: 1 },
  { word: 'uah', weight: 1 },
  { word: 'usd', weight: 1 },
  { word: 'eur', weight: 1 },
];

/**
 * Регулярні вирази для виявлення фінансових реквізитів.
 * Наявність реквізитів — сильний індикатор рахунку.
 */
const FINANCIAL_PATTERNS = [
  { pattern: /UA\d{27}/, weight: 3, name: 'IBAN' },
  { pattern: /ЄДРПОУ\s*[:\-]?\s*\d{8}/i, weight: 2, name: 'EDRPOU' },
  { pattern: /ЕДРПОУ\s*[:\-]?\s*\d{8}/i, weight: 2, name: 'EDRPOU' },
  { pattern: /ІПН\s*[:\-]?\s*\d{10,12}/i, weight: 2, name: 'IPN' },
  { pattern: /р\/р\s*[:\-]?\s*\d+/i, weight: 2, name: 'Account' },
  { pattern: /МФО\s*[:\-]?\s*\d{6}/i, weight: 2, name: 'MFO' },
  { pattern: /(?:рахунок|invoice|inv|рах)\s*[#№\-:]\s*[\w\-]+/i, weight: 2, name: 'InvoiceNumber' },
  { pattern: /(?:сума|amount|total|разом|всього)\s*[:\-]?\s*[\d\s]+[,.]?\d*\s*(?:грн|UAH|USD|EUR|₴|\$|€)/i, weight: 3, name: 'Amount' },
];

/**
 * Слова-антиіндикатори — знижують ймовірність того, що лист є рахунком.
 * Характерні для розсилок, соцмереж, новин тощо.
 */
const ANTI_KEYWORDS = [
  { word: 'unsubscribe', weight: -1 },
  { word: 'відписатися', weight: -1 },
  { word: 'newsletter', weight: -2 },
  { word: 'розсилка', weight: -2 },
  { word: 'підписка на новини', weight: -2 },
  { word: 'your feed', weight: -2 },
  { word: 'social update', weight: -2 },
  { word: 'new follower', weight: -2 },
  { word: 'liked your', weight: -2 },
  { word: 'commented on', weight: -1 },
  { word: 'reset password', weight: -2 },
  { word: 'скинути пароль', weight: -2 },
  { word: 'verify your email', weight: -2 },
  { word: 'підтвердіть email', weight: -2 },
  { word: 'promotional', weight: -2 },
  { word: 'promo code', weight: -1 },
  { word: 'промокод', weight: -1 },
  { word: 'знижка %', weight: -1 },
  { word: 'noreply', weight: -1 },
  { word: 'no-reply', weight: -1 },
  { word: 'donotreply', weight: -1 },
];

/**
 * Аналізує лист і визначає, чи є він рахунком.
 *
 * Алгоритм:
 *   1. Об'єднує тему та тіло листа
 *   2. Перевіряє наявність ключових слів рахунків (+бали)
 *   3. Перевіряє фінансові реквізити (+бали)
 *   4. Перевіряє антиіндикатори (-бали)
 *   5. Визначає результат за порогом
 *
 * @param {Object} email — розпарсений лист (subject, text, from)
 * @returns {Object} — { isInvoice, confidence, score, details }
 */
function detectInvoice(email) {
  const subject = (email.subject || '').toLowerCase();
  const body = (email.text || '').toLowerCase();
  const attachText = (email.attachmentsText || '').toLowerCase();
  const from = (email.from || '').toLowerCase();
  const fullText = `${subject}\n${body}\n${attachText}`;

  let score = 0;
  const matchedKeywords = [];
  const matchedPatterns = [];

  // 1. Перевіряємо ключові слова рахунків
  for (const { word, weight } of INVOICE_KEYWORDS) {
    if (fullText.includes(word.toLowerCase())) {
      score += weight;
      matchedKeywords.push(word);
    }
  }

  // 2. Перевіряємо фінансові реквізити (regex)
  for (const { pattern, weight, name } of FINANCIAL_PATTERNS) {
    if (pattern.test(fullText) || pattern.test(subject)) {
      score += weight;
      matchedPatterns.push(name);
    }
  }

  // 3. Перевіряємо антиіндикатори
  for (const { word, weight } of ANTI_KEYWORDS) {
    if (fullText.includes(word.toLowerCase()) || from.includes(word.toLowerCase())) {
      score += weight; // weight вже від'ємний
    }
  }

  // 4. Бонус за тему листа з ключовими словами
  if (/рахунок|invoice|inv[-\s]?\d|оплат/i.test(subject)) {
    score += 2;
  }

  // 4.5. Бонус за PDF-вкладення з назвою рахунку
  if (email.hasInvoiceAttachment) {
    score += 3;
    matchedPatterns.push('InvoiceAttachment');
  }
  // Бонус за будь-яке PDF-вкладення + фінансові реквізити в ньому
  if (attachText && attachText.length > 50) {
    score += 1;
    matchedPatterns.push('AttachmentContent');
  }

  // 5. Визначаємо результат
  const isInvoice = score >= 3;
  const confidence = Math.min(Math.max(Math.round(score / 10 * 100), 0), 100);

  return {
    isInvoice,
    confidence,
    score,
    matchedKeywords,
    matchedPatterns,
    reason: isInvoice
      ? `Виявлено ознаки рахунку (score: ${score})`
      : `Лист не схожий на рахунок (score: ${score})`,
  };
}

module.exports = { detectInvoice };
