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
    <div>
      <div>
        <h2>Create Workspace</h2>
        <p>You will become the workspace owner</p>
        {error && <p>{error}</p>}
        <form onSubmit={submit}>
          <label>
            <span>Name</span>
            <input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            <span>Description</span>
            <textarea
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div>
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={submitting}>
              {submitting ? 'creating...' : 'Create Workspace'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
