/**
 * Модуль інтелектуального розбору (парсингу) тексту листа-рахунку.
 * Використовує комбінацію регулярних виразів та NLP-евристик
 * для витягування структурованих даних із тексту інвойса:
 *   - суми та валюти
 *   - дати оплати
 *   - реквізитів контрагента (ЄДРПОУ, IBAN)
 *   - номера рахунку
 *   - опису призначення платежу
 */

/**
 * Витягує суму платежу з тексту.
 * Розпізнає формати: 1 234,56 грн / 1234.56 UAH / $500 тощо.
 * @param {string} text — текст листа
 * @returns {Object} — { amount: number, currency: string }
 */
function extractAmount(text) {
  // Шаблони для різних форматів суми
  const patterns = [
    // 12 345,67 грн / грн. / UAH
    /(?:сума|до\s*сплати|всього|разом|итого|total)\s*[:\-—]?\s*([\d\s]+[,.]?\d*)\s*(грн\.?|UAH|₴)/i,
    // Загальний шаблон із грн
    /([\d\s]+[,.]?\d*)\s*(грн\.?|UAH|₴)/i,
    // USD / EUR
    /(?:USD|EUR|\$|€)\s*([\d\s]+[,.]?\d*)/i,
    /([\d\s]+[,.]?\d*)\s*(USD|EUR)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      // Очищаємо число від пробілів, міняємо кому на крапку
      let amountStr = match[1].replace(/\s/g, '').replace(',', '.');
      const amount = parseFloat(amountStr);

      if (!isNaN(amount) && amount > 0) {
        let currency = 'UAH';
        const currencyStr = (match[2] || '').toLowerCase();
        if (currencyStr.includes('usd') || currencyStr.includes('$')) currency = 'USD';
        else if (currencyStr.includes('eur') || currencyStr.includes('€')) currency = 'EUR';

        return { amount, currency };
      }
    }
  }

  return { amount: 0, currency: 'UAH' };
}

/**
 * Витягує дату оплати (крайній термін) з тексту.
 * Розпізнає формати: ДД.ММ.РРРР, ДД/ММ/РРРР, «до 15 січня 2025».
 * @param {string} text — текст листа
 * @returns {Date|null} — дата оплати або null
 */
function extractDueDate(text) {
  // Формат ДД.ММ.РРРР або ДД/ММ/РРРР
  const datePatterns = [
    /(?:термін|оплат|до|сплатити|deadline)\s*[:\-—]?\s*(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/i,
    /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/,
  ];

  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      let day = parseInt(match[1]);
      let month = parseInt(match[2]) - 1;
      let year = parseInt(match[3]);
      if (year < 100) year += 2000;

      const date = new Date(year, month, day);
      if (!isNaN(date.getTime()) && date > new Date('2020-01-01')) {
        return date;
      }
    }
  }

  // Місяці прописом (українською)
  const monthNames = {
    'січня': 0, 'лютого': 1, 'березня': 2, 'квітня': 3,
    'травня': 4, 'червня': 5, 'липня': 6, 'серпня': 7,
    'вересня': 8, 'жовтня': 9, 'листопада': 10, 'грудня': 11,
  };

  const textDatePattern = /(\d{1,2})\s+(січня|лютого|березня|квітня|травня|червня|липня|серпня|вересня|жовтня|листопада|грудня)\s+(\d{4})/i;
  const textMatch = text.match(textDatePattern);
  if (textMatch) {
    const day = parseInt(textMatch[1]);
    const month = monthNames[textMatch[2].toLowerCase()];
    const year = parseInt(textMatch[3]);
    if (month !== undefined) {
      return new Date(year, month, day);
    }
  }

  return null;
}

/**
 * Витягує код ЄДРПОУ контрагента (8 цифр).
 * ЄДРПОУ — Єдиний державний реєстр підприємств та організацій України.
 * @param {string} text — текст листа
 * @returns {string} — код ЄДРПОУ або порожній рядок
 */
function extractEdrpou(text) {
  const patterns = [
    /(?:ЄДРПОУ|ЕДРПОУ|EDRPOU|код)\s*[:\-—]?\s*(\d{8})/i,
    /(?:ідентифікаційний\s*код)\s*[:\-—]?\s*(\d{8})/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }

  return '';
}

/**
 * Витягує IBAN-рахунок (формат UA + 27 цифр).
 * IBAN — міжнародний номер банківського рахунку (ISO 13616).
 * @param {string} text — текст листа
 * @returns {string} — IBAN або порожній рядок
 */
function extractIBAN(text) {
  const match = text.match(/UA\d{27}/);
  return match ? match[0] : '';
}

/**
 * Витягує номер рахунку/інвойса з тексту.
 * @param {string} text — текст листа
 * @returns {string} — номер рахунку або порожній рядок
 */
function extractInvoiceNumber(text) {
  const patterns = [
    /(?:рахун(?:ок|ку)|інвойс|invoice|рах\.?|№)\s*[:\-—#]?\s*([A-Za-zА-Яа-яІіЇїЄєҐґ0-9\-/]+\d+)/i,
    /(?:№)\s*([A-Za-z0-9\-/]+)/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].trim();
  }

  return '';
}

/**
 * Витягує назву контрагента (постачальника) з тексту.
 * @param {string} text — текст листа
 * @returns {string} — назва або порожній рядок
 */
function extractVendorName(text) {
  const patterns = [
    /(?:постачальник|отримувач|від|from|компанія|підприємство)\s*[:\-—]?\s*[«"]?([А-ЯA-Z][А-Яа-яІіЇїЄєҐґA-Za-z\s"'«»\-\.]{2,60})/i,
    /(?:ТОВ|ТзОВ|ПП|ФОП|ПАТ|ПрАТ)\s+[«"]?([А-Яа-яІіЇїЄєҐґA-Za-z\s\-\.]{2,50})/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      let name = match[0].trim();
      // Обмежуємо довжину
      if (name.length > 80) name = name.substring(0, 80);
      return name;
    }
  }

  return '';
}

/**
 * Витягує призначення платежу (опис).
 * @param {string} text — текст листа
 * @returns {string} — опис призначення або порожній рядок
 */
function extractDescription(text) {
  const patterns = [
    /(?:призначення|за\s+послуги|опис|description|предмет)\s*[:\-—]?\s*(.{10,200})/i,
    /(?:оплата\s+за)\s+(.{5,150})/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].trim().replace(/\s+/g, ' ');
  }

  return '';
}

/**
 * Виконує повний розбір тексту листа-рахунку.
 * Послідовно застосовує всі функції витягування
 * та повертає структурований об'єкт даних.
 *
 * @param {Object} email — розпарсений лист
 * @returns {Object} — структуровані дані рахунку
 */
function parseInvoice(email) {
  const text = `${email.subject || ''}\n${email.text || ''}\n${email.attachmentsText || ''}`;

  const { amount, currency } = extractAmount(text);
  const dueDate = extractDueDate(text);
  const edrpou = extractEdrpou(text);
  const iban = extractIBAN(text);
  const invoiceNumber = extractInvoiceNumber(text);
  const vendorName = extractVendorName(text);
  const description = extractDescription(text);

  return {
    emailSubject: email.subject || '',
    emailFrom: email.from || '',
    emailDate: email.date || new Date(),
    rawEmail: text.substring(0, 5000), // зберігаємо перші 5000 символів
    amount,
    currency,
    dueDate,
    description,
    invoiceNumber,
    vendorName,
    vendorEdrpou: edrpou,
    vendorIban: iban,
  };
}

module.exports = { parseInvoice, extractAmount, extractDueDate, extractEdrpou, extractIBAN };
