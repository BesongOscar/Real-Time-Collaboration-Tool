'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/auth-types';
import { joinWorkspace } from '@/lib/workspace-api';
import { useWorkspaceStore } from '@/lib/workspace-store';
import type { JoinWorkspaceResult } from '@/lib/workspace-types';

export default function JoinWorkspacePage() {
  const params = useParams<{ inviteCode: string }>();
  const inviteCode = params.inviteCode;
  const upsert = useWorkspaceStore((s) => s.upsert);
  const [result, setResult] = useState<JoinWorkspaceResult | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => {
    // This useEffect hook is used to join a workspace using the provided invite code when the component mounts or when the inviteCode changes. It calls the joinWorkspace function from the workspace API to perform the join operation. If successful, it updates the state with the result and upserts the workspace into the workspace store. If an error occurs during this process, it catches the error and sets an appropriate error message in the state. The dependency array [inviteCode, upsert] ensures that this effect runs whenever the inviteCode or upsert function changes.
    let active = true;
    void joinWorkspace(inviteCode)
      .then((data) => {
        if (!active) return;
        upsert(data.workspace);
        setResult(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err : new ApiError('UNKNOWN', 'Could not join workspace.', 0),
        );
      });
    return () => {
      active = false;
    };
  }, [inviteCode, upsert]);

  if (error) {
    // This conditional block checks if there is an error state. If an error exists, it determines the appropriate title based on the error status (e.g., if the status is 429, it sets the title to "Too many attempts"; otherwise, it sets it to "Invite link unavailable"). It then renders a user-friendly error message along with a link to navigate back to the dashboard. This provides feedback to the user about the issue encountered while trying to join the workspace and offers a way to recover by going back to a safe page.
    const title = error.status === 429 ? 'Too many attempts' : 'Invite link unavailable';
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">{title}</h1>
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">{error.message}</p>
          <Link
            href="/dashboard"
            className="mt-6 inline-flex rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white dark:bg-white dark:text-black"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <p className="text-sm text-zinc-500">Joining workspace...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 dark:border-zinc-800 dark:bg-zinc-950">
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
          {result.joined ? 'You joined the workspace' : 'You are already a member'}
        </h1>
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {result.workspace.name}
          </span>
          {result.joined
            ? ' is now in your workspace list.'
            : ' is already in your workspace list.'}
        </p>
        <Link
          href={`/workspaces/${result.workspace.id}`}
          className="mt-6 inline-flex rounded-lg bg-black px-4 py-2.5 text-sm font-medium text-white dark:bg-white dark:text-black"
        >
          Open workspace
        </Link>
      </div>
    </div>
  );
}
