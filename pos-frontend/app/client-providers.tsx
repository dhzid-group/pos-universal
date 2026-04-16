'use client';

import { SessionProvider } from 'next-auth/react';
import { AuthProvider } from '../src/lib/auth-context';

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <AuthProvider>
        {children}
      </AuthProvider>
    </SessionProvider>
  );
}