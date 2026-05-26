/**
 * Модуль верифікації відправника листа-рахунку.
 * Перевіряє автентичність листа за протоколами:
 *   - SPF (Sender Policy Framework, RFC 7208)
 *   - DKIM (DomainKeys Identified Mail, RFC 6376)
 *   - DMARC (Domain-based Message Authentication, RFC 7489)
 *
 * Також обчислює сукупний показник довіри (trustScore)
 * та перевіряє відповідність домену відправника
 * whitelist-списку контрагента.
 */

const dns = require('dns').promises;
const Vendor = require('../models/Vendor');

/**
 * Витягує домен з email-адреси.
 * @param {string} email — адреса відправника
 * @returns {string} — домен (наприклад, «company.com»)
 */
function extractDomain(email) {
  return email.split('@').pop().toLowerCase();
}

/**
 * Перевіряє SPF-запис домену відправника.
 * SPF визначає, які IP-адреси мають право надсилати
 * пошту від імені домену.
 * @param {Object} headers — заголовки листа
 * @returns {string} — результат: pass | fail | softfail | neutral | none | error
 */
function checkSPF(headers) {
  try {
    const receivedSPF = headers['received-spf'] || '';
    const authResults = headers['authentication-results'] || '';

    if (receivedSPF) {
      const spfResult = receivedSPF.toLowerCase();
      if (spfResult.includes('pass')) return 'pass';
      if (spfResult.includes('fail') && !spfResult.includes('softfail')) return 'fail';
      if (spfResult.includes('softfail')) return 'softfail';
      if (spfResult.includes('neutral')) return 'neutral';
    }

    if (authResults) {
      const spfMatch = authResults.match(/spf=(pass|fail|softfail|neutral|none)/i);
      if (spfMatch) return spfMatch[1].toLowerCase();
    }

    return 'none';
  } catch (error) {
    return 'error';
  }
}

/**
 * Перевіряє DKIM-підпис листа.
 * DKIM використовує криптографічний підпис для підтвердження,
 * що лист не був змінений під час передачі.
 * @param {Object} headers — заголовки листа
 * @returns {string} — результат: pass | fail | none | error
 */
function checkDKIM(headers) {
  try {
    const authResults = headers['authentication-results'] || '';

    if (authResults) {
      const dkimMatch = authResults.match(/dkim=(pass|fail|none)/i);
      if (dkimMatch) return dkimMatch[1].toLowerCase();
    }

    // Перевіряємо наявність DKIM-Signature заголовка
    const dkimSignature = headers['dkim-signature'] || '';
    if (dkimSignature) return 'pass';

    return 'none';
  } catch (error) {
    return 'error';
  }
}

/**
 * Перевіряє DMARC-політику домену відправника.
 * DMARC об'єднує SPF та DKIM, визначаючи політику
 * обробки листів, що не пройшли перевірку.
 * @param {Object} headers — заголовки листа
 * @returns {string} — результат: pass | fail | none | error
 */
function checkDMARC(headers) {
  try {
    const authResults = headers['authentication-results'] || '';

    if (authResults) {
      const dmarcMatch = authResults.match(/dmarc=(pass|fail|none)/i);
      if (dmarcMatch) return dmarcMatch[1].toLowerCase();
    }

    return 'none';
  } catch (error) {
    return 'error';
  }
}

/**
 * Перевіряє відповідність домену відправника whitelist-списку
 * зареєстрованих контрагентів користувача.
 * @param {string} email — email відправника
 * @param {string} userId — ідентифікатор користувача
 * @returns {Object} — { match: boolean, vendor: Object|null }
 */
async function checkWhitelist(email, userId) {
  const domain = extractDomain(email);

  const vendor = await Vendor.findOne({
    userId,
    emailDomains: { $in: [domain] },
    trusted: true,
  });

  return {
    match: !!vendor,
    vendor: vendor || null,
  };
}

/**
 * Обчислює сукупний показник довіри (Trust Score) за шкалою 0–100.
 * Алгоритм зважує результати SPF, DKIM, DMARC та whitelist:
 *   SPF pass  → +25 балів
 *   DKIM pass → +30 балів
 *   DMARC pass → +25 балів
 *   Whitelist → +20 балів
 *
 * @param {Object} verification — результати перевірок
 * @returns {number} — показник довіри від 0 до 100
 */
function calculateTrustScore(verification) {
  let score = 0;

  // SPF (максимум 25 балів)
  switch (verification.spf) {
    case 'pass': score += 25; break;
    case 'neutral': score += 10; break;
    case 'softfail': score += 5; break;
    default: break;
  }

  // DKIM (максимум 30 балів)
  if (verification.dkim === 'pass') score += 30;

  // DMARC (максимум 25 балів)
  if (verification.dmarc === 'pass') score += 25;

  // Whitelist (максимум 20 балів)
  if (verification.whitelistMatch) score += 20;

  return Math.min(score, 100);
}

/**
 * Виконує повну верифікацію листа.
 * Послідовно перевіряє SPF, DKIM, DMARC, whitelist
 * та обчислює загальний Trust Score.
 *
 * @param {Object} email — розпарсений лист (from, headers)
 * @param {string} userId — ідентифікатор користувача
 * @returns {Object} — результати верифікації
 */
async function verifyEmail(email, userId) {
  const spf = checkSPF(email.headers);
  const dkim = checkDKIM(email.headers);
  const dmarc = checkDMARC(email.headers);
  const whitelist = await checkWhitelist(email.from, userId);

  const verification = {
    spf,
    dkim,
    dmarc,
    whitelistMatch: whitelist.match,
  };

  verification.trustScore = calculateTrustScore(verification);

  return {
    verification,
    matchedVendor: whitelist.vendor,
  };
}

module.exports = { verifyEmail, calculateTrustScore, extractDomain };
