/**
 * Модель контрагента (постачальника).
 * Зберігає реквізити компанії-контрагента та whitelist email-доменів
 * для верифікації відправників листів-рахунків.
 */

const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Назва контрагента є обов\'язковою'],
    trim: true,
  },
  edrpou: {
    type: String,
    trim: true,
    validate: {
      validator: function (v) {
        return !v || /^\d{8}$/.test(v);
      },
      message: 'Код ЄДРПОУ має містити 8 цифр',
    },
  },
  iban: {
    type: String,
    trim: true,
    validate: {
      validator: function (v) {
        return !v || /^UA\d{27}$/.test(v);
      },
      message: 'IBAN має відповідати формату UA + 27 цифр',
    },
  },
  emailDomains: {
    type: [String],
    default: [],
  },
  trusted: {
    type: Boolean,
    default: false,
  },
  category: {
    type: String,
    default: 'Інше',
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('Vendor', vendorSchema);
