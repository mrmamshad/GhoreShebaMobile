import { redactSensitive } from '@shared/lib';

describe('redactSensitive', () => {
  it('redacts common sensitive keys', () => {
    const input = {
      email: 'test@example.com',
      password: 'super-secret',
      nested: { access_token: 'abc', ok: true },
    };

    expect(redactSensitive(input)).toEqual({
      email: 'test@example.com',
      password: '[REDACTED]',
      nested: { access_token: '[REDACTED]', ok: true },
    });
  });

  it('handles arrays', () => {
    const input = [{ token: 'x' }, { name: 'ok' }];
    expect(redactSensitive(input)).toEqual([
      { token: '[REDACTED]' },
      { name: 'ok' },
    ]);
  });

  it('returns primitives unchanged', () => {
    expect(redactSensitive('hello')).toBe('hello');
    expect(redactSensitive(42)).toBe(42);
    expect(redactSensitive(null)).toBe(null);
  });
});
