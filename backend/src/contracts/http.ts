import { z } from './zod';
import { AdminPermissionSchema, ApiErrorCodeSchema } from './enums';

export const ApiErrorSchema = z.object({
  code: ApiErrorCodeSchema,
  message: z.string(),
  requestId: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;

export const PageInfoSchema = z.object({
  nextCursor: z.string().nullable(),
  hasNextPage: z.boolean(),
});

export const createPaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    items: z.array(itemSchema),
    pageInfo: PageInfoSchema,
  });

export const RequestIdHeaderSchema = z.object({
  'x-request-id': z.string().optional(),
});

export const AuthMeResponseSchema = z.object({
  user: z.object({
    id: z.string().uuid(),
    displayName: z.string().nullable(),
    avatarUrl: z.string().url().nullable(),
  }),
  externalIdentity: z.object({
    id: z.string().uuid(),
    provider: z.literal('authing'),
    authingSubject: z.string(),
  }),
});
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;

export const AdminAuthMeResponseSchema = z.object({
  admin: z.object({
    userId: z.string().uuid(),
    authingSubject: z.string(),
    permissions: z.array(AdminPermissionSchema),
  }),
});
export type AdminAuthMeResponse = z.infer<typeof AdminAuthMeResponseSchema>;
