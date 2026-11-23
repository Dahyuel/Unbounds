import { config } from 'dotenv';
import { z } from 'zod';
config({ path: '../../.env', quiet: true });

export const env = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  DASHBOARD_URL: z.url().transform(value => new URL(value).origin),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3003),
  RAG_ENGINE_URL: z.url().default('http://127.0.0.1:8000'),
  RAG_ENGINE_TOKEN: z.string().default('').refine(value => value === '' || value.length >= 32, 'RAG_ENGINE_TOKEN must be at least 32 characters'),
  OPENROUTER_MODEL: z.string().default('openai/gpt-6-luna'),
}).parse(process.env);

if (process.env.NODE_ENV === 'production' && !env.DASHBOARD_URL.startsWith('https:')) {
  throw new Error('Production requires an HTTPS dashboard URL');
}

