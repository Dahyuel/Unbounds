import './style.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'RAG Research Lab · Unbounds',
  description: 'A controlled workspace for comparing RAG retrieval frameworks.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
