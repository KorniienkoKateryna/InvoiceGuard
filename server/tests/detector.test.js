const { detectInvoice } = require('../modules/detector');

describe('detector.detectInvoice', () => {
  test('recognises a typical invoice e-mail', () => {
    const email = {
      subject: 'Рахунок №123 на оплату',
      text: 'Сума до сплати: 12 500 грн. Призначення платежу: послуги.',
      attachmentsText: 'IBAN UA903052990000026007233566001 ЄДРПОУ 12345678',
      from: 'billing@vendor.com',
    };
    const res = detectInvoice(email);
    expect(res.isInvoice).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(3);
  });

  test('rejects a newsletter / promo e-mail', () => {
    const email = {
      subject: 'Our weekly newsletter',
      text: 'Click unsubscribe to stop. Promo code SALE. Розсилка новин.',
      attachmentsText: '',
      from: 'noreply@news.example.com',
    };
    const res = detectInvoice(email);
    expect(res.isInvoice).toBe(false);
  });
});
