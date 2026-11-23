import { config } from 'dotenv';
import { z } from 'zod';
config({ path: '../../.env', quiet: true });

export const env = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  DASHBOARD_URL: z.url().transform(value => new URL(value).origin),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3003),
}).parse(process.env);

if (process.env.NODE_ENV === 'production' && !env.DASHBOARD_URL.startsWith('https:')) {
  throw new Error('Production requires an HTTPS dashboard URL');
}

