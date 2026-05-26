const { extractAmount, extractDueDate, extractEdrpou, extractIBAN } = require('../modules/parser');

describe('parser.extractAmount', () => {
  test('parses UAH amount with context word', () => {
    expect(extractAmount('Сума до сплати: 12 345,67 грн')).toEqual({ amount: 12345.67, currency: 'UAH' });
  });
  test('parses USD amount', () => {
    expect(extractAmount('Сума: 500 USD')).toEqual({ amount: 500, currency: 'USD' });
  });
  test('returns zero when no amount present', () => {
    expect(extractAmount('no money here')).toEqual({ amount: 0, currency: 'UAH' });
  });
});

describe('parser requisites', () => {
  test('extracts IBAN (UA + 27 digits)', () => {
    expect(extractIBAN('Реквізити: UA903052990000026007233566001 банк')).toBe('UA903052990000026007233566001');
  });
  test('extracts EDRPOU (8 digits)', () => {
    expect(extractEdrpou('ЄДРПОУ: 12345678')).toBe('12345678');
  });
  test('extracts due date (DD.MM.YYYY)', () => {
    const d = extractDueDate('Термін оплати: 15.01.2026');
    expect(d).toBeInstanceOf(Date);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(0);
    expect(d.getDate()).toBe(15);
  });
});
