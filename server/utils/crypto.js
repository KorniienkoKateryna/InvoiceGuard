/**
 * Утиліта шифрування/дешифрування конфіденційних даних.
 * Використовує AES-256-GCM для захисту паролів IMAP
 * та інших чутливих даних у базі MongoDB.
 *
 * AES-256-GCM забезпечує:
 *   — конфіденційність (шифрування)
 *   — цілісність (authentication tag)
 *   — захист від підробки (authenticated encryption)
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

/**
 * Отримує ключ шифрування із SESSION_SECRET.
 * Використовує SHA-256 для нормалізації довжини ключа до 32 байт.
 * @returns {Buffer} — 32-байтний ключ
 */
function getKey() {
  const secret = process.env.SESSION_SECRET || 'invoiceguard-docker-secret-2026';
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Шифрує рядок алгоритмом AES-256-GCM.
 * Формат результату: iv(hex):tag(hex):encrypted(hex)
 *
 * @param {string} plaintext — текст для шифрування
 * @returns {string} — зашифрований рядок у форматі iv:tag:data
 */
function encrypt(plaintext) {
  if (!plaintext) return '';

  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const tag = cipher.getAuthTag();

  // Формат: iv:tag:encrypted
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

/**
 * Дешифрує рядок, зашифрований функцією encrypt().
 *
 * @param {string} ciphertext — зашифрований рядок у форматі iv:tag:data
 * @returns {string} — розшифрований текст
 */
function decrypt(ciphertext) {
  if (!ciphertext) return '';

  // Якщо рядок не містить ':', це незашифрований пароль (міграція)
  if (!ciphertext.includes(':')) {
    return ciphertext;
  }

  try {
    const key = getKey();
    const parts = ciphertext.split(':');

    if (parts.length !== 3) return ciphertext; // незашифровані дані

    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (err) {
    // Якщо не вдалося дешифрувати — можливо, це старий незашифрований пароль
    console.error('Помилка дешифрування, повернення як є:', err.message);
    return ciphertext;
  }
}

module.exports = { encrypt, decrypt };
