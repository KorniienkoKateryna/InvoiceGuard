const { similarity, computeFingerprint } = require('../modules/deduplicator');

describe('deduplicator.similarity (Dice coefficient)', () => {
  test('identical strings -> 1', () => {
    expect(similarity('invoice', 'invoice')).toBe(1);
  });
  test('both empty -> 1', () => {
    expect(similarity('', '')).toBe(1);
  });
  test('completely different -> 0', () => {
    expect(similarity('abcd', 'wxyz')).toBe(0);
  });
  test('partial overlap is between 0 and 1', () => {
    const s = similarity('night', 'nacht');
    expect(s).toBeGreaterThan(0);
    expect(s).toBeLessThan(1);
  });
});

describe('deduplicator.computeFingerprint', () => {
  test('builds a pipe-joined fingerprint', () => {
    const fp = computeFingerprint({ emailFrom: 'A@B.com', amount: 100, invoiceNumber: 'INV-1', emailSubject: 'Рахунок' });
    expect(typeof fp).toBe('string');
    expect(fp.split('|').length).toBe(4);
  });
});
