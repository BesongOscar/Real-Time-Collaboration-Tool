'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { InviteLinkCard } from '@/components/workspace/invite-link-card';
import { RoleBadge } from '@/components/workspace/role-badge';
import { ApiError } from '@/lib/auth-types';
import { getWorkspace } from '@/lib/workspace-api';
import { useWorkspaceStore } from '@/lib/workspace-store';
import type { WorkspaceSummary } from '@/lib/workspace-types';

export default function WorkspacePage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const upsert = useWorkspaceStore((s) => s.upsert);
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // This useEffect hook is used to load the workspace when the component mounts or when the workspaceId changes. It calls the getWorkspace function from the workspace API to fetch the workspace details. If successful, it updates the state with the fetched data. If an error occurs during this process, it catches the error and sets an appropriate error message in the state.
    let active = true;
    void getWorkspace(workspaceId)
      .then((data) => {
        if (!active) return;
        setWorkspace(data);
        upsert(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not load workspace.');
      });
    return () => {
      active = false;
    };
  }, [workspaceId, upsert]);

  if (error)
    return (
      <div className="mx-auto max-w-5xl px-6 py-10">
        <p
          role="alert"
          className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </p>
      </div>
    );
  if (!workspace)
    return (
      <div className="mx-auto max-w-5xl px-6 py-10">
        <p className="text-sm text-zinc-500">Loading workspace...</p>
      </div>
    );

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {workspace.name}
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            {workspace.description || 'No description'}
          </p>
        </div>
        <RoleBadge role={workspace.role} />
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <InviteLinkCard workspace={workspace} />
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Members</p>
          <p className="mt-3 text-sm text-zinc-700 dark:text-zinc-300">
            {workspace.memberCount} member{workspace.memberCount === 1 ? '' : 's'}
          </p>
          <Link
            href={`/workspaces/${workspace.id}/members`}
            className="mt-4 inline-flex rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium dark:border-zinc-700"
          >
            View members
          </Link>
        </section>
      </div>
    </div>
  );
}
