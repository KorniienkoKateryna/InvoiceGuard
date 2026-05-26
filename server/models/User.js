/**
 * Модель користувача системи.
 * Зберігає облікові дані, налаштування поштової скриньки (IMAP)
 * та роль користувача (admin / user).
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email є обов\'язковим полем'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: [true, 'Ім\'я є обов\'язковим полем'],
    trim: true,
  },
  role: {
    type: String,
    enum: ['admin', 'chief_accountant', 'accountant', 'user'],
    default: 'accountant',
  },
  mailSettings: {
    host: { type: String, default: '' },
    port: { type: Number, default: 993 },
    user: { type: String, default: '' },
    password: { type: String, default: '' }, // у продакшені — зашифрувати
    tls: { type: Boolean, default: true },
  },
}, {
  timestamps: true, // автоматично додає createdAt та updatedAt
});

/**
 * Метод хешування пароля перед збереженням.
 * Використовує bcrypt з salt rounds = 10.
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

/**
 * Метод порівняння пароля з хешем.
 * @param {string} candidatePassword — пароль, введений користувачем
 * @returns {boolean} — результат порівняння
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
