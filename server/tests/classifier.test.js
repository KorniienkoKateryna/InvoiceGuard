const { classifyCategory, classifyUrgency, classifyRisk } = require('../modules/classifier');

describe('classifier.classifyCategory', () => {
  test('detects rent category', () => {
    expect(classifyCategory('оренда офісного приміщення')).toBe('Оренда');
  });
  test('falls back to "Інше" for unknown text', () => {
    expect(classifyCategory('lorem ipsum dolor')).toBe('Інше');
  });
});

describe('classifier.classifyUrgency', () => {
  test('no due date -> planned', () => {
    expect(classifyUrgency(null)).toBe('planned');
  });
  test('past due date -> overdue', () => {
    const past = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    expect(classifyUrgency(past)).toBe('overdue');
  });
  test('due within 3 days -> urgent', () => {
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    expect(classifyUrgency(soon)).toBe('urgent');
  });
});

describe('classifier.classifyRisk', () => {
  test('high trust + whitelist -> low', () => {
    expect(classifyRisk({ trustScore: 80, whitelistMatch: true }, 1000)).toBe('low');
  });
  test('low trust -> high', () => {
    expect(classifyRisk({ trustScore: 20, whitelistMatch: false }, 1000)).toBe('high');
  });
  test('large amount raises low to medium', () => {
    expect(classifyRisk({ trustScore: 80, whitelistMatch: true }, 200000)).toBe('medium');
  });
});
