'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { api, ApiFailure } from '../lib/api';
import { Button } from '../components/ui';

export function AuthForm({ signup }: { signup: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError('');
    try {
      await api(signup ? 'auth/sign-up/email' : 'auth/sign-in/email', data);
      window.location.replace('/dashboard');
    } catch (failure) {
      setError(failure instanceof ApiFailure && failure.status === 429
        ? 'Too many attempts. Please wait a moment and try again.'
        : signup ? 'We couldn’t create your account. Check your details or try logging in.' : 'We couldn’t log you in. Check your email and password, then try again.');
    } finally { setBusy(false); }
  }

  return <main className="auth-page">
    <div className="auth-background" aria-hidden="true" />
    <div className="auth-shell">
      <Link href="/" className="auth-brand" aria-label="Unbounds home"><img src="/brand/unbounds-logo-original-color.png" alt="Unbounds" /></Link>
      <section className="auth-card">
        <div className="auth-story"><div className="auth-story-content"><p className="eyebrow">ENTERPRISE AI SECURITY</p><h1>Secure AI.<br /><em>Without boundaries.</em></h1><p>One clear workspace for AI security, governance, and your team.</p><span className="auth-story-badge"><span /> Private workspace · Built for your team</span></div><div className="auth-story-glow" /></div>
        <div className="auth-form-side"><div className="auth-form-heading"><span className="auth-mobile-mark">U</span><p className="eyebrow">{signup ? 'GET STARTED' : 'WELCOME BACK'}</p><h2>{signup ? 'Create your account' : 'Sign in to Unbounds'}</h2><p>{signup ? 'Set up your secure workspace in a few steps.' : 'Continue to your secure workspace.'}</p></div>
          <form onSubmit={submit} className="auth-form">
            {signup && <label>Full name<input name="name" autoComplete="name" placeholder="Your name" required maxLength={120} /></label>}
            <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label>
            <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'At least 12 characters' : 'Enter your password'} minLength={signup ? 12 : undefined} maxLength={128} required /></label>
            {error && <p role="alert" className="auth-error">{error}</p>}
            <Button disabled={busy} className="auth-submit">{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}<span aria-hidden="true">→</span></Button>
          </form>
          <p className="auth-switch">{signup ? 'Already have an account?' : 'New to Unbounds?'} <Link href={signup ? '/login' : '/signup'}>{signup ? 'Sign in' : 'Create an account'}</Link></p>
          <p className="auth-legal">Your workspace is protected by secure account authentication.</p>
        </div>
      </section>
      <p className="auth-copyright">© {new Date().getFullYear()} Unbounds · Enterprise AI security</p>
    </div>
  </main>;
}
