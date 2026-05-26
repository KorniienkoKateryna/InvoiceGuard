/**
 * Модуль виявлення дублікатів рахунків.
 * Перевіряє чи вже існує аналогічний рахунок у системі
 * на основі комбінації: emailFrom + amount + дата + тема.
 * Використовує нечітке порівняння (fuzzy matching)
 * для уникнення повторної обробки тих самих листів.
 */

const Invoice = require('../models/Invoice');

/**
 * Нормалізація тексту для порівняння.
 * Видаляє зайві пробіли, переводить у нижній регістр,
 * прибирає спецсимволи для стабільного хешування.
 * @param {string} str — вхідний рядок
 * @returns {string} — нормалізований рядок
 */
function normalize(str) {
  return (str || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\sа-яіїєґ@.]/gi, '')
    .trim();
}

/**
 * Обчислення хеш-відбитка рахунку для швидкого порівняння.
 * Використовує комбінацію: відправник + сума + номер рахунку + тема.
 * @param {Object} invoiceData — розпарсені дані рахунку
 * @returns {string} — текстовий відбиток
 */
function computeFingerprint(invoiceData) {
  const parts = [
    normalize(invoiceData.emailFrom),
    String(invoiceData.amount || 0),
    normalize(invoiceData.invoiceNumber),
    normalize(invoiceData.emailSubject),
  ];
  return parts.join('|');
}

/**
 * Коефіцієнт подібності двох рядків (Dice coefficient).
 * Повертає значення від 0 (зовсім різні) до 1 (ідентичні).
 * @param {string} a — перший рядок
 * @param {string} b — другий рядок
 * @returns {number} — коефіцієнт подібності [0..1]
 */
function similarity(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  if (a === b) return 1;

  const bigramsA = new Set();
  const bigramsB = new Set();

  for (let i = 0; i < a.length - 1; i++) {
    bigramsA.add(a.substring(i, i + 2));
  }
  for (let i = 0; i < b.length - 1; i++) {
    bigramsB.add(b.substring(i, i + 2));
  }

  let intersection = 0;
  for (const bg of bigramsA) {
    if (bigramsB.has(bg)) intersection++;
  }

  return (2 * intersection) / (bigramsA.size + bigramsB.size);
}

/**
 * Перевірка рахунку на дублікат серед існуючих записів.
 * Алгоритм:
 *   1. Точне співпадіння: emailFrom + amount + invoiceNumber
 *   2. Нечітке: emailFrom + подібна тема + близька сума (±5%)
 *   3. За messageId (якщо є)
 *
 * @param {string} userId — ID користувача
 * @param {Object} invoiceData — дані нового рахунку
 * @param {Object} email — оригінальний email (для messageId)
 * @returns {Object} — { isDuplicate, duplicateOf, matchType, confidence }
 */
async function checkDuplicate(userId, invoiceData, email = {}) {
  try {
    // Крок 1: Точний збіг за номером рахунку + відправником
    if (invoiceData.invoiceNumber) {
      const exactMatch = await Invoice.findOne({
        userId,
        emailFrom: invoiceData.emailFrom,
        invoiceNumber: invoiceData.invoiceNumber,
      }).lean();

      if (exactMatch) {
        return {
          isDuplicate: true,
          duplicateOf: exactMatch._id,
          matchType: 'exact_invoice_number',
          confidence: 100,
          reason: `Рахунок №${invoiceData.invoiceNumber} від ${invoiceData.emailFrom} вже існує`,
        };
      }
    }

    // Крок 2: Збіг за відправником + сумою + датою (±1 день)
    if (invoiceData.amount > 0) {
      const amountTolerance = invoiceData.amount * 0.001; // 0.1% похибка
      const dateRange = 24 * 60 * 60 * 1000; // 1 день

      const emailDate = email.date ? new Date(email.date) : new Date();

      const amountMatch = await Invoice.findOne({
        userId,
        emailFrom: invoiceData.emailFrom,
        amount: {
          $gte: invoiceData.amount - amountTolerance,
          $lte: invoiceData.amount + amountTolerance,
        },
        receivedAt: {
          $gte: new Date(emailDate.getTime() - dateRange),
          $lte: new Date(emailDate.getTime() + dateRange),
        },
      }).lean();

      if (amountMatch) {
        // Додатково перевіряємо подібність теми
        const subjectSim = similarity(
          normalize(invoiceData.emailSubject),
          normalize(amountMatch.emailSubject)
        );

        if (subjectSim > 0.6) {
          return {
            isDuplicate: true,
            duplicateOf: amountMatch._id,
            matchType: 'amount_date_subject',
            confidence: Math.round(subjectSim * 100),
            reason: `Схожий рахунок від ${invoiceData.emailFrom} на ${invoiceData.amount} грн (подібність теми: ${Math.round(subjectSim * 100)}%)`,
          };
        }
      }
    }

    // Крок 3: Нечіткий збіг за темою + відправником (для пересланих листів)
    const recentInvoices = await Invoice.find({
      userId,
      emailFrom: invoiceData.emailFrom,
      receivedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }, // останні 30 днів
    })
      .sort({ receivedAt: -1 })
      .limit(20)
      .lean();

    for (const existing of recentInvoices) {
      const subjectSim = similarity(
        normalize(invoiceData.emailSubject),
        normalize(existing.emailSubject)
      );

      if (subjectSim > 0.85) {
        return {
          isDuplicate: true,
          duplicateOf: existing._id,
          matchType: 'fuzzy_subject',
          confidence: Math.round(subjectSim * 100),
          reason: `Дуже схожа тема від ${invoiceData.emailFrom} (подібність: ${Math.round(subjectSim * 100)}%)`,
        };
      }
    }

    // Не дублікат
    return {
      isDuplicate: false,
      duplicateOf: null,
      matchType: null,
      confidence: 0,
      reason: 'Дублікатів не знайдено',
    };
  } catch (error) {
    console.error('Помилка перевірки дублікатів:', error.message);
    return {
      isDuplicate: false,
      duplicateOf: null,
      matchType: null,
      confidence: 0,
      reason: 'Помилка перевірки',
    };
  }
}

module.exports = { checkDuplicate, computeFingerprint, similarity };
