export const REDACTED = '[REDACTED]';

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g;

const SENSITIVE_KEYS = new Set([
  'authorization',
  'password',
  'passwordhash',
  'accesstoken',
  'refreshtoken',
  'token',
  'secret',
  'apikey',
  'cookie',
  'setcookie'
]);

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[-_]/g, '');
}

export function sanitizeString(value: string): string {
  return value
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
    .replace(JWT_PATTERN, REDACTED);
}

export function sanitizeValue(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') {
    return sanitizeString(value);
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeString(value.message)
    };
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, seen));
  }

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(normalizeKey(key))) {
      output[key] = REDACTED;
    } else {
      output[key] = sanitizeValue(entry, seen);
    }
  }

  return output;
}

export interface LogSink {
  debug(message: string, context?: unknown): void;
  info(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, context?: unknown): void;
}

/**
 * Logger wrapper that recursively redacts credentials, Authorization headers,
 * Bearer tokens, and JWT strings before writing to the underlying sink (RNF10).
 */
export class SanitizedLogger {
  private readonly sink: LogSink;

  constructor(sink: LogSink = console) {
    this.sink = sink;
  }

  debug(message: string, context?: unknown): void {
    this.emit('debug', message, context);
  }

  info(message: string, context?: unknown): void {
    this.emit('info', message, context);
  }

  warn(message: string, context?: unknown): void {
    this.emit('warn', message, context);
  }

  error(message: string, context?: unknown): void {
    this.emit('error', message, context);
  }

  private emit(level: keyof LogSink, message: string, context?: unknown): void {
    const safeMessage = sanitizeString(message);
    if (context === undefined) {
      this.sink[level](safeMessage);
      return;
    }
    this.sink[level](safeMessage, sanitizeValue(context));
  }
}
