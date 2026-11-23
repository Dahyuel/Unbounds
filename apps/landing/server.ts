import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import { createServer } from 'node:http';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import path from 'path';
import {
  checkDatabaseHealth,
  DuplicateEmailError,
  getDb,
  insertEarlyAccessRegistration,
} from './server/db.ts';

const PORT = Number(process.env.PORT) || 3001;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral per-process salt for one-way IP hashing (privacy-preserving rate/abuse records)
const IP_HASH_SALT = crypto.randomBytes(16).toString('hex');

// Sliding-window in-memory rate limiter for /api/early-access
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_MAX_REQUESTS = 5;
const rateBuckets = new Map<string, number[]>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(`${IP_HASH_SALT}:${ip}`).digest('hex').slice(0, 24);
}

function isRateLimited(ipKey: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;

  // Periodic cleanup to keep memory bounded
  if (rateBuckets.size > 5000) {
    for (const [key, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        rateBuckets.delete(key);
      } else {
        rateBuckets.set(key, fresh);
      }
    }
  }

  const existing = (rateBuckets.get(ipKey) ?? []).filter((ts) => ts > cutoff);
  if (existing.length >= RATE_MAX_REQUESTS) {
    const oldest = existing[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    rateBuckets.set(ipKey, existing);
    return { limited: true, retryAfterSec };
  }

  existing.push(now);
  rateBuckets.set(ipKey, existing);
  return { limited: false, retryAfterSec: 0 };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeFullName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // Remove control characters and collapse excess internal whitespace
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 2 || cleaned.length > 120) return null;
  return cleaned;
}

function sanitizeAndNormalizeEmail(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized.length < 5 || normalized.length > 254) return null;
  if (!EMAIL_REGEX.test(normalized)) return null;
  return normalized;
}

function validateAndNormalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('+') || trimmed.length < 7 || trimmed.length > 24) {
    return null;
  }
  const parsed = parsePhoneNumberFromString(trimmed);
  if (!parsed || !parsed.isValid()) {
    return null;
  }
  return parsed.number; // Strict E.164 format e.g. +201001234567
}

async function startServer() {
  // Initialize database schema eagerly on startup so DB failures surface immediately
  getDb();

  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (avoid X-Frame-Options to remain compatible with preview iframes)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    try {
      const dbOk = checkDatabaseHealth();
      if (!dbOk) {
        return res.status(503).json({ ok: false, error: 'Database unavailable.' });
      }
      return res.json({ ok: true });
    } catch {
      return res.status(503).json({ ok: false, error: 'Service health check failed.' });
    }
  });

  app.post('/api/early-access', (req: Request, res: Response) => {
    try {
      const ip = getClientIp(req);
      const ipHash = hashIp(ip);

      const rateStatus = isRateLimited(ipHash);
      if (rateStatus.limited) {
        res.setHeader('Retry-After', String(rateStatus.retryAfterSec));
        return res.status(429).json({
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Too many registration attempts. Please wait a few minutes and try again.',
        });
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        return res.status(400).json({
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'Please provide your full name, email address, and phone number.',
        });
      }

      const { fullName, email, phone, website } = req.body as Record<string, unknown>;

      // Honeypot check to quietly block automated spam submissions
      if (typeof website === 'string' && website.trim().length > 0) {
        return res.status(400).json({
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Unable to process your submission. Please try again.',
        });
      }

      const fieldErrors: Record<string, string> = {};

      const cleanName = sanitizeFullName(fullName);
      if (!cleanName) {
        fieldErrors.fullName = 'Please enter your full name (2 to 120 characters).';
      }

      const normalizedEmail = sanitizeAndNormalizeEmail(email);
      if (!normalizedEmail) {
        fieldErrors.email = 'Please enter a valid work or personal email address.';
      }

      const normalizedPhone = validateAndNormalizePhone(phone);
      if (!normalizedPhone) {
        fieldErrors.phone = 'Please enter a valid international phone number including country code.';
      }

      if (Object.keys(fieldErrors).length > 0) {
        return res.status(400).json({
          ok: false,
          code: 'VALIDATION_ERROR',
          message: 'Please review the highlighted fields and try again.',
          fieldErrors,
        });
      }

      const saved = insertEarlyAccessRegistration({
        fullName: cleanName!,
        email: normalizedEmail!,
        phone: normalizedPhone!,
        ipHash,
      });

      return res.status(201).json({
        ok: true,
        message: "You're on the list! We'll reach out with updates about Unbounds early access.",
        registration: {
          fullName: saved.fullName,
          email: saved.email,
          phone: saved.phone,
          createdAt: saved.createdAt,
        },
      });
    } catch (err: unknown) {
      if (err instanceof DuplicateEmailError) {
        return res.status(409).json({
          ok: false,
          code: 'DUPLICATE_EMAIL',
          message: 'This email address is already registered for Unbounds early access.',
          fieldErrors: {
            email: 'This email address is already on the early-access list.',
          },
        });
      }

      console.error('[early-access] Persistence failure:', err instanceof Error ? err.message : 'Unknown error');
      return res.status(500).json({
        ok: false,
        code: 'STORAGE_ERROR',
        message: 'We could not complete your registration right now. Please try again shortly.',
      });
    }
  });

  // Catch invalid JSON syntax errors cleanly
  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({
        ok: false,
        code: 'INVALID_JSON',
        message: 'Invalid request format.',
      });
    }
    return next(err);
  });

  const httpServer = createServer(app);
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, ws: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));

    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  httpServer.listen(PORT, '127.0.0.1', () => {
    console.log(`Unbounds server listening on http://127.0.0.1:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start Unbounds server:', error);
  process.exit(1);
});


