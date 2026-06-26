import { zValidator } from '@hono/zod-validator';
import type { ZodSchema } from 'zod';
import { ApiError } from './api-error';

export function jsonValidator<T extends ZodSchema>(schema: T) {
  return zValidator('json', schema, (result) => {
    if (!result.success) {
      throw new ApiError(400, 'validation_failed', 'Request body validation failed', {
        issues: result.error.issues,
      });
    }
  });
}
