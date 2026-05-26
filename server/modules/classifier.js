/**
 * Модуль інтелектуальної класифікації рахунків.
 * Визначає три параметри:
 *   1. Категорію витрат (8 категорій)
 *   2. Рівень терміновості (overdue / urgent / planned / paid)
 *   3. Рівень ризику (high / medium / low)
 *
 * Класифікація базується на аналізі тексту рахунку,
 * результатів верифікації та реквізитів контрагента.
 */

/**
 * Словники ключових слів для класифікації за категоріями витрат.
 * Кожна категорія містить масив характерних слів та фраз.
 */
const CATEGORY_KEYWORDS = {
  'Оренда': [
    'оренда', 'орендна плата', 'rent', 'приміщення', 'офіс',
    'нерухомість', 'lease', 'площа', 'м²',
  ],
  'Комунальні послуги': [
    'електроенергія', 'водопостачання', 'газ', 'теплопостачання',
    'комунальні', 'водовідведення', 'utility', 'опалення', 'ЖКГ',
  ],
  "Зв'язок та Інтернет": [
    'інтернет', 'зв\'язок', 'телефон', 'мобільний', 'internet',
    'хостинг', 'домен', 'hosting', 'SIP', 'телекомунікац',
  ],
  'Закупівля товарів': [
    'товар', 'матеріал', 'канцелярія', 'обладнання', 'поставка',
    'закупівля', 'purchase', 'комплектуюч', 'запчастин',
  ],
  'Послуги': [
    'послуги', 'консультац', 'service', 'обслуговування', 'сервіс',
    'ремонт', 'maintenance', 'підтримка', 'аудит', 'юридичн',
  ],
  'Транспорт': [
    'транспорт', 'доставка', 'перевезення', 'логістика', 'delivery',
    'shipping', 'вантаж', 'пальне', 'бензин', 'паливо',
  ],
  'Реклама': [
    'реклама', 'маркетинг', 'advertising', 'промоція', 'PR',
    'SMM', 'таргет', 'банер', 'розміщення', 'campaign',
  ],
};

/**
 * Визначає категорію витрат на основі текстового аналізу.
 * Підраховує кількість збігів ключових слів для кожної категорії
 * та обирає категорію з найбільшою кількістю збігів.
 *
 * @param {string} text — текст рахунку (тема + тіло)
 * @returns {string} — назва категорії
 */
function classifyCategory(text) {
  const normalizedText = text.toLowerCase();
  let bestCategory = 'Інше';
  let maxScore = 0;

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    let score = 0;
    for (const keyword of keywords) {
      if (normalizedText.includes(keyword.toLowerCase())) {
        score++;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestCategory = category;
    }
  }

  return bestCategory;
}

/**
 * Визначає рівень терміновості оплати рахунку.
 * Алгоритм:
 *   - Якщо дата оплати минула → overdue (прострочений)
 *   - Якщо до дати оплати ≤ 3 дні → urgent (терміновий)
 *   - Якщо дата оплати в майбутньому → planned (плановий)
 *   - Якщо дата не вказана → planned (за замовчуванням)
 *
 * @param {Date|null} dueDate — крайній термін оплати
 * @returns {string} — рівень терміновості
 */
function classifyUrgency(dueDate) {
  if (!dueDate) return 'planned';

  const now = new Date();
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return 'overdue';
  if (diffDays <= 3) return 'urgent';
  return 'planned';
}

/**
 * Визначає рівень ризику рахунку.
 * Враховує:
 *   - Trust Score (результати верифікації відправника)
 *   - Наявність контрагента у whitelist
 *   - Суму рахунку (великі суми → вищий ризик)
 *
 * Пороги:
 *   - trustScore ≥ 70 і whitelist → low
 *   - trustScore ≥ 40 → medium
 *   - trustScore < 40 → high
 *   - Сума > 100 000 грн підвищує ризик на один рівень
 *
 * @param {Object} verification — результати верифікації
 * @param {number} amount — сума рахунку
 * @returns {string} — рівень ризику: high | medium | low
 */
function classifyRisk(verification, amount) {
  const { trustScore, whitelistMatch } = verification;
  let risk = 'medium';

  if (trustScore >= 70 && whitelistMatch) {
    risk = 'low';
  } else if (trustScore < 40) {
    risk = 'high';
  }

  // Великі суми підвищують ризик
  if (amount > 100000) {
    if (risk === 'low') risk = 'medium';
    else if (risk === 'medium') risk = 'high';
  }

  return risk;
}

/**
 * Виконує повну класифікацію рахунку.
 * @param {Object} invoiceData — розпарсені дані рахунку
 * @param {Object} verification — результати верифікації
 * @returns {Object} — { category, urgency, riskLevel }
 */
function classifyInvoice(invoiceData, verification) {
  const text = `${invoiceData.emailSubject} ${invoiceData.description} ${invoiceData.vendorName}`;

  return {
    category: classifyCategory(text),
    urgency: classifyUrgency(invoiceData.dueDate),
    riskLevel: classifyRisk(verification, invoiceData.amount),
  };
}

module.exports = { classifyInvoice, classifyCategory, classifyUrgency, classifyRisk };
