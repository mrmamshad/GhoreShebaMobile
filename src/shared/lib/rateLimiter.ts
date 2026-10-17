export interface RateLimiterOptions {
  maxAttempts: number;
  windowMs: number;
  cooldownMs?: number;
}

export interface RateLimiterState {
  isBlocked: boolean;
  remainingAttempts: number;
  cooldownRemainingMs: number;
}

export function createRateLimiter({
  maxAttempts,
  windowMs,
  cooldownMs,
}: RateLimiterOptions) {
  let attempts: number[] = [];
  let blockedUntil = 0;

  const now = () => Date.now();

  const prune = () => {
    const cutoff = now() - windowMs;
    attempts = attempts.filter(timestamp => timestamp > cutoff);
  };

  const state = (): RateLimiterState => {
    prune();
    const currentTime = now();
    const isBlocked = currentTime < blockedUntil;
    const remainingAttempts = Math.max(0, maxAttempts - attempts.length);

    return {
      isBlocked,
      remainingAttempts,
      cooldownRemainingMs: isBlocked ? blockedUntil - currentTime : 0,
    };
  };

  return {
    state,

    tryConsume(): RateLimiterState {
      const currentState = state();

      if (currentState.isBlocked) {
        return currentState;
      }

      attempts.push(now());

      if (attempts.length >= maxAttempts && cooldownMs) {
        blockedUntil = now() + cooldownMs;
      }

      return state();
    },

    reset(): void {
      attempts = [];
      blockedUntil = 0;
    },
  };
}

export type RateLimiter = ReturnType<typeof createRateLimiter>;
