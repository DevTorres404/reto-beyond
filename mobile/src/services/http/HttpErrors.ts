export interface HttpErrorOptions {
  code?: string;
  statusCode?: number;
  details?: string[];
  cause?: unknown;
}

export class HttpError extends Error {
  readonly code: string;
  readonly statusCode?: number;
  readonly details?: string[];
  readonly cause?: unknown;

  constructor(message: string, options: HttpErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.code = options.code ?? 'HTTP_ERROR';
    this.statusCode = options.statusCode;
    this.details = options.details;
    this.cause = options.cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class NetworkOfflineError extends HttpError {
  constructor(message = 'No network connection available', cause?: unknown) {
    super(message, { code: 'NETWORK_OFFLINE', cause });
  }
}

export class TimeoutError extends HttpError {
  readonly timeoutMs: number;

  constructor(timeoutMs: number, message = `Request timed out after ${timeoutMs} ms`, cause?: unknown) {
    super(message, { code: 'REQUEST_TIMEOUT', cause });
    this.timeoutMs = timeoutMs;
  }
}

export class BackendUnavailableError extends HttpError {
  constructor(message = 'Backend service is unavailable', statusCode?: number, cause?: unknown) {
    super(message, { code: 'BACKEND_UNAVAILABLE', statusCode, cause });
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = 'Authentication required or session expired', code = 'AUTH_UNAUTHORIZED') {
    super(message, { code, statusCode: 401 });
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = 'Access to the requested resource is forbidden', code = 'AUTH_FORBIDDEN_RESOURCE') {
    super(message, { code, statusCode: 403 });
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Requested resource was not found', code = 'RESOURCE_NOT_FOUND') {
    super(message, { code, statusCode: 404 });
  }
}

export class ConflictError extends HttpError {
  constructor(message = 'Request conflicted with current server state', code = 'CONFLICT') {
    super(message, { code, statusCode: 409 });
  }
}

export class ValidationError extends HttpError {
  constructor(message = 'Request validation failed', details?: string[], code = 'VALIDATION_ERROR') {
    super(message, { code, statusCode: 400, details });
  }
}

export class MalformedPayloadError extends HttpError {
  constructor(message = 'Server returned a malformed JSON payload', statusCode?: number, cause?: unknown) {
    super(message, { code: 'MALFORMED_PAYLOAD', statusCode, cause });
  }
}
