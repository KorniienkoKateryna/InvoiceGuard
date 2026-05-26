/**
 * Утиліта логування на основі бібліотеки Winston.
 * Записує логи у файли та виводить у консоль.
 *
 * Рівні логів:
 *   error — критичні помилки
 *   warn  — попередження
 *   info  — інформаційні повідомлення
 *   debug — дебаг (тільки в development)
 *
 * Файли логів:
 *   logs/error.log  — тільки помилки
 *   logs/combined.log — всі логи
 */

const winston = require('winston');
const path = require('path');

const logDir = path.join(__dirname, '..', 'logs');

const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'invoiceguard' },
  transports: [
    // Помилки — окремий файл
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5 MB
      maxFiles: 5,
    }),
    // Усі логи
    new winston.transports.File({
      filename: path.join(logDir, 'combined.log'),
      maxsize: 5242880, // 5 MB
      maxFiles: 5,
    }),
  ],
});

// У development — також виводимо у консоль
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length > 1
          ? ` ${JSON.stringify(meta)}`
          : '';
        return `${timestamp} [${level}]: ${message}${metaStr}`;
      })
    ),
  }));
}

module.exports = logger;
