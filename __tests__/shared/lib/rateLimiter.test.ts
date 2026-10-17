import { createRateLimiter } from '@shared/lib';

describe('createRateLimiter', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-07-15T00:00:00Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('allows attempts up to the configured maximum', () => {
    const limiter = createRateLimiter({ maxAttempts: 3, windowMs: 60_000 });

    expect(limiter.tryConsume().remainingAttempts).toBe(2);
    expect(limiter.tryConsume().remainingAttempts).toBe(1);
    expect(limiter.tryConsume().remainingAttempts).toBe(0);
  });

  it('blocks additional attempts once cooldown is set', () => {
    const limiter = createRateLimiter({
      maxAttempts: 2,
      windowMs: 60_000,
      cooldownMs: 30_000,
    });

    limiter.tryConsume();
    limiter.tryConsume();

    const blocked = limiter.tryConsume();
    expect(blocked.isBlocked).toBe(true);
    expect(blocked.cooldownRemainingMs).toBeGreaterThan(0);
  });

  it('reset clears state', () => {
    const limiter = createRateLimiter({
      maxAttempts: 1,
      windowMs: 60_000,
      cooldownMs: 30_000,
    });

    limiter.tryConsume();
    expect(limiter.tryConsume().isBlocked).toBe(true);

    limiter.reset();
    expect(limiter.state().isBlocked).toBe(false);
    expect(limiter.state().remainingAttempts).toBe(1);
  });
});
