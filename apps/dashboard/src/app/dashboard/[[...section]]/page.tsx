import { cookies } from 'next/headers';
import { notFound,redirect } from 'next/navigation';
import { Dashboard } from '../../../features/dashboard';
import { getSessionUserByToken, SESSION_COOKIE_NAME } from '../../../lib/mock-platform';

export default async function Page({params}:{params:Promise<{section?:string[]}>}) {
  const {section=[]}=await params;
  const path = section.join('/');
  const valid = ['home','tools','analytics','projects','targets','settings','tools/safe-harbor','tools/rag-assessment'];
  if(section.length>2 || !valid.includes(path || 'home')) notFound();
  const cookieStore = await cookies();
  const cookie = cookieStore.toString();
  if (process.env.PLATFORM_API_URL && cookie) {
    try {
      const result = await fetch(new URL('/api/v1/me', process.env.PLATFORM_API_URL), {
        headers: { cookie },
        cache: 'no-store',
        signal: AbortSignal.timeout(800),
      });
      if (result.status === 401) redirect('/login');
      if (result.ok) {
        const user = await result.json();
        return <Dashboard section={path || 'home'} name={user.name} email={user.email}/>;
      }
    } catch {
      // Upstream platform API is offline; fall back to standalone preview session store.
    }
  }
  const user = getSessionUserByToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!user) redirect('/login');
  return <Dashboard section={path || 'home'} name={user.name} email={user.email}/>;
}

