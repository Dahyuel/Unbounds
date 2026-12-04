'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiFailure } from '../lib/api';

function AccountIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6 0 9.5 7 9.5 7a17.6 17.6 0 0 1-2.16 3.19" />
      <path d="M6.61 6.61A17.7 17.7 0 0 0 2.5 12s3.5 7 9.5 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="3" y1="3" x2="21" y2="21" />
    </svg>
  );
}

function EnterIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  );
}

export function AuthForm({ signup }: { signup: boolean }) {
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showcaseFailed, setShowcaseFailed] = useState(false);
  const [twoFactor, setTwoFactor] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [backupCodeMode, setBackupCodeMode] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const result = await api<{ twoFactorRedirect?: boolean }>(signup ? 'auth/sign-up/email' : 'auth/sign-in/email', data);
      if (result.twoFactorRedirect) {
        setTwoFactor(true);
        return;
      }
      window.location.replace('/dashboard');
    } catch (failure) {
      setError(
        failure instanceof ApiFailure && failure.status === 429
          ? 'Too many attempts. Please wait a moment and try again.'
          : signup
            ? 'We couldn’t create your account. Check your details or try logging in.'
            : 'We couldn’t log you in. Check your email and password, then try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function verifySecondFactor(event: FormEvent<HTMLFormElement>, backup = false) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(backup ? 'auth/two-factor/verify-backup-code' : 'auth/two-factor/verify-totp', {
        code: twoFactorCode.trim(), trustDevice: false,
      });
      window.location.replace('/dashboard');
    } catch {
      setError('That verification code could not be accepted. Check it and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-ambient" aria-hidden="true" />
      <section className="auth-card" aria-label={signup ? 'Create account' : 'Sign in'}>
        <div className="auth-showcase">
          <p className="auth-showcase-caption">
            Enterprise AI security made clear — protect prompts and assess RAG.
          </p>

          <div className="auth-showcase-hero">
            <div className="auth-rings" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <h1>
              {signup ? (
                <>
                  Protect every
                  <br />
                  AI interaction
                </>
              ) : (
                <>
                  Secure
                  <br />
                  your AI
                </>
              )}
            </h1>
          </div>

          <div className="auth-showcase-media">
            {!showcaseFailed ? (
              <img
                src="/brand/auth-phone-showcase.jpg"
                alt="Unbounds AI security overview preview on a mobile device"
                referrerPolicy="no-referrer"
                onError={() => setShowcaseFailed(true)}
              />
            ) : (
              <div className="auth-showcase-fallback" aria-hidden="true">
                <div className="auth-fallback-card">
                  <span>Unbounds Workspace</span>
                  <strong>AI Security Posture</strong>
                  <div className="auth-fallback-bars">
                    <i style={{ height: '42%' }} />
                    <i style={{ height: '64%' }} />
                    <i style={{ height: '50%' }} />
                    <i style={{ height: '84%' }} />
                    <i style={{ height: '68%' }} />
                    <i style={{ height: '92%' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="auth-panel">
          <header className="auth-panel-top">
            <Link href="/" className="auth-logo-link" aria-label="Unbounds home">
              <img src="/brand/unbounds-logo-original-color.png" alt="Unbounds" referrerPolicy="no-referrer" />
            </Link>
            <Link href={signup ? '/login' : '/signup'} className="auth-top-switch">
              <AccountIcon />
              <span>{signup ? 'Sign In' : 'Sign Up'}</span>
            </Link>
          </header>

          <div className="auth-form-wrap">
            <h2>{twoFactor ? 'Verify it’s you' : signup ? 'Sign Up' : 'Sign In'}</h2>

            {twoFactor ? (
              <form method="post" onSubmit={event => verifySecondFactor(event, backupCodeMode)} className="auth-form">
                <p>{backupCodeMode ? 'Enter one unused recovery code.' : 'Enter the current code from your authenticator app. This browser will not be remembered.'}</p>
                <div className="auth-field">
                  <label htmlFor="auth-totp-code" className="sr-only">{backupCodeMode ? 'Recovery code' : 'Authenticator code'}</label>
                  <input id="auth-totp-code" inputMode={backupCodeMode ? 'text' : 'numeric'} autoComplete={backupCodeMode ? 'off' : 'one-time-code'} value={twoFactorCode} onChange={event => setTwoFactorCode(event.target.value)} required maxLength={backupCodeMode ? 32 : 16} placeholder={backupCodeMode ? 'Recovery code' : '6-digit code'} />
                </div>
                {error && <p role="alert" className="auth-error">{error}</p>}
                <button type="submit" disabled={!hydrated || busy} className="auth-submit-pill">{busy ? 'Please wait…' : 'Verify code'}</button>
                <button type="button" className="auth-accent-link" onClick={() => { setTwoFactorCode(''); setError(''); setTwoFactor(false); }}>Back to sign in</button>
                <button type="button" className="auth-accent-link" onClick={() => { setBackupCodeMode(value => !value); setTwoFactorCode(''); setError(''); }}>{backupCodeMode ? 'Use authenticator app instead' : 'Use a recovery code'}</button>
              </form>
            ) : (

            <form method="post" onSubmit={submit} className="auth-form">
              {signup && (
                <div className="auth-field">
                  <label htmlFor="auth-name" className="sr-only">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    name="name"
                    autoComplete="name"
                    placeholder="Full name"
                    required
                    maxLength={120}
                  />
                </div>
              )}

              <div className="auth-field">
                <label htmlFor="auth-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Email address"
                  required
                />
              </div>

              <div className="auth-field auth-password-field">
                <label htmlFor="auth-password" className="sr-only">
                  Password
                </label>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  placeholder={signup ? 'Password (min. 12 characters)' : 'Password'}
                  minLength={signup ? 12 : undefined}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>

              {!signup ? (
                <div className="auth-help-row">
                  <button
                    type="button"
                    className="auth-accent-link"
                    onClick={() => setShowHelp(value => !value)}
                    aria-expanded={showHelp}
                  >
                    Trouble signing in?
                  </button>
                  {showHelp && (
                    <p className="auth-help-note">
                      This sign-in screen does not offer password reset. New to Unbounds?{' '}
                      <Link href="/signup">Create an account</Link>.
                    </p>
                  )}
                </div>
              ) : (
                <p className="auth-password-hint">Use at least 12 characters for your workspace password.</p>
              )}

              {error && (
                <p role="alert" className="auth-error">
                  {error}
                </p>
              )}

              <button type="submit" disabled={!hydrated || busy} className="auth-submit-pill">
                <EnterIcon />
                <span>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign In'}</span>
              </button>
            </form>
            )}
          </div>

          <footer className="auth-panel-footer">
            <span>© {new Date().getFullYear()} Unbounds</span>
            <div className="auth-footer-links">
              {signup ? (
                <Link href="/login">Sign in</Link>
              ) : (
                <Link href="/signup">Create an account</Link>
              )}
            </div>
          </footer>
        </div>
      </section>
    </main>
  );
}
