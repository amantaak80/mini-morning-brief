import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/site-header';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mini Morning Brief',
  description: 'End-of-day facts and flags for the stocks you follow.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main>{children}</main>
        <footer>Facts from end-of-day data for fictional stocks. Not investment advice.</footer>
      </body>
    </html>
  );
}
