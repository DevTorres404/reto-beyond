import { SanitizedLogger } from '../observability/SanitizedLogger';
import {
  BackendUnavailableError,
  ConflictError,
  ForbiddenError,
  HttpError,
  MalformedPayloadError,
  NetworkOfflineError,
  NotFoundError,
  TimeoutError,
  UnauthorizedError,
  ValidationError
} from './HttpErrors';

export {
  BackendUnavailableError,
  ConflictError,
  ForbiddenError,
  HttpError,
  MalformedPayloadError,
  NetworkOfflineError,
  NotFoundError,
  TimeoutError,
  UnauthorizedError,
  ValidationError
};

export const DEFAULT_API_TIMEOUT_MS = 10_000;
export const DEFAULT_HEALTH_TIMEOUT_MS = 5_000;
export const DEFAULT_LOGOUT_TIMEOUT_MS = 2_000;

export interface TokenProvider {
  getAccessToken(): Promise<string | null>;
}

export interface HttpClientConfig {
  baseUrl: string;
  tokenProvider?: TokenProvider;
  logger?: SanitizedLogger;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
  healthTimeoutMs?: number;
  isNetworkConnected?: () => Promise<boolean>;
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  authenticated?: boolean;
  signal?: AbortSignal;
  isHealthCheck?: boolean;
}

interface ParsedErrorBody {
  code?: string;
  message?: string;
  details?: string[];
}

function parseErrorBody(payload: unknown): ParsedErrorBody {
  if (typeof payload !== 'object' || payload === null) {
    return {};
  }
  const record = payload as Record<string, unknown>;
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
    details: Array.isArray(record.details)
      ? record.details.filter((item): item is string => typeof item === 'string')
      : undefined
  };
}

function joinUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (
    normalizedBase.endsWith('/api') &&
    (normalizedPath === '/api' || normalizedPath.startsWith('/api/'))
  ) {
    return `${normalizedBase.slice(0, -4)}${normalizedPath}`;
  }
  return `${normalizedBase}${normalizedPath}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * HTTP client with finite AbortController timeouts, Bearer token injection
 * from SessionVault, typed error classification, and sanitized logging.
 */
export class HttpClient {
  private readonly baseUrl: string;
  private readonly tokenProvider?: TokenProvider;
  private readonly logger: SanitizedLogger;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;
  private readonly healthTimeoutMs: number;
  private readonly isNetworkConnected?: () => Promise<boolean>;

  constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl;
    this.tokenProvider = config.tokenProvider;
    this.logger = config.logger ?? new SanitizedLogger();
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_API_TIMEOUT_MS;
    this.healthTimeoutMs = config.healthTimeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS;
    this.isNetworkConnected = config.isNetworkConnected;
  }

  get<T>(path: string, options: Omit<HttpRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T>(path: string, body?: unknown, options: Omit<HttpRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  put<T>(path: string, body?: unknown, options: Omit<HttpRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  patch<T>(path: string, body?: unknown, options: Omit<HttpRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  delete<T>(path: string, options: Omit<HttpRequestOptions, 'method' | 'body'> = {}): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  async request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const isHealth = options.isHealthCheck === true || path === '/api/health';
    const timeoutMs = options.timeoutMs ?? (isHealth ? this.healthTimeoutMs : this.defaultTimeoutMs);
    const url = joinUrl(this.baseUrl, path);

    if (this.isNetworkConnected) {
      const connected = await this.isNetworkConnected();
      if (!connected) {
        const offlineError = new NetworkOfflineError();
        this.logger.warn(`HTTP ${method} ${path} skipped: device offline`);
        throw offlineError;
      }
    }

    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers
    };

    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (options.authenticated !== false && this.tokenProvider) {
      const token = await this.tokenProvider.getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = (): void => {
      controller.abort();
    };

    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    this.logger.debug(`HTTP ${method} ${path}`, { timeoutMs, headers });

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal
      });
    } catch (error) {
      if (timedOut || isAbortError(error)) {
        const timeoutErr = new TimeoutError(timeoutMs, `HTTP ${method} ${path} timed out after ${timeoutMs} ms`, error);
        this.logger.warn(`HTTP ${method} ${path} timed out`, { timeoutMs });
        throw timeoutErr;
      }

      const mapped = await this.classifyTransportError(error);
      this.logger.warn(`HTTP ${method} ${path} transport failure`, { code: mapped.code, error });
      throw mapped;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }

    const parsedBody = await this.parseResponseBody(response);

    if (!response.ok) {
      const mappedError = this.mapStatusToError(response.status, parsedBody);
      this.logger.warn(`HTTP ${method} ${path} failed with ${response.status}`, {
        statusCode: response.status,
        code: mappedError.code
      });
      throw mappedError;
    }

    return parsedBody as T;
  }

  private async classifyTransportError(error: unknown): Promise<HttpError> {
    if (this.isNetworkConnected) {
      const connected = await this.isNetworkConnected();
      if (connected) {
        return new BackendUnavailableError('Backend could not be reached despite active network', undefined, error);
      }
      return new NetworkOfflineError('Network request failed while offline', error);
    }
    return new NetworkOfflineError('Network request failed', error);
  }

  private async parseResponseBody(response: Response): Promise<unknown> {
    if (response.status === 204) {
      return undefined;
    }

    if (typeof response.text === 'function') {
      const rawText = await response.text();
      if (rawText.trim().length === 0) {
        return undefined;
      }
      try {
        return JSON.parse(rawText) as unknown;
      } catch (error) {
        if (response.ok) {
          throw new MalformedPayloadError('Failed to parse JSON response body', response.status, error);
        }
        return { message: rawText };
      }
    }

    try {
      return (await response.json()) as unknown;
    } catch (error) {
      if (response.ok) {
        throw new MalformedPayloadError('Failed to parse JSON response body', response.status, error);
      }
      return undefined;
    }
  }

  private mapStatusToError(status: number, body: unknown): HttpError {
    const info = parseErrorBody(body);

    switch (status) {
      case 400:
      case 422:
        return new ValidationError(info.message, info.details, info.code);
      case 401:
        return new UnauthorizedError(info.message, info.code);
      case 403:
        return new ForbiddenError(info.message, info.code);
      case 404:
        return new NotFoundError(info.message, info.code);
      case 409:
        return new ConflictError(info.message, info.code);
      case 502:
      case 503:
      case 504:
        return new BackendUnavailableError(
          info.message ?? `Backend unavailable (HTTP ${status})`,
          status
        );
      default:
        return new HttpError(info.message ?? `HTTP request failed with status ${status}`, {
          code: info.code ?? (status >= 500 ? 'INTERNAL_SERVER_ERROR' : 'HTTP_ERROR'),
          statusCode: status,
          details: info.details
        });
    }
  }
}
