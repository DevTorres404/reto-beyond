export const API_ERROR_CODES = [
  'AUTH_INVALID_CREDENTIALS',
  'AUTH_UNAUTHORIZED',
  'AUTH_FORBIDDEN_RESOURCE',
  'VALIDATION_ERROR',
  'RESOURCE_NOT_FOUND',
  'ORDER_ALREADY_FINALIZED',
  'IDEMPOTENCY_KEY_MISMATCH',
  'DATABASE_UNAVAILABLE',
  'INTERNAL_SERVER_ERROR',
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorResponse {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  details?: string[];
  timestamp: string;
  path: string;
}
