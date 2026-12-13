import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { SanitizedLoggerService } from '../logger/sanitized-logger.service';
import type { ApiErrorResponse } from '../interfaces/api-error-response.interface';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEyMyIsInJvbGUiOiJSRVBBUlRJRE9SIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

function createMockHost(overrides?: {
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: Record<string, unknown>;
}) {
  const statusMock = jest.fn();
  const jsonMock = jest.fn();
  const response = {
    status: statusMock.mockReturnThis(),
    json: jsonMock,
  };
  const request = {
    method: overrides?.method ?? 'POST',
    url: overrides?.url ?? '/api/test',
    originalUrl: overrides?.url ?? '/api/test',
    headers: overrides?.headers ?? {},
    body: overrides?.body ?? {},
  };

  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;

  return { host, statusMock, jsonMock, request };
}

describe('SanitizedLoggerService', () => {
  let logger: SanitizedLoggerService;
  let errorSpy: jest.SpyInstance;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    logger = new SanitizedLoggerService();
    errorSpy = jest.spyOn(process.stderr, 'write').mockImplementation(() => true);
    logSpy = jest.spyOn(process.stdout, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('redacts sensitive keys recursively in nested objects and arrays', () => {
    const sanitized = logger.sanitize({
      Authorization: `Bearer ${SAMPLE_JWT}`,
      password: 'SuperSecretPassword123!',
      nested: {
        passwordHash: '$2b$10$abcdefghijklmnopqrstuv',
        accessToken: SAMPLE_JWT,
        safeField: 'visible',
      },
      items: [{ token: 'raw-token-value', label: 'ok' }],
    }) as Record<string, unknown>;

    expect(sanitized.Authorization).toBe('[REDACTED]');
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.nested).toEqual({
      passwordHash: '[REDACTED]',
      accessToken: '[REDACTED]',
      safeField: 'visible',
    });
    expect(sanitized.items).toEqual([{ token: '[REDACTED]', label: 'ok' }]);
  });

  it('redacts Bearer tokens and JWT strings embedded in plain text', () => {
    const output = logger.sanitize(
      `Failed auth for Bearer ${SAMPLE_JWT} with password=MySecret99 and token ${SAMPLE_JWT}`,
    ) as string;

    expect(output).not.toContain(SAMPLE_JWT);
    expect(output).not.toContain('MySecret99');
    expect(output).toContain('[REDACTED]');
  });

  it('handles circular object references without throwing', () => {
    const circular: Record<string, unknown> = { password: 'hidden' };
    circular.self = circular;

    const sanitized = logger.sanitize(circular) as Record<string, unknown>;

    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.self).toBe('[Circular]');
  });

  it('writes sanitized log entries without leaking secrets to stdout or stderr', () => {
    logger.log('Login attempt', {
      email: 'carlos.mendoza@rutastock.local',
      password: 'PlainPassword!42',
      authorization: `Bearer ${SAMPLE_JWT}`,
    });
    logger.error('Request failed', `Bearer ${SAMPLE_JWT}`, 'AuthContext');

    const stdoutText = logSpy.mock.calls.map((call) => String(call[0])).join('');
    const stderrText = errorSpy.mock.calls.map((call) => String(call[0])).join('');

    expect(stdoutText).toContain('carlos.mendoza@rutastock.local');
    expect(stdoutText).not.toContain('PlainPassword!42');
    expect(stdoutText).not.toContain(SAMPLE_JWT);
    expect(stderrText).not.toContain(SAMPLE_JWT);
    expect(stderrText).toContain('[REDACTED]');
  });
});

describe('AllExceptionsFilter', () => {
  let logger: SanitizedLoggerService;
  let loggerErrorSpy: jest.SpyInstance;
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    logger = new SanitizedLoggerService();
    loggerErrorSpy = jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    filter = new AllExceptionsFilter(logger);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('formats ValidationPipe BadRequestException into ApiErrorResponse with details', () => {
    const { host, statusMock, jsonMock } = createMockHost({
      url: '/api/deliveries',
    });
    const exception = new BadRequestException({
      statusCode: 400,
      message: ['orderId must be a UUID', 'result must be a valid enum value'],
      error: 'Bad Request',
    });

    filter.catch(exception, host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    const body = jsonMock.mock.calls[0][0] as ApiErrorResponse;
    expect(body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details: ['orderId must be a UUID', 'result must be a valid enum value'],
      path: '/api/deliveries',
    });
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });

  it('maps standard HTTP exceptions to canonical ApiErrorResponse codes', () => {
    const cases = [
      {
        exception: new UnauthorizedException('Invalid token'),
        status: 401,
        code: 'AUTH_UNAUTHORIZED',
      },
      {
        exception: new ForbiddenException('Order belongs to another driver'),
        status: 403,
        code: 'AUTH_FORBIDDEN_RESOURCE',
      },
      {
        exception: new NotFoundException('Order not found'),
        status: 404,
        code: 'RESOURCE_NOT_FOUND',
      },
      {
        exception: new ConflictException({
          code: 'ORDER_ALREADY_FINALIZED',
          message: 'Order was already finalized',
        }),
        status: 409,
        code: 'ORDER_ALREADY_FINALIZED',
      },
    ];

    for (const testCase of cases) {
      const { host, statusMock, jsonMock } = createMockHost({
        url: '/api/orders/123',
      });
      filter.catch(testCase.exception, host);

      expect(statusMock).toHaveBeenCalledWith(testCase.status);
      const body = jsonMock.mock.calls[0][0] as ApiErrorResponse;
      expect(body.statusCode).toBe(testCase.status);
      expect(body.code).toBe(testCase.code);
      expect(body.path).toBe('/api/orders/123');
      expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
    }
  });

  it('hides internal error messages and stack traces on unhandled exceptions', () => {
    const { host, statusMock, jsonMock } = createMockHost({
      url: '/api/auth/login',
      headers: { authorization: `Bearer ${SAMPLE_JWT}` },
      body: {
        email: 'carlos.mendoza@rutastock.local',
        password: 'MySecretPassword',
      },
    });
    const unexpectedError = new Error(
      `Unexpected DB error with passwordHash=$2b$10$secret and ${SAMPLE_JWT}`,
    );

    filter.catch(unexpectedError, host);

    expect(statusMock).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    const body = jsonMock.mock.calls[0][0] as ApiErrorResponse;
    expect(body).toMatchObject({
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
      path: '/api/auth/login',
    });
    expect(body.details).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('passwordHash');
    expect(JSON.stringify(body)).not.toContain(SAMPLE_JWT);
    expect(loggerErrorSpy).toHaveBeenCalled();
  });

  it('does not leak Authorization headers, passwords, or JWTs in logged diagnostics', () => {
    const realLogger = new SanitizedLoggerService();
    const stderrSpy = jest
      .spyOn(process.stderr, 'write')
      .mockImplementation(() => true);
    const filterWithRealLogger = new AllExceptionsFilter(realLogger);
    const { host } = createMockHost({
      url: '/api/auth/login',
      headers: {
        authorization: `Bearer ${SAMPLE_JWT}`,
      },
      body: {
        email: 'carlos.mendoza@rutastock.local',
        password: 'UltraSecretPassword!',
        accessToken: SAMPLE_JWT,
      },
    });

    filterWithRealLogger.catch(
      new UnauthorizedException(`Rejected token Bearer ${SAMPLE_JWT}`),
      host,
    );

    const loggedOutput = stderrSpy.mock.calls
      .map((call) => String(call[0]))
      .join('');
    expect(loggedOutput).not.toContain('UltraSecretPassword!');
    expect(loggedOutput).not.toContain(SAMPLE_JWT);
    expect(loggedOutput).toContain('[REDACTED]');
  });
});
