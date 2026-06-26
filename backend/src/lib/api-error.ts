import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiErrorCode } from '../contracts/enums';

export class ApiError extends Error {
  readonly status: ContentfulStatusCode;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    status: ContentfulStatusCode,
    code: ApiErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getRequestId(c: Context) {
  return c.get('requestId') as string | undefined;
}

export function jsonApiError(c: Context, error: ApiError) {
  return c.json(
    {
      code: error.code,
      message: error.message,
      requestId: getRequestId(c) ?? 'unknown',
      ...(error.details ? { details: error.details } : {}),
    },
    error.status,
  );
}

