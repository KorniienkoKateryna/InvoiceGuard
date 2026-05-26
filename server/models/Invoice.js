/**
 * Модель рахунку (інвойса).
 * Зберігає дані, вилучені з листа-рахунку:
 * суму, дату, реквізити, результати верифікації,
 * категорію витрат, терміновість та рівень ризику.
 */

const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  vendorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Vendor',
    default: null,
  },

  // Дані з email
  emailSubject: { type: String, default: '' },
  emailFrom: { type: String, required: true },
  emailDate: { type: Date },
  rawEmail: { type: String, default: '' },

  // Розпарсені дані рахунку
  amount: { type: Number, default: 0 },
  currency: { type: String, default: 'UAH' },
  dueDate: { type: Date },
  description: { type: String, default: '' },
  invoiceNumber: { type: String, default: '' },
  vendorName: { type: String, default: '' },
  vendorEdrpou: { type: String, default: '' },
  vendorIban: { type: String, default: '' },

  // Класифікація
  category: {
    type: String,
    enum: ['Оренда', 'Комунальні послуги', 'Зв\'язок та Інтернет', 'Закупівля товарів',
           'Послуги', 'Транспорт', 'Реклама', 'Інше'],
    default: 'Інше',
  },
  urgency: {
    type: String,
    enum: ['overdue', 'urgent', 'planned', 'paid'],
    default: 'planned',
  },
  riskLevel: {
    type: String,
    enum: ['high', 'medium', 'low'],
    default: 'medium',
  },

  // Результати верифікації відправника
  verification: {
    spf: { type: String, enum: ['pass', 'fail', 'softfail', 'neutral', 'none', 'error'], default: 'none' },
    dkim: { type: String, enum: ['pass', 'fail', 'none', 'error'], default: 'none' },
    dmarc: { type: String, enum: ['pass', 'fail', 'none', 'error'], default: 'none' },
    trustScore: { type: Number, default: 0, min: 0, max: 100 },
    whitelistMatch: { type: Boolean, default: false },
  },

  // Результати детекції (чи є лист рахунком)
  detection: {
    confidence: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    matchedKeywords: [{ type: String }],
    matchedPatterns: [{ type: String }],
  },

  // Статус обробки
  status: {
    type: String,
    enum: ['new', 'reviewed', 'approved', 'paid', 'rejected'],
    default: 'new',
  },

  // ─── Бізнес-логіка погодження / оплати ───
  createdVia: {
    type: String,
    enum: ['email', 'manual', 'seed', 'import'],
    default: 'email',
  },
  approvedBy: {
    id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, default: '' },
  },
  approvedAt: { type: Date, default: null },
  rejectedBy: {
    id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, default: '' },
  },
  rejectedAt: { type: Date, default: null },
  paidBy: {
    id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, default: '' },
  },
  paidAt: { type: Date, default: null },

  // Історія змін рахунку (хронологічний журнал дій)
  history: [{
    at: { type: Date, default: Date.now },
    action: { type: String, default: '' },
    byId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    byName: { type: String, default: '' },
    byRole: { type: String, default: '' },
    fromStatus: { type: String, default: '' },
    toStatus: { type: String, default: '' },
    note: { type: String, default: '' },
  }],

  receivedAt: { type: Date, default: Date.now },
}, {
  timestamps: true,
});

// Індекси для швидкого пошуку
invoiceSchema.index({ userId: 1, dueDate: 1 });
invoiceSchema.index({ userId: 1, status: 1 });
invoiceSchema.index({ userId: 1, category: 1 });

// Повнотекстовий індекс для пошуку
invoiceSchema.index({
  emailSubject: 'text',
  emailFrom: 'text',
  vendorName: 'text',
  description: 'text',
  invoiceNumber: 'text',
}, {
  weights: {
    vendorName: 10,
    invoiceNumber: 8,
    emailSubject: 5,
    emailFrom: 3,
    description: 1,
  },
  name: 'invoice_fulltext',
  default_language: 'none', // для коректної роботи з українською
});

// Автоматичний запис події створення у історію рахунку
invoiceSchema.pre('save', function (next) {
  if (this.isNew && (!this.history || this.history.length === 0)) {
    this.history = [{
      at: this.receivedAt || new Date(),
      action: 'created',
      byName: 'Система',
      byRole: 'system',
      toStatus: this.status,
      note: `Рахунок додано (джерело: ${this.createdVia})`,
    }];
  }
  next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);
