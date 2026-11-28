import './style.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: { default: 'Unbounds', template: '%s · Unbounds' },
  description: 'Unbounds enterprise AI security workspace',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

