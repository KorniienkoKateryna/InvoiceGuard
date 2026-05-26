/**
 * Модуль роботи з поштовою скринькою через IMAP.
 * Використовує бібліотеку imapflow для підключення до
 * поштового сервера та завантаження нових листів.
 * Бібліотека mailparser виконує розбір MIME-структури листа.
 * Бібліотека pdf-parse витягує текст з PDF-вкладень.
 */

const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { decrypt } = require('../utils/crypto');
let pdfParse;
try {
  pdfParse = require('pdf-parse');
} catch {
  pdfParse = null;
}

let Tesseract;
try {
  Tesseract = require('tesseract.js');
} catch {
  Tesseract = null;
}

/**
 * Створює IMAP-клієнт з налаштуваннями користувача.
 * @param {Object} mailSettings — параметри підключення (host, port, user, password, tls)
 * @returns {ImapFlow} — екземпляр IMAP-клієнта
 */
function createImapClient(mailSettings) {
  const client = new ImapFlow({
    host: mailSettings.host,
    port: mailSettings.port,
    secure: mailSettings.tls,
    auth: {
      user: mailSettings.user,
      pass: decrypt(mailSettings.password),
    },
    logger: false,
    emitLogs: false,
    connectionTimeout: 10000, // 10 с на встановлення зʼєднання
    greetingTimeout: 10000,   // 10 с на привітання сервера
    socketTimeout: 30000,     // 30 с таймаут сокета
    disableAutoIdle: true,    // не тримати постійне IDLE-зʼєднання
  });
  // КРИТИЧНО: ImapFlow — EventEmitter. Без слухача події 'error'
  // (наприклад, таймаут сокета) необроблена подія аварійно завершує
  // увесь процес Node. Слухач робить помилку безпечною.
  client.on('error', (err) => {
    console.error('IMAP помилка (оброблено, сервер працює далі):', err.message);
  });
  return client;
}

/**
 * OCR: розпізнавання тексту з зображення (PNG/JPG буфер).
 * Використовується для сканованих PDF (перетворених у зображення)
 * та вкладень-зображень. Підтримує українську та англійську мови.
 *
 * @param {Buffer} imageBuffer — буфер зображення
 * @returns {string} — розпізнаний текст
 */
async function ocrImage(imageBuffer) {
  if (!Tesseract) return '';
  try {
    const { data: { text } } = await Tesseract.recognize(imageBuffer, 'ukr+eng', {
      logger: () => {}, // вимикаємо лог прогресу
    });
    return text || '';
  } catch (err) {
    console.error('Помилка OCR:', err.message);
    return '';
  }
}

/**
 * Витягує текст з PDF-буфера.
 * Якщо PDF текстовий — використовує pdf-parse.
 * Якщо PDF сканований (текст порожній) — намагається OCR.
 *
 * @param {Buffer} buffer — вміст PDF-файлу
 * @returns {string} — витягнутий текст або порожній рядок
 */
async function extractPdfText(buffer) {
  if (!pdfParse) return '';
  try {
    const data = await pdfParse(buffer);
    const text = (data.text || '').trim();

    // Якщо текст є — повертаємо (текстовий PDF)
    if (text.length > 20) {
      return text;
    }

    // Якщо текст порожній/короткий — можливо, сканований PDF
    // Намагаємося OCR (якщо Tesseract доступний)
    if (Tesseract && buffer.length < 5 * 1024 * 1024) { // до 5 MB
      console.log('  [OCR] PDF без тексту, запуск розпізнавання...');
      const ocrText = await ocrImage(buffer);
      if (ocrText.trim().length > 10) {
        console.log(`  [OCR] Розпізнано ${ocrText.length} символів`);
        return ocrText;
      }
    }

    return text;
  } catch (err) {
    console.error('Помилка парсингу PDF:', err.message);
    return '';
  }
}

/**
 * Обробляє вкладення листа: витягує текст із PDF-файлів
 * та повертає метадані + текстовий вміст.
 * Підтримувані формати: PDF (.pdf)
 * Інші формати: зберігаються лише метадані.
 *
 * @param {Array} attachments — масив вкладень з mailparser
 * @returns {Object} — { attachmentsMeta, attachmentsText }
 */
async function processAttachments(attachments) {
  const meta = [];
  const texts = [];

  for (const att of attachments) {
    const info = {
      filename: att.filename || 'unknown',
      contentType: att.contentType || '',
      size: att.size || 0,
    };
    meta.push(info);

    // Витягуємо текст з PDF-вкладень
    if (
      att.contentType === 'application/pdf' ||
      (att.filename && att.filename.toLowerCase().endsWith('.pdf'))
    ) {
      if (att.content && att.content.length > 0) {
        const pdfText = await extractPdfText(att.content);
        if (pdfText.trim()) {
          texts.push(`[PDF: ${att.filename}]\n${pdfText.substring(0, 10000)}`);
          console.log(`  [PDF] Витягнуто ${pdfText.length} символів з ${att.filename}`);
        }
      }
    }

    // Текстові вкладення (.txt, .csv, .html)
    if (
      att.contentType === 'text/plain' ||
      att.contentType === 'text/csv' ||
      att.contentType === 'text/html'
    ) {
      if (att.content) {
        const textContent = att.content.toString('utf8').substring(0, 5000);
        texts.push(`[${att.filename}]\n${textContent}`);
      }
    }

    // Зображення — OCR розпізнавання тексту
    if (
      Tesseract &&
      att.content &&
      att.content.length < 3 * 1024 * 1024 && // до 3 MB
      (att.contentType === 'image/png' ||
       att.contentType === 'image/jpeg' ||
       att.contentType === 'image/tiff')
    ) {
      console.log(`  [OCR] Розпізнавання зображення ${att.filename}...`);
      const ocrText = await ocrImage(att.content);
      if (ocrText.trim().length > 10) {
        texts.push(`[OCR: ${att.filename}]\n${ocrText.substring(0, 5000)}`);
        console.log(`  [OCR] Розпізнано ${ocrText.length} символів з ${att.filename}`);
      }
    }
  }

  return {
    attachmentsMeta: meta,
    attachmentsText: texts.join('\n\n'),
  };
}

/**
 * Завантажує нові (непрочитані) листи з поштової скриньки.
 * Обробляє як тіло листа, так і вкладення (PDF, TXT).
 *
 * @param {Object} mailSettings — параметри IMAP
 * @param {number} limit — максимальна кількість листів (за замовчуванням 20)
 * @returns {Array} — масив розпарсених листів з текстом вкладень
 */
async function fetchNewEmails(mailSettings, limit = 20) {
  const client = createImapClient(mailSettings);
  const emails = [];

  try {
    await client.connect();

    // Відкриваємо папку «Вхідні» (INBOX)
    const lock = await client.getMailboxLock('INBOX');

    try {
      // Шукаємо непрочитані листи
      const messages = client.fetch(
        { seen: false },
        {
          source: true,
          envelope: true,
          headers: true,
          uid: true,
        },
        { changedSince: 0 }
      );

      let count = 0;
      for await (const message of messages) {
        if (count >= limit) break;

        // Парсимо MIME-структуру листа
        const parsed = await simpleParser(message.source);

        // Обробляємо вкладення (витягуємо текст з PDF тощо)
        const { attachmentsMeta, attachmentsText } = await processAttachments(
          parsed.attachments || []
        );

        emails.push({
          uid: message.uid,
          subject: parsed.subject || '(без теми)',
          from: parsed.from?.value?.[0]?.address || '',
          fromName: parsed.from?.value?.[0]?.name || '',
          date: parsed.date || new Date(),
          text: parsed.text || '',
          html: parsed.html || '',
          // Текст вкладень додається до основного тексту для аналізу
          attachmentsText,
          headers: Object.fromEntries(parsed.headers),
          attachments: attachmentsMeta,
          hasInvoiceAttachment: attachmentsMeta.some(
            a => a.filename && /рахунок|invoice|inv|bill|payment/i.test(a.filename)
          ),
        });

        count++;
      }
    } finally {
      lock.release();
    }

  } catch (error) {
    console.error('Помилка IMAP:', error.message);
    throw new Error(`Не вдалося підключитися до поштової скриньки: ${error.message}`);
  } finally {
    // Гарантовано закриваємо зʼєднання, щоб не лишати «висячих» сокетів,
    // які згодом можуть емітити таймаут і впливати на стабільність.
    try { await client.logout(); } catch { /* ignore */ }
    try { client.close(); } catch { /* ignore */ }
  }

  return emails;
}

/**
 * Перевіряє з'єднання з поштовим сервером.
 * @param {Object} mailSettings — параметри IMAP
 * @returns {boolean} — true, якщо підключення успішне
 */
async function testConnection(mailSettings) {
  const client = createImapClient(mailSettings);
  try {
    await client.connect();
    return true;
  } catch (error) {
    return false;
  } finally {
    try { await client.logout(); } catch { /* ignore */ }
    try { client.close(); } catch { /* ignore */ }
  }
}

module.exports = { fetchNewEmails, testConnection };
