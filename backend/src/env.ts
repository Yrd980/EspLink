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
  AUTHING_AUDIENCE: optionalString,
  ARTIFACT_STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  ARTIFACT_LOCAL_DIR: z.string().default('tmp/artifacts'),
});

export const env = envSchema.parse(process.env);
