'use client';
export default function ErrorPage({reset}:{reset:()=>void}) {
  return <main className="p-8"><p role="alert">The platform is temporarily unavailable.</p><button onClick={reset}>Try again</button></main>;
}

