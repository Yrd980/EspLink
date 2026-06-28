import 'dotenv/config';
import { z } from 'zod';

const optionalUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().url().optional(),
);

const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8088),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().optional(),
  PUBLIC_BASE_URL: optionalUrl,
  AUTHING_ISSUER: optionalUrl,
  AUTHING_JWKS_URI: optionalUrl,
  AUTHING_AUDIENCE: optionalString,
  AUTHING_CLIENT_ID: optionalString,
  AUTHING_CLIENT_SECRET: optionalString,
  AUTHING_TOKEN_ENDPOINT: optionalUrl,
  AUTHING_ALGORITHMS: z.string().default('RS256'),
  AUTHING_PERMISSION_CLAIM: z.string().default('permissions'),
  DEV_AUTH_TOKEN: optionalString,
  DEV_AUTH_SUBJECT: z.string().default('dev-mobile-user'),
  DEV_AUTH_PERMISSIONS: optionalString,
  ARTIFACT_STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  ARTIFACT_LOCAL_DIR: z.string().default('tmp/artifacts'),
});

export const env = envSchema.parse(process.env);
