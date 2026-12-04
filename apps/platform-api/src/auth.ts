import { betterAuth } from 'better-auth';
import { twoFactor } from 'better-auth/plugins';
import pg from 'pg';
import { env } from './config.js';

export const db = new pg.Pool({ connectionString: env.DATABASE_URL });
export const auth = betterAuth({
  database: db,
  baseURL: env.DASHBOARD_URL,
  trustedOrigins: [env.DASHBOARD_URL],
  secret: env.BETTER_AUTH_SECRET,
  advanced: { useSecureCookies: process.env.NODE_ENV === 'production' },
  emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
  session: { expiresIn: 86400, updateAge: 3600 },
  plugins: [twoFactor({
    issuer: 'Unbounds',
    skipVerificationOnEnable: false,
    allowPasswordless: false,
    trustDeviceMaxAge: 0,
    backupCodeOptions: { storeBackupCodes: 'encrypted' },
  })],
  rateLimit: { enabled: true, window: 60, max: 60, customRules: { '/sign-in/email': { window: 60, max: 5 } } },
});

