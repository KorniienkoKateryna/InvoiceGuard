/**
 * Головний файл серверного додатку.
 * Ініціалізує Express-сервер, підключає middleware,
 * маршрути та з'єднання з MongoDB.
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const passport = require('passport');
const path = require('path');
const morgan = require('morgan');

const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { generalLimiter, authLimiter, mailLimiter } = require('./middleware/rateLimiter');
require('./config/passport');

const app = express();
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/invoiceguard';

// Підключення до бази даних
connectDB();

// ─── Middleware ───────────────────────────────────────────
app.set('trust proxy', 1); // довіряємо nginx proxy

// CORS — дозволяємо запити з клієнта
const allowedOrigins = [
  'http://localhost:3000',
  'http://localhost:80',
  'http://localhost',
];
app.use(cors({
  origin: function (origin, callback) {
    // Дозволяємо запити без origin (same-origin, curl, мобільні)
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(null, false);
  },
  credentials: true,
}));

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// HTTP-логування через Morgan → Winston
app.use(morgan('short', {
  stream: { write: (msg) => logger.info(msg.trim()) },
}));

// Rate limiting — загальне обмеження
app.use('/api/', generalLimiter);

// Сесії з MongoDB Store (зберігаються в БД, не в пам'яті)
app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-key',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({
    mongoUrl: MONGODB_URI,
    collectionName: 'sessions',
    ttl: 24 * 60 * 60, // 24 години
  }),
  cookie: {
    maxAge: 24 * 60 * 60 * 1000, // 24 години
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
  },
}));

// Passport.js — аутентифікація
app.use(passport.initialize());
app.use(passport.session());

// ─── Маршрути API ────────────────────────────────────────
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/vendors', require('./routes/vendors'));
app.use('/api/mail', mailLimiter, require('./routes/mail'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/audit', require('./routes/audit'));
app.use('/api/users', require('./routes/users'));

// ─── Статичні файли (production) ─────────────────────────
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../client/build')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/build', 'index.html'));
  });
}

// ─── Обробка помилок ─────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Серверна помилка', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
  });
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Внутрішня помилка сервера',
  });
});

// ─── Запобіжники рівня процесу ───────────────────────────
// Гарантують, що будь-яка непередбачена асинхронна помилка
// (наприклад, таймаут IMAP-сокета) не завершить аварійно сервер.
process.on('unhandledRejection', (reason) => {
  logger.error('Необроблене відхилення промісу', { reason: reason && reason.message ? reason.message : String(reason) });
});
process.on('uncaughtException', (err) => {
  logger.error('Необроблене виключення (сервер продовжує роботу)', { message: err.message, stack: err.stack });
});

// ─── Запуск сервера ──────────────────────────────────────
app.listen(PORT, () => {
  logger.info(`Сервер запущено на порті ${PORT}`);
  logger.info(`Режим: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`MongoDB: ${MONGODB_URI}`);
});

module.exports = app;
