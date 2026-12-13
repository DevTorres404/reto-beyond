import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorResponse,
} from '../interfaces/api-error-response.interface';
import { SanitizedLoggerService } from '../logger/sanitized-logger.service';

interface ParsedHttpError {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  details?: string[];
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: SanitizedLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request.originalUrl || request.url || '/';

    const parsed = this.parseException(exception);
    const errorResponse: ApiErrorResponse = {
      statusCode: parsed.statusCode,
      code: parsed.code,
      message: parsed.message,
      ...(parsed.details ? { details: parsed.details } : {}),
      timestamp: new Date().toISOString(),
      path,
    };

    this.logger.error('HTTP request failed', {
      method: request.method,
      path,
      statusCode: parsed.statusCode,
      code: parsed.code,
      headers: request.headers,
      body: request.body,
      error: exception,
    });

    response.status(parsed.statusCode).json(errorResponse);
  }

  private parseException(exception: unknown): ParsedHttpError {
    if (!(exception instanceof HttpException)) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      };
    }

    const statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    if (typeof exceptionResponse === 'string') {
      return {
        statusCode,
        code: this.defaultCodeForStatus(statusCode),
        message: exceptionResponse,
      };
    }

    if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const payload = exceptionResponse as Record<string, unknown>;
      const code = this.isApiErrorCode(payload.code)
        ? payload.code
        : this.defaultCodeForStatus(statusCode);

      if (Array.isArray(payload.message)) {
        return {
          statusCode,
          code,
          message: 'Validation failed',
          details: payload.message.map((item) => String(item)),
        };
      }

      const message =
        typeof payload.message === 'string' && payload.message.length > 0
          ? payload.message
          : this.defaultMessageForStatus(statusCode);

      const details = Array.isArray(payload.details)
        ? payload.details.map((item) => String(item))
        : undefined;

      return {
        statusCode,
        code,
        message,
        ...(details ? { details } : {}),
      };
    }

    return {
      statusCode,
      code: this.defaultCodeForStatus(statusCode),
      message: this.defaultMessageForStatus(statusCode),
    };
  }

  private isApiErrorCode(value: unknown): value is ApiErrorCode {
    return (
      typeof value === 'string' &&
      (API_ERROR_CODES as readonly string[]).includes(value)
    );
  }

  private defaultCodeForStatus(statusCode: number): ApiErrorCode {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'VALIDATION_ERROR';
      case HttpStatus.UNAUTHORIZED:
        return 'AUTH_UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'AUTH_FORBIDDEN_RESOURCE';
      case HttpStatus.NOT_FOUND:
        return 'RESOURCE_NOT_FOUND';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'DATABASE_UNAVAILABLE';
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }

  private defaultMessageForStatus(statusCode: number): string {
    switch (statusCode) {
      case HttpStatus.BAD_REQUEST:
        return 'Validation failed';
      case HttpStatus.UNAUTHORIZED:
        return 'Unauthorized';
      case HttpStatus.FORBIDDEN:
        return 'Forbidden resource';
      case HttpStatus.NOT_FOUND:
        return 'Resource not found';
      case HttpStatus.SERVICE_UNAVAILABLE:
        return 'Service unavailable';
      default:
        return 'Internal server error';
    }
  }
}
