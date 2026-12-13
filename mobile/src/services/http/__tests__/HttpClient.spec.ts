import { SanitizedLogger, sanitizeString, sanitizeValue } from '../../observability/SanitizedLogger';
import { SessionVault } from '../../security/SessionVault';
import {
  BackendUnavailableError,
  ConflictError,
  ForbiddenError,
  HttpClient,
  MalformedPayloadError,
  NetworkOfflineError,
  NotFoundError,
  TimeoutError,
  UnauthorizedError,
  ValidationError
} from '../HttpClient';

function createSilentLogger(): SanitizedLogger {
  return new SanitizedLogger({
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
  });
}

function createMockResponse(status: number, body: unknown, rawText?: string): Response {
  const textValue = rawText !== undefined ? rawText : body === undefined ? '' : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: String(status),
    text: jest.fn(async () => textValue),
    json: jest.fn(async () => JSON.parse(textValue))
  } as unknown as Response;
}

describe('SanitizedLogger', () => {
  it('redacts Authorization headers, Bearer tokens, passwords, and JWT strings recursively', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEifQ.signature123';
    const sink = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
    };

    const logger = new SanitizedLogger(sink);
    logger.error(`Failed request with Bearer ${fakeJwt} and token ${fakeJwt}`, {
      headers: {
        Authorization: `Bearer ${fakeJwt}`,
        'x-request-id': 'req-1'
      },
      credentials: {
        email: 'carlos.mendoza@rutastock.local',
        password: 'SuperSecretPassword!',
        passwordHash: '$2b$10$hashvalue'
      },
      session: {
        accessToken: fakeJwt,
        token: fakeJwt
      },
      nestedArray: [{ raw: `Bearer ${fakeJwt}` }]
    });

    expect(sink.error).toHaveBeenCalledTimes(1);
    const [loggedMessage, loggedContext] = sink.error.mock.calls[0] as [string, Record<string, unknown>];
    const serialized = `${loggedMessage} ${JSON.stringify(loggedContext)}`;

    expect(serialized).not.toContain(fakeJwt);
    expect(serialized).not.toContain('SuperSecretPassword!');
    expect(serialized).not.toContain('$2b$10$hashvalue');
    expect(loggedMessage).toContain('Bearer [REDACTED]');
    expect(loggedContext).toMatchObject({
      headers: {
        Authorization: '[REDACTED]',
        'x-request-id': 'req-1'
      },
      credentials: {
        email: 'carlos.mendoza@rutastock.local',
        password: '[REDACTED]',
        passwordHash: '[REDACTED]'
      },
      session: {
        accessToken: '[REDACTED]',
        token: '[REDACTED]'
      },
      nestedArray: [{ raw: 'Bearer [REDACTED]' }]
    });
  });

  it('handles direct string and circular object sanitization safely', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoxfQ.abc123';
    expect(sanitizeString(`Header: Bearer ${jwt}`)).toBe('Header: Bearer [REDACTED]');

    const cyclic: Record<string, unknown> = { ok: true, password: 'secret' };
    cyclic.self = cyclic;
    const sanitized = sanitizeValue(cyclic) as Record<string, unknown>;
    expect(sanitized.ok).toBe(true);
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.self).toBe('[Circular]');
  });
});

describe('HttpClient', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('injects Bearer token from SessionVault and never logs the raw token', async () => {
    const vault = new SessionVault();
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1MSJ9.sig';
    await vault.saveSession(jwt, {
      userId: 'u1',
      role: 'REPARTIDOR',
      expiresAt: '2026-12-31T00:00:00.000Z',
      initialSyncCompleted: true
    });

    const sink = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn()
    };
    const fetchMock = jest.fn(async () => createMockResponse(200, { ok: true }));

    const client = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      tokenProvider: vault,
      logger: new SanitizedLogger(sink),
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    const data = await client.get<{ ok: boolean }>('/api/auth/me');

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.rutastock.test/api/auth/me');
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${jwt}`);

    const allLogs = JSON.stringify([
      ...sink.debug.mock.calls,
      ...sink.info.mock.calls,
      ...sink.warn.mock.calls,
      ...sink.error.mock.calls
    ]);
    expect(allLogs).not.toContain(jwt);
  });

  it('enforces finite AbortController timeout of 5000 ms for /api/health', async () => {
    jest.useFakeTimers();

    const fetchMock = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted.');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    );

    const client = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      logger: createSilentLogger(),
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    const pending = client.get('/api/health', { authenticated: false, isHealthCheck: true });
    const expectation = expect(pending).rejects.toBeInstanceOf(TimeoutError);

    await jest.advanceTimersByTimeAsync(5000);
    await expectation;
  });

  it('enforces finite AbortController timeout of 10000 ms for standard API calls', async () => {
    jest.useFakeTimers();

    const fetchMock = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abortErr = new Error('The operation was aborted.');
            abortErr.name = 'AbortError';
            reject(abortErr);
          });
        })
    );

    const client = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      logger: createSilentLogger(),
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    const pending = client.get('/api/orders/assigned');
    const expectation = expect(pending).rejects.toBeInstanceOf(TimeoutError);

    await jest.advanceTimersByTimeAsync(9999);
    // Should still be pending until 10000 ms elapses
    await jest.advanceTimersByTimeAsync(1);
    await expectation;
  });

  it('maps HTTP status codes and malformed payloads to typed errors', async () => {
    const cases: Array<{
      status: number;
      body: unknown;
      rawText?: string;
      expectedError: new (...args: never[]) => Error;
    }> = [
      { status: 400, body: { code: 'VALIDATION_ERROR', message: 'Invalid field', details: ['notes required'] }, expectedError: ValidationError },
      { status: 401, body: { code: 'AUTH_UNAUTHORIZED', message: 'Expired token' }, expectedError: UnauthorizedError },
      { status: 403, body: { code: 'AUTH_FORBIDDEN_RESOURCE', message: 'Not your order' }, expectedError: ForbiddenError },
      { status: 404, body: { code: 'RESOURCE_NOT_FOUND', message: 'Order not found' }, expectedError: NotFoundError },
      { status: 409, body: { code: 'ORDER_ALREADY_FINALIZED', message: 'Already delivered' }, expectedError: ConflictError },
      { status: 503, body: { code: 'DATABASE_UNAVAILABLE', message: 'DB down' }, expectedError: BackendUnavailableError },
      { status: 200, body: undefined, rawText: '{invalid-json', expectedError: MalformedPayloadError }
    ];

    for (const testCase of cases) {
      const fetchMock = jest.fn(async () =>
        createMockResponse(testCase.status, testCase.body, testCase.rawText)
      );
      const client = new HttpClient({
        baseUrl: 'https://api.rutastock.test',
        logger: createSilentLogger(),
        fetchImpl: fetchMock as unknown as typeof fetch
      });

      await expect(client.get('/api/orders/1')).rejects.toBeInstanceOf(testCase.expectedError);
    }
  });

  it('maps network failure to NetworkOfflineError when offline and BackendUnavailableError when network is active', async () => {
    const failingFetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });

    const offlineClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      logger: createSilentLogger(),
      fetchImpl: failingFetch as unknown as typeof fetch,
      isNetworkConnected: async () => false
    });
    await expect(offlineClient.get('/api/stores')).rejects.toBeInstanceOf(NetworkOfflineError);

    const backendDownClient = new HttpClient({
      baseUrl: 'https://api.rutastock.test',
      logger: createSilentLogger(),
      fetchImpl: failingFetch as unknown as typeof fetch,
      isNetworkConnected: async () => true
    });
    await expect(backendDownClient.get('/api/stores')).rejects.toBeInstanceOf(BackendUnavailableError);
  });

  it('deduplicates trailing /api in baseUrl when path already starts with /api/', async () => {
    const fetchMock = jest.fn(async () => createMockResponse(200, { ok: true }));
    const client = new HttpClient({
      baseUrl: 'https://rutastock-api.labtorres.me/api/',
      logger: createSilentLogger(),
      fetchImpl: fetchMock as unknown as typeof fetch
    });

    await client.post('/api/auth/login', { email: 'a@b.c', password: 'x' }, { authenticated: false });

    expect(fetchMock).toHaveBeenCalledWith(
      'https://rutastock-api.labtorres.me/api/auth/login',
      expect.any(Object)
    );
  });
});
