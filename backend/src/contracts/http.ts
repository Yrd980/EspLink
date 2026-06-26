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

export const DeviceSummarySchema = z.object({
  id: z.string().uuid(),
  hardwareId: z.string(),
  displayName: z.string().nullable(),
  boardType: z.string().nullable(),
  firmwareVersion: z.string().nullable(),
  isOnline: z.boolean(),
  lastSeenAt: z.string().datetime().nullable(),
  activeCaseVersionId: z.string().uuid().nullable(),
});
export type DeviceSummary = z.infer<typeof DeviceSummarySchema>;

export const DeviceListResponseSchema = createPaginatedResponseSchema(DeviceSummarySchema);
export type DeviceListResponse = z.infer<typeof DeviceListResponseSchema>;

export const CreateProvisioningSessionResponseSchema = z.object({
  id: z.string().uuid(),
  expiresAt: z.string().datetime(),
  expiresInSeconds: z.literal(600),
});
export type CreateProvisioningSessionResponse = z.infer<
  typeof CreateProvisioningSessionResponseSchema
>;

export const RegisterDeviceRequestSchema = z.object({
  hardwareId: z.string().min(1).max(128),
  provisioningSessionId: z.string().uuid(),
  boardType: z.string().min(1).max(64).optional(),
  firmwareVersion: z.string().min(1).max(64).optional(),
  displayName: z.string().min(1).max(255).optional(),
});
export type RegisterDeviceRequest = z.infer<typeof RegisterDeviceRequestSchema>;

export const RegisterDeviceResponseSchema = z.object({
  device: z.object({
    id: z.string().uuid(),
    hardwareId: z.string(),
    boardType: z.string().nullable(),
    firmwareVersion: z.string().nullable(),
    isBound: z.boolean(),
  }),
  credential: z.object({
    id: z.string().uuid(),
    token: z.string(),
  }),
});
export type RegisterDeviceResponse = z.infer<typeof RegisterDeviceResponseSchema>;

export const BindDeviceRequestSchema = z.object({
  provisioningSessionId: z.string().uuid(),
});
export type BindDeviceRequest = z.infer<typeof BindDeviceRequestSchema>;

export const BindDeviceResponseSchema = z.object({
  device: DeviceSummarySchema,
});
export type BindDeviceResponse = z.infer<typeof BindDeviceResponseSchema>;
