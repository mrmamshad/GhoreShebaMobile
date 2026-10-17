import { env } from '@app-config';

/**
 * Fields that must never appear in log output, even in development.
 * We match case-insensitively on key names when redacting.
 */
const SENSITIVE_KEYS = [
  'password',
  'password_confirmation',
  'token',
  'access_token',
  'refresh_token',
  'authorization',
  'api_key',
  'secret',
  'otp',
];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return SENSITIVE_KEYS.some(candidate => normalized.includes(candidate));
}

export function redactSensitive<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(item => redactSensitive(item)) as unknown as T;
  }

  const result: Record<string, unknown> = {};

  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (isSensitiveKey(key)) {
      result[key] = '[REDACTED]';
    } else if (entry && typeof entry === 'object') {
      result[key] = redactSensitive(entry);
    } else {
      result[key] = entry;
    }
  }

  return result as T;
}

type LoggerFn = (...args: unknown[]) => void;

interface Logger {
  debug: LoggerFn;
  info: LoggerFn;
  warn: LoggerFn;
  error: LoggerFn;
}

const noop: LoggerFn = () => undefined;

function wrap(delegate: LoggerFn): LoggerFn {
  return (...args) => {
    const sanitized = args.map(arg => redactSensitive(arg));
    delegate(...sanitized);
  };
}

export const logger: Logger = env.isDev
  ? {
      debug: wrap(console.log.bind(console)),
      info: wrap(console.info.bind(console)),
      warn: wrap(console.warn.bind(console)),
      error: wrap(console.error.bind(console)),
    }
  : {
      // In release builds we drop debug/info entirely and keep warn/error
      // routed through the wrapped console so future crash reporters can hook
      // in without leaking sensitive fields.
      debug: noop,
      info: noop,
      warn: wrap(console.warn.bind(console)),
      error: wrap(console.error.bind(console)),
    };
