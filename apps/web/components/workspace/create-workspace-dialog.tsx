'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ApiError } from '../../lib/auth-types';
import { createWorkspace } from '../../lib/workspace-api';
import { useWorkspaceStore } from '../../lib/workspace-store';

export function CreateWorkspaceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const upsert = useWorkspaceStore((s) => s.upsert);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    // This function handles the form submission for creating a new workspace. It takes a React.FormEvent as an argument, which is triggered when the form is submitted. The function prevents the default form submission behavior, sets the submitting state to true, and clears any previous error messages. It then attempts to create a new workspace using the createWorkspace function, passing in the name and optional description. If successful, it updates the workspace store with the new workspace, resets the input fields, closes the dialog, and navigates to the newly created workspace's page. If an error occurs during the creation process, it sets an appropriate error message based on whether the error is an instance of ApiError or a generic error message. Finally, it sets the submitting state back to false regardless of success or failure.
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const workspace = await createWorkspace({
        name,
        description: description || undefined,
      });
      upsert(workspace);
      setName('');
      setDescription('');
      onClose();
      router.push(`/workspaces/${workspace.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create workspace.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">Create Workspace</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400 ">
          You will become the workspace owner
        </p>
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </p>
        ) : null}
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-mediu text-zinc-900 dark:text-zinc-200">Name</span>
            <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-zinc-900 dark:text-zinc-200">
              Description
            </span>
            <textarea
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-black px-4 py-4 text-sm font-medium text-white disabled:opacity-60 dark:text-black dark:bg-white"
            >
              {submitting ? 'creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
