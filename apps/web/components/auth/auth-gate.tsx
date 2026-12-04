'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { refreshSession } from '@/lib/api';
import { useAuthStore } from '@/lib/auth-store';

export function AuthGate({ children }: { children: ReactNode }) {  // The AuthGate component is a React functional component that serves as a gatekeeper for authentication in the application. It takes a single prop, children, which represents the content that should be rendered if the user is authenticated. The component uses several hooks and state management to determine the user's authentication status and handle redirection if necessary.
  const pathname = usePathname();
  const router = useRouter();
  const status = useAuthStore((state) => state.status);
  const setStatus = useAuthStore((state) => state.setStatus);

  useEffect(() => {
    if (useAuthStore.getState().status !== 'loading') return;

    let active = true;
    void refreshSession().then((token) => {
      if (!active) return;
      if (!token) setStatus('unauthenticated');
    });

    return () => {
      active = false;
    };
  }, [setStatus]);

  useEffect(() => {
    if (status !== 'unauthenticated') return;
    const next = encodeURIComponent(pathname || '/dashboard'); // Encode the current path to use as a query parameter for redirection after login
    router.replace(`/login?next=${next}`); // Redirect the user to the login page with the next parameter set to the current path
  }, [status, pathname, router]); // Run this effect whenever the authentication status, pathname, or router changes

  if (status === 'loading') {
    // If the authentication status is still loading, we render a loading state to indicate that the session is being restored. This prevents the children from being rendered until the authentication status is determined.
    return (
      <div className="flex flex-1 items-center justify-center px-6 py-24">
        <p className="text-sm text-zinc-500">Restoring session…</p>
      </div>
    );
  }

  if (status === 'unauthenticated') return null; // If the user is unauthenticated, we return null to prevent rendering the children until the user is redirected to the login page.

  return <>{children}</>;
}
