import { isNonEmptyString, isValidEmail } from '@shared/lib';

describe('validators', () => {
  describe('isValidEmail', () => {
    it.each([
      'test@example.com',
      'foo.bar+tag@sub.example.co',
      'a@b.co',
    ])('accepts valid email %s', email => {
      expect(isValidEmail(email)).toBe(true);
    });

    it.each(['', ' ', 'nope', 'no@dot', '@example.com', 'a b@c.co'])(
      'rejects invalid email %s',
      email => {
        expect(isValidEmail(email)).toBe(false);
      },
    );

    it('trims whitespace before validating', () => {
      expect(isValidEmail('  hi@x.co  ')).toBe(true);
    });
  });

  describe('isNonEmptyString', () => {
    it('returns true for non-empty strings', () => {
      expect(isNonEmptyString('hello')).toBe(true);
      expect(isNonEmptyString(' hi ')).toBe(true);
    });

    it('returns false for empty / whitespace / non-strings', () => {
      expect(isNonEmptyString('')).toBe(false);
      expect(isNonEmptyString('   ')).toBe(false);
      expect(isNonEmptyString(null)).toBe(false);
      expect(isNonEmptyString(undefined)).toBe(false);
      expect(isNonEmptyString(42)).toBe(false);
    });
  });
});
