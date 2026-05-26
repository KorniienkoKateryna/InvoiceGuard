const { calculateTrustScore, extractDomain } = require('../modules/verifier');

describe('verifier.extractDomain', () => {
  test('lower-cases and extracts the domain', () => {
    expect(extractDomain('User@Example.COM')).toBe('example.com');
  });
});

describe('verifier.calculateTrustScore', () => {
  test('all checks pass + whitelist = 100', () => {
    expect(calculateTrustScore({ spf: 'pass', dkim: 'pass', dmarc: 'pass', whitelistMatch: true })).toBe(100);
  });
  test('nothing passes = 0', () => {
    expect(calculateTrustScore({ spf: 'none', dkim: 'none', dmarc: 'none', whitelistMatch: false })).toBe(0);
  });
  test('only SPF passes = 25', () => {
    expect(calculateTrustScore({ spf: 'pass', dkim: 'fail', dmarc: 'fail', whitelistMatch: false })).toBe(25);
  });
});
