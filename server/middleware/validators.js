/**
 * Middleware валідації вхідних даних.
 * Використовує express-validator для перевірки запитів
 * на маршрутах аутентифікації та управління рахунками.
 *
 * Забезпечує:
 *   — захист від SQL/NoSQL ін'єкцій
 *   — перевірку формату даних (email, довжина паролів)
 *   — санітизацію введених даних
 */

const { body, param, query, validationResult } = require('express-validator');

/**
 * Обробник результатів валідації.
 * Повертає 400 з переліком помилок, якщо валідація провалилася.
 */
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Помилка валідації даних',
      errors: errors.array().map(e => ({
        field: e.path,
        message: e.msg,
      })),
    });
  }
  next();
};

// ─── Валідація реєстрації ───
const validateRegister = [
  body('email')
    .isEmail().withMessage('Невалідний формат email')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 }).withMessage('Пароль повинен бути не менше 6 символів')
    .isLength({ max: 128 }).withMessage('Пароль занадто довгий'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Ім\'я повинно бути від 2 до 100 символів')
    .escape(),
  handleValidation,
];

// ─── Валідація входу ───
const validateLogin = [
  body('email')
    .isEmail().withMessage('Невалідний формат email')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Пароль є обов\'язковим'),
  handleValidation,
];

// ─── Валідація налаштувань пошти ───
const validateMailSettings = [
  body('host')
    .trim()
    .notEmpty().withMessage('Хост IMAP є обов\'язковим')
    .isLength({ max: 255 }),
  body('port')
    .isInt({ min: 1, max: 65535 }).withMessage('Порт повинен бути від 1 до 65535'),
  body('user')
    .trim()
    .notEmpty().withMessage('Email для IMAP є обов\'язковим'),
  body('password')
    .notEmpty().withMessage('Пароль IMAP є обов\'язковим'),
  handleValidation,
];

// ─── Валідація зміни статусу рахунку ───
const validateStatusUpdate = [
  param('id')
    .isMongoId().withMessage('Невалідний ID рахунку'),
  body('status')
    .isIn(['new', 'reviewed', 'approved', 'paid', 'rejected'])
    .withMessage('Невалідний статус'),
  handleValidation,
];

// ─── Валідація ID параметра ───
const validateMongoId = [
  param('id')
    .isMongoId().withMessage('Невалідний ID'),
  handleValidation,
];

module.exports = {
  validateRegister,
  validateLogin,
  validateMailSettings,
  validateStatusUpdate,
  validateMongoId,
  handleValidation,
};
