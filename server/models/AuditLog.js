/**
 * Модель аудит-логу (журнал подій).
 * Фіксує всі важливі операції в системі:
 * завантаження пошти, зміну статусів, детекцію,
 * дублікати, верифікацію, дії з контрагентами.
 */

const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  // Тип події
  action: {
    type: String,
    enum: [
      'mail_fetch',          // завантаження пошти
      'invoice_detected',    // лист визнано рахунком
      'invoice_skipped',     // лист пропущено (не рахунок)
      'invoice_duplicate',   // дублікат рахунку
      'invoice_created',     // рахунок збережено
      'invoice_status',      // зміна статусу рахунку
      'invoice_updated',     // оновлення даних рахунку
      'invoice_deleted',     // видалення рахунку
      'invoices_cleared',    // масове очищення рахунків
      'vendor_created',      // створення контрагента
      'vendor_updated',      // оновлення контрагента
      'vendor_deleted',      // видалення контрагента
      'settings_updated',    // зміна налаштувань
      'login',               // вхід у систему
      'logout',              // вихід із системи
      'user_created',        // створення користувача (адмін)
      'user_updated',        // оновлення користувача (адмін)
      'user_role_changed',   // зміна ролі користувача (адмін)
      'user_deleted',        // видалення користувача (адмін)
    ],
    required: true,
  },

  // Категорія для фільтрації
  category: {
    type: String,
    enum: ['mail', 'invoice', 'vendor', 'auth', 'system'],
    required: true,
  },

  // Короткий опис
  message: { type: String, required: true },

  // Додаткові дані (деталі операції)
  details: { type: mongoose.Schema.Types.Mixed, default: {} },

  // Пов'язаний об'єкт (якщо є)
  targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
  targetType: { type: String, enum: ['Invoice', 'Vendor', 'User', null], default: null },

  // Рівень важливості
  level: {
    type: String,
    enum: ['info', 'warning', 'error', 'success'],
    default: 'info',
  },

  // IP-адреса (для безпеки)
  ip: { type: String, default: '' },

}, {
  timestamps: true,
});

// Індекси для швидкого пошуку
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ userId: 1, category: 1 });
auditLogSchema.index({ userId: 1, action: 1 });

/**
 * Статичний метод для зручного створення запису.
 * @param {Object} params — параметри логу
 */
auditLogSchema.statics.log = async function (params) {
  try {
    return await this.create(params);
  } catch (err) {
    console.error('Помилка запису аудит-логу:', err.message);
  }
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
