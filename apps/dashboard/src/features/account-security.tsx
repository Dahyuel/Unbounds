'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';

type Enrollment = { totpURI: string; secret: string; backupCodes: string[] };

export function AccountSecurity() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let live = true;
    api<{ twoFactorEnabled?: boolean }>('v1/me', undefined, 'GET')
      .then(user => { if (live) setEnabled(user.twoFactorEnabled === true); })
      .catch(() => { if (live) setError('Could not load security status. Refresh the page or sign in again.'); });
    return () => { live = false; };
  }, []);

  async function startEnrollment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage(''); setBackupCodes(null);
    try {
      const result = await api<{ totpURI: string; backupCodes: string[] }>('auth/two-factor/enable', { password, issuer: 'Unbounds', method: 'totp' });
      const parsed = new URL(result.totpURI);
      const secret = parsed.searchParams.get('secret');
      if (parsed.protocol !== 'otpauth:' || parsed.hostname !== 'totp' || !secret) throw new Error('Invalid TOTP setup URI');
      if (!Array.isArray(result.backupCodes) || result.backupCodes.length === 0) throw new Error('Recovery codes were not returned by the configured authenticator service');
      setEnrollment({ totpURI: result.totpURI, secret, backupCodes: result.backupCodes }); setPassword('');
    } catch { setError('Could not start authenticator setup. Check your password and try again.'); }
    finally { setBusy(false); }
  }

  async function verifyAndCreateCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await api('auth/two-factor/verify-totp', { code: code.trim(), trustDevice: false });
      setEnabled(true); setBackupCodes(enrollment?.backupCodes ?? []); setEnrollment(null); setCode(''); setPassword('');
      setMessage('Two-factor authentication is enabled. Save these recovery codes now; they are shown only in this page session.');
    } catch { setError('The code was not accepted, or recovery codes could not be created. If two-factor is now enabled, use “Generate recovery codes” below.'); }
    finally { setBusy(false); }
  }

  async function regenerateCodes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const result = await api<{ backupCodes: string[] }>('auth/two-factor/generate-backup-codes', { password });
      setBackupCodes(result.backupCodes); setPassword(''); setMessage('New recovery codes generated. Previous codes have been replaced. Save these now.');
    } catch { setError('Could not generate recovery codes. Check your password and try again.'); }
    finally { setBusy(false); }
  }

  async function disable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await api('auth/two-factor/disable', { password });
      setEnabled(false); setPassword(''); setBackupCodes(null); setEnrollment(null); setMessage('Two-factor authentication has been disabled.');
    } catch { setError('Could not disable two-factor authentication. Check your password and try again.'); }
    finally { setBusy(false); }
  }

  return <main className="ub-canvas ub-stack">
    <header className="ub-page-head"><div><h1>Account security</h1><p>Set up an authenticator app and recovery codes for this account.</p></div><Link className="ub-btn-secondary" href="/dashboard/settings">Back to settings</Link></header>
    {error && <p role="alert" className="ub-alert ub-alert-error">{error}</p>}{message && <p role="status" className="ub-alert">{message}</p>}
    <section className="ub-card" aria-labelledby="mfa-heading"><h2 id="mfa-heading">Authenticator-based two-factor authentication</h2>
      {enabled === null ? <p role="status">Loading security status…</p> : enabled ? <>
        <p>Two-factor authentication is enabled. Recovery codes are sensitive and can each be used once.</p>
        <form method="post" onSubmit={regenerateCodes} className="ub-settings-form"><label htmlFor="recovery-password">Confirm password to generate new recovery codes</label><input id="recovery-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button className="ub-btn-secondary" disabled={busy}>{busy ? 'Please wait…' : 'Generate recovery codes'}</button></form>
        <form method="post" onSubmit={disable} className="ub-settings-form"><label htmlFor="disable-password">Confirm password to disable</label><input id="disable-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button className="ub-btn-secondary" disabled={busy}>{busy ? 'Please wait…' : 'Disable two-factor authentication'}</button></form>
      </> : enrollment ? <>
        <p>In your authenticator app, add an account manually with this secret. Keep this page private. The QR is intentionally not sent to a third party.</p>
        <label htmlFor="totp-secret">Manual setup key</label><code id="totp-secret" className="ub-secret-value">{enrollment.secret}</code>
        <details><summary>Show authenticator URI</summary><code className="ub-secret-value">{enrollment.totpURI}</code></details>
        <form method="post" onSubmit={verifyAndCreateCodes} className="ub-settings-form"><label htmlFor="enroll-code">Enter the current 6-digit authenticator code to confirm setup</label><input id="enroll-code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} pattern="[0-9]{6}" value={code} onChange={e => setCode(e.target.value)} /><button className="ub-btn-primary" disabled={busy}>{busy ? 'Verifying…' : 'Verify code and show recovery codes'}</button><button type="button" className="ub-btn-secondary" onClick={() => { setEnrollment(null); setCode(''); setPassword(''); }}>Cancel setup</button></form>
      </> : <form method="post" onSubmit={startEnrollment} className="ub-settings-form"><p>Use any authenticator app that supports standard TOTP. You will need to verify a code before recovery codes are generated.</p><label htmlFor="setup-password">Confirm password to begin</label><input id="setup-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /><button className="ub-btn-primary" disabled={busy}>{busy ? 'Starting…' : 'Set up authenticator'}</button></form>}
    </section>
    {backupCodes && <section className="ub-card" aria-labelledby="codes-heading"><h2 id="codes-heading">Save your recovery codes</h2><p>Store these somewhere secure. They are kept only in page memory and disappear when you leave or reload.</p><ul className="ub-recovery-codes">{backupCodes.map((item, i) => <li key={`${i}-${item}`}><code>{item}</code></li>)}</ul><button className="ub-btn-secondary" onClick={() => setBackupCodes(null)}>Hide recovery codes</button></section>}
  </main>;
}
