import { cookies } from 'next/headers';
import { notFound,redirect } from 'next/navigation';
import { Dashboard } from '../../../features/dashboard';
export default async function Page({params}:{params:Promise<{section?:string[]}>}) {
  const {section=[]}=await params;
  const path = section.join('/');
  const valid = ['home','tools','analytics','projects','targets','settings','tools/safe-harbor','tools/rag-assessment'];
  if(section.length>2 || !valid.includes(path || 'home')) notFound();
  const cookie=(await cookies()).toString();
  if(!cookie) redirect('/login');
  const result=await fetch(new URL('/api/v1/me',process.env.PLATFORM_API_URL),{headers:{cookie},cache:'no-store'});
  if(result.status===401) redirect('/login');
  if(!result.ok) throw new Error('Platform API unavailable');
  const user=await result.json();
  return <Dashboard section={path || 'home'} name={user.name} email={user.email}/>;
}

