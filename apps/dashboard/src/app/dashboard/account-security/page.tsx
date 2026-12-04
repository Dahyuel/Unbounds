import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AccountSecurity } from '../../../features/account-security';
import { getSessionUserByToken, SESSION_COOKIE_NAME } from '../../../lib/mock-platform';

export default async function AccountSecurityPage() {
  const store = await cookies();
  const cookie = store.toString();
  if (process.env.PLATFORM_API_URL && cookie) {
    let unauthorized = false;
    try {
      const response = await fetch(new URL('/api/v1/me', process.env.PLATFORM_API_URL), {
        headers: { cookie }, cache: 'no-store', signal: AbortSignal.timeout(800),
      });
      unauthorized = response.status === 401;
      if (response.ok) return <AccountSecurity />;
    } catch { /* Platform API unavailable; allow the signed-in standalone preview session below. */ }
    if (unauthorized) redirect('/login');
  }
  if (!getSessionUserByToken(store.get(SESSION_COOKIE_NAME)?.value)) redirect('/login');
  return <AccountSecurity />;
}
