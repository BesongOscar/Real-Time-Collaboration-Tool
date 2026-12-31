'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { logout } from '@/lib/auth-api';
import { useAuthStore } from '@/lib/auth-store';
import { useWorkspaceStore } from '@/lib/workspace-store';
import { CreateWorkspaceDialog } from '@/components/workspace/create-workspace-dialog';
import { WorkspaceSwitcher } from '@/components/workspace/workspace-switcher';

export function AppHeader() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const clearSession = useAuthStore((state) => state.clearSession);
  const [signingOut, setSigningOut] = useState(false);
  const resetWorkspaces = useWorkspaceStore((state) => state.reset);
  const [createOpen, setCreateOpen] = useState(false);

  async function handleLogout() {
    // This function handles the logout process for the user. It sets the signingOut state to true to indicate that the logout process is in progress. It then calls the logout function to perform the actual logout operation, clears the user's session using clearSession, and resets the workspace store using resetWorkspaces. Finally, it redirects the user to the login page using router.replace("/login").
    setSigningOut(true);
    await logout();
    clearSession();
    resetWorkspaces();
    router.replace('/login');
  }

  const initials = (user?.username ?? '?').slice(0, 2).toUpperCase();

 return (
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-black text-xs font-bold text-white dark:bg-white dark:text-black">RT</span>
            <span className="hidden text-zinc-900 sm:inline dark:text-zinc-50">Real-Time Collab</span>
          </Link>
          <WorkspaceSwitcher />
          <button type="button" onClick={() => setCreateOpen(true)} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-medium dark:border-zinc-700 dark:text-zinc-50">
            New workspace
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2.5 sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-zinc-200 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">{initials}</span>
            <div className="leading-tight">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">{user?.username ?? 'Account'}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{user?.email}</p>
            </div>
          </div>
          <button type="button" onClick={handleLogout} disabled={signingOut} className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium text-zinc-900 transition hover:border-black disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-50 dark:hover:border-zinc-300">
            {signingOut ? 'Signing out...' : 'Log out'}
          </button>
        </div>
      </div>
      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </header>
  );
}
