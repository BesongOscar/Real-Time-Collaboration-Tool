'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/auth-types';
import { regenerateInvite } from '@/lib/workspace-api';
import { useWorkspaceStore } from '@/lib/workspace-store';
import type { WorkspaceSummary } from '@/lib/workspace-types';

export function InviteLinkCard({ workspace }: { workspace: WorkspaceSummary }) {
  const upsert = useWorkspaceStore((s) => s.upsert);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canRegenerate = workspace.role === 'OWNER' || workspace.role === 'ADMIN';
  const link = typeof window === 'undefined' ? '' : `${window.location.origin}/join/${workspace.inviteCode}`;

  async function copy() { 
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function regenerate() {
    setBusy(true);
    setError(null);
    try {
      const updated = await regenerateInvite(workspace.id);
      upsert(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not regenerate invite link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Invite link</p>
      <p className="mt-3 break-all rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
        {link || `/join/${workspace.inviteCode}`}
      </p>
      {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={copy} className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium dark:border-zinc-700">
          {copied ? 'Copied' : 'Copy link'}
        </button>
        {canRegenerate ? (
          <button type="button" onClick={regenerate} disabled={busy} className="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium disabled:opacity-60 dark:border-zinc-700">
            {busy ? 'Regenerating...' : 'Regenerate'}
          </button>
        ) : null}
      </div>
      <p className="mt-3 text-xs text-zinc-500">Regenerating invalidates the old link immediately.</p>
    </section>
  );
}