import type { ReactNode } from 'react';
import { AppHeader } from '@/components/app/app-header';
import { AuthGate } from '@/components/auth/auth-gate';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      {/* The AuthGate component is used to ensure that the user is authenticated before accessing the application. It wraps the entire layout and checks the user's authentication status. If the user is not authenticated, it may redirect them to a login page or display an appropriate message. This ensures that only authorized users can access the application's features and content. */}
      <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
        <AppHeader />
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </AuthGate>
  );
}
