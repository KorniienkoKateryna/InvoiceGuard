/**
 * Маршрути роботи з поштою.
 * Реалізує: завантаження нових листів з IMAP,
 * автоматичну обробку (верифікація → парсинг → класифікація),
 * перевірку підключення до поштового сервера.
 */

const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Invoice = require('../models/Invoice');
const Vendor = require('../models/Vendor');
const { fetchNewEmails, testConnection } = require('../modules/emailClient');
const { detectInvoice } = require('../modules/detector');
const { checkDuplicate } = require('../modules/deduplicator');
const { verifyEmail } = require('../modules/verifier');
const { parseInvoice } = require('../modules/parser');
const { classifyInvoice } = require('../modules/classifier');
const AuditLog = require('../models/AuditLog');
const { isAuthenticated } = require('./auth');

/**
 * POST /api/mail/fetch
 * Завантажує нові листи з поштової скриньки користувача
 * та обробляє їх через повний конвеєр:
 *   1. Завантаження листів через IMAP (emailClient)
 *   2. Верифікація відправника (verifier: SPF/DKIM/DMARC)
 *   3. Розбір тексту рахунку (parser: NLP + regex)
 *   4. Класифікація (classifier: категорія, терміновість, ризик)
 *   5. Збереження результатів у MongoDB
 */
router.post('/fetch', isAuthenticated, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (!user.mailSettings.host) {
      return res.status(400).json({
        success: false,
        message: 'Налаштуйте параметри поштової скриньки',
      });
    }

    // Крок 1: Завантаження листів через IMAP
    const emails = await fetchNewEmails(user.mailSettings, 20);

    if (emails.length === 0) {
      return res.json({
        success: true,
        message: 'Нових листів не знайдено',
        processed: 0,
      });
    }

    const results = [];
    let skippedCount = 0;
    let duplicateCount = 0;

    for (const email of emails) {
      try {
        // Крок 1.5: Детекція — визначаємо чи є лист рахунком
        const detection = detectInvoice(email);

        if (!detection.isInvoice) {
          skippedCount++;
          console.log(`[SKIP] "${email.subject}" — ${detection.reason}`);
          continue;
        }

        console.log(`[INVOICE] "${email.subject}" — ${detection.reason}`);

        // Крок 2: Верифікація відправника
        const { verification, matchedVendor } = await verifyEmail(email, user._id);

        // Крок 3: Розбір тексту рахунку
        const invoiceData = parseInvoice(email);

        // Крок 3.5: Перевірка на дублікат
        const dupCheck = await checkDuplicate(user._id, invoiceData, email);

        if (dupCheck.isDuplicate) {
          duplicateCount++;
          console.log(`[DUPLICATE] "${email.subject}" — ${dupCheck.reason}`);
          continue;
        }

        // Крок 4: Класифікація
        const classification = classifyInvoice(invoiceData, verification);

        // Крок 5: Збереження в базу даних
        const invoice = new Invoice({
          userId: user._id,
          vendorId: matchedVendor ? matchedVendor._id : null,
          ...invoiceData,
          ...classification,
          verification,
          detection: {
            confidence: detection.confidence,
            score: detection.score,
            matchedKeywords: detection.matchedKeywords,
            matchedPatterns: detection.matchedPatterns,
          },
          status: 'new',
          receivedAt: email.date,
        });

        await invoice.save();

        // Автоматичне зіставлення з контрагентом за ЄДРПОУ
        if (!matchedVendor && invoiceData.vendorEdrpou) {
          const vendorByEdrpou = await Vendor.findOne({
            userId: user._id,
            edrpou: invoiceData.vendorEdrpou,
          });
          if (vendorByEdrpou) {
            invoice.vendorId = vendorByEdrpou._id;
            await invoice.save();
          }
        }

        results.push({
          id: invoice._id,
          subject: invoiceData.emailSubject,
          from: invoiceData.emailFrom,
          amount: invoiceData.amount,
          category: classification.category,
          riskLevel: classification.riskLevel,
          trustScore: verification.trustScore,
          detectionConfidence: detection.confidence,
        });
      } catch (emailError) {
        console.error(`Помилка обробки листа: ${emailError.message}`);
      }
    }

    // Запис у журнал аудиту
    await AuditLog.log({
      userId: user._id,
      action: 'mail_fetch',
      category: 'mail',
      level: 'success',
      message: `Завантажено ${emails.length} листів: ${results.length} рахунків, ${skippedCount} пропущено, ${duplicateCount} дублікатів`,
      details: {
        total: emails.length,
        processed: results.length,
        skipped: skippedCount,
        duplicates: duplicateCount,
      },
      ip: req.ip,
    });

    res.json({
      success: true,
      message: `Оброблено ${results.length} рахунків з ${emails.length} листів (пропущено: ${skippedCount}, дублікатів: ${duplicateCount})`,
      processed: results.length,
      total: emails.length,
      skipped: skippedCount,
      duplicates: duplicateCount,
      data: results,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/mail/test
 * Перевіряє підключення до поштового сервера IMAP
 * з поточними налаштуваннями користувача.
 */
router.post('/test', isAuthenticated, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    // Якщо передані нові налаштування — використовуємо їх
    const settings = req.body.host ? req.body : user.mailSettings;

    const connected = await testConnection(settings);

    res.json({
      success: true,
      connected,
      message: connected
        ? 'Підключення до поштового сервера успішне'
        : 'Не вдалося підключитися до поштового сервера',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
