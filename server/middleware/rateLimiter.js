/**
 * Middleware обмеження частоти запитів (Rate Limiting).
 * Захищає API від brute-force, DoS та зловживання ресурсами.
 * Використовує бібліотеку express-rate-limit.
 */

const rateLimit = require('express-rate-limit');

/**
 * Загальний обмежувач. Рахує ЛИШЕ запити, що змінюють дані (POST/PUT/DELETE);
 * звичайні читання (GET: дашборд, календар, список рахунків, перевірка сесії)
 * не обмежуються, тому нормальна навігація інтерфейсом не вичерпує ліміт і не
 * розлогінює користувача.
 */
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 хвилин
  max: 300,
  skip: (req) => req.method === 'GET',
  message: {
    success: false,
    message: 'Забагато запитів. Спробуйте через 15 хвилин.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Обмежувач аутентифікації — захист від brute-force на логін/реєстрацію.
 * Рахуються лише НЕВДАЛІ спроби (skipSuccessfulRequests) і лише POST-запити;
 * перевірки сесії GET /api/auth/me та успішні входи ліміт не вичерпують.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skipSuccessfulRequests: true,
  skip: (req) => req.method === 'GET',
  message: {
    success: false,
    message: 'Забагато спроб входу. Спробуйте через 15 хвилин.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Обмежувач завантаження пошти — 5 запитів за 5 хвилин (IMAP ресурсоємний).
 */
const mailLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    message: 'Забагато запитів на завантаження пошти. Зачекайте 5 хвилин.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { generalLimiter, authLimiter, mailLimiter };
