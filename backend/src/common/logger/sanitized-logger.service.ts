import { Injectable, LoggerService } from '@nestjs/common';

const REDACTED = '[REDACTED]';

const SENSITIVE_KEY_PATTERN =
  /^(authorization|password|password_?hash|access_?token|refresh_?token|id_?token|token|jwt|secret|cookie|set-cookie|api_?key|database_?url|credentials?)$/i;

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const JWT_PATTERN = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const INLINE_SECRET_PATTERN =
  /\b(authorization|password|passwordHash|password_hash|accessToken|access_token|refreshToken|refresh_token|secret|apiKey|api_key)\s*([=:])\s*([^\s,;}"']+)/gi;

@Injectable()
export class SanitizedLoggerService implements LoggerService {
  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write('LOG', process.stdout, message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.write('ERROR', process.stderr, message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write('WARN', process.stdout, message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write('DEBUG', process.stdout, message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write('VERBOSE', process.stdout, message, optionalParams);
  }

  sanitize(value: unknown, seen = new WeakSet<object>()): unknown {
    if (typeof value === 'string') {
      return this.sanitizeString(value);
    }

    if (
      value === null ||
      value === undefined ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      return value;
    }

    if (value instanceof Date) {
      return value.toISOString();
    }

    if (value instanceof Error) {
      return {
        name: value.name,
        message: this.sanitizeString(value.message),
      };
    }

    if (Array.isArray(value)) {
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);
      return value.map((item) => this.sanitize(item, seen));
    }

    if (typeof value === 'object') {
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);

      const sanitizedObject: Record<string, unknown> = {};
      for (const [key, entryValue] of Object.entries(
        value as Record<string, unknown>,
      )) {
        if (SENSITIVE_KEY_PATTERN.test(key)) {
          sanitizedObject[key] = REDACTED;
        } else {
          sanitizedObject[key] = this.sanitize(entryValue, seen);
        }
      }
      return sanitizedObject;
    }

    return String(value);
  }

  sanitizeString(input: string): string {
    return input
      .replace(BEARER_PATTERN, `Bearer ${REDACTED}`)
      .replace(JWT_PATTERN, REDACTED)
      .replace(INLINE_SECRET_PATTERN, `$1$2${REDACTED}`);
  }

  private write(
    level: string,
    stream: NodeJS.WriteStream,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    const entry: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      message: this.sanitize(message),
    };

    if (optionalParams.length > 0) {
      entry.metadata = optionalParams.map((param) => this.sanitize(param));
    }

    stream.write(`${JSON.stringify(entry)}\n`);
  }
}
