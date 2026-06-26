import { z } from './zod';

export const PublicationLifecycleStatusSchema = z.enum([
  'draft',
  'published',
  'disabled',
  'archived',
]);
export type PublicationLifecycleStatus = z.infer<typeof PublicationLifecycleStatusSchema>;

export const AdminPermissionSchema = z.enum([
  'cases:manage',
  'recommendations:manage',
  'devices:read',
  'devices:manage',
  'ota:manage',
  'users:read',
  'audit:read',
]);
export type AdminPermission = z.infer<typeof AdminPermissionSchema>;

export const RecommendationCtaTypeSchema = z.enum([
  'external_url',
  'contact_text',
  'contact_qr',
]);
export type RecommendationCtaType = z.infer<typeof RecommendationCtaTypeSchema>;

export const CaseDeploymentStatusSchema = z.enum([
  'queued',
  'sent_to_device',
  'downloading',
  'applying',
  'succeeded',
  'failed',
]);
export type CaseDeploymentStatus = z.infer<typeof CaseDeploymentStatusSchema>;

export const CaseCompatibilityFailureReasonSchema = z.enum([
  'firmware_too_low',
  'board_unsupported',
  'capability_missing',
  'case_inactive',
  'case_version_unavailable',
  'artifact_unavailable',
  'device_not_owned',
  'device_capability_unknown',
]);
export type CaseCompatibilityFailureReason = z.infer<
  typeof CaseCompatibilityFailureReasonSchema
>;

export const ApiErrorCodeSchema = z.enum([
  'unauthorized',
  'forbidden',
  'validation_failed',
  'not_found',
  'conflict',
  'internal_error',
  'device_offline',
  'deployment_in_progress',
  'compatibility_failed',
  'provisioning_session_expired',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;
