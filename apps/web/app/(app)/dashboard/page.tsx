'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CreateWorkspaceDialog } from '@/components/workspace/create-workspace-dialog';
import { RoleBadge } from '@/components/workspace/role-badge';
import { useAuthStore } from '@/lib/auth-store';
import { useWorkspaceStore } from '@/lib/workspace-store';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const { workspaces, status, load } = useWorkspaceStore();
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    // This useEffect hook is used to load the workspaces when the component mounts. It calls the load function from the workspace store, which is responsible for fetching and populating the list of workspaces. The empty dependency array [] ensures that this effect runs only once when the component is first rendered.
    void load();
  }, [load]);

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Sprint 2 - Workspaces
          </span>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Welcome back, {user?.username ?? 'there'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Create a workspace, invite teammates, and manage roles.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white dark:bg-white dark:text-black"
        >
          Create workspace
        </button>
      </div>

      <div className="mt-8">
        {status === 'loading' ? (
          <p className="text-sm text-zinc-500">Loading workspaces...</p>
        ) : null}
        {status !== 'loading' && workspaces.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-zinc-950">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              No workspaces yet
            </h2>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Create your first workspace to start collaborating.
            </p>
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {workspaces.map((workspace) => (
            <Link
              key={workspace.id}
              href={`/workspaces/${workspace.id}`}
              className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    {workspace.name}
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    {workspace.description || 'No description'}
                  </p>
                </div>
                <RoleBadge role={workspace.role} />
              </div>
              <p className="mt-4 text-xs text-zinc-500">
                {workspace.memberCount} member{workspace.memberCount === 1 ? '' : 's'}
              </p>
            </Link>
          ))}
        </div>
      </div>

      <CreateWorkspaceDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
