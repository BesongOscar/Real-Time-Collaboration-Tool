'use client';

import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RoleBadge } from '@/components/workspace/role-badge';
import { ApiError } from '@/lib/auth-types';
import { useAuthStore } from '@/lib/auth-store';
import { listMembers, removeMember, updateMemberRole } from '@/lib/workspace-api';
import { getWorkspace } from '@/lib/workspace-api';
import type { WorkspaceMember, WorkspaceSummary } from '@/lib/workspace-types';

export default function MembersPage() {
  const params = useParams<{ workspaceId: string }>();
  const workspaceId = params.workspaceId;
  const currentUser = useAuthStore((s) => s.user);
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void Promise.all([getWorkspace(workspaceId), listMembers(workspaceId)]) // This useEffect hook is used to load the workspace and its members when the component mounts or when the workspaceId changes. It calls the getWorkspace function to fetch the workspace details and the listMembers function to fetch the list of members associated with that workspace. The Promise.all method is used to run both asynchronous operations concurrently. If both operations are successful, it updates the state with the fetched workspace and members data. If an error occurs during either operation, it catches the error and sets an appropriate error message in the state. The dependency array [workspaceId] ensures that this effect runs whenever the workspaceId changes.
      .then(([ws, ms]) => {
        if (!active) return;
        setWorkspace(ws);
        setMembers(ms);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not load members.');
      });

    return () => {
      active = false;
    };
  }, [workspaceId]);

  async function onRoleChange(userId: string, role: 'ADMIN' | 'MEMBER') {
    // This function is responsible for updating the role of a member. It takes the userId of the member whose role is to be changed and the new role as parameters. It calls the updateMemberRole function from the workspace API to perform the update. If successful, it updates the members state with the new role for that member. If an error occurs during this process, it catches the error and sets an appropriate error message in the state.
    try {
      const updated = await updateMemberRole(workspaceId, userId, role);
      setMembers((prev) => prev.map((m) => (m.userId === userId ? updated : m)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update role.');
    }
  }

  async function onRemove(userId: string) {
    // This function is responsible for removing a member from the workspace. It takes the userId of the member to be removed as a parameter. It calls the removeMember function from the workspace API to perform the removal. If successful, it updates the members state by filtering out the removed member. If an error occurs during this process, it catches the error and sets an appropriate error message in the state.
    try {
      await removeMember(workspaceId, userId);
      setMembers((prev) => prev.filter((m) => m.userId !== userId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove member.');
    }
  }

  const canManageRoles = workspace?.role === 'OWNER';
  const canRemove = workspace?.role === 'OWNER' || workspace?.role === 'ADMIN';

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        Members
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Roles are enforced from the database on the next request.
      </p>
      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {members.map((member) => {
            const isSelf = member.userId === currentUser?.id;
            const isOwner = member.role === 'OWNER';
            const adminCanRemoveThis = workspace?.role === 'ADMIN' && member.role === 'MEMBER';
            const showRemove =
              canRemove &&
              !isSelf &&
              !isOwner &&
              (workspace?.role === 'OWNER' || adminCanRemoveThis);

            return (
              <li
                key={member.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {member.username} {isSelf ? <span className="text-zinc-500">(you)</span> : null}
                  </p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">{member.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  {canManageRoles && !isOwner ? (
                    <select
                      aria-label={`Role for ${member.username}`}
                      value={member.role}
                      onChange={(e) =>
                        void onRoleChange(member.userId, e.target.value as 'ADMIN' | 'MEMBER')
                      }
                      className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="MEMBER">MEMBER</option>
                    </select>
                  ) : (
                    <RoleBadge role={member.role} />
                  )}
                  {showRemove ? (
                    <button
                      type="button"
                      onClick={() => void onRemove(member.userId)}
                      className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 dark:border-red-900/60 dark:text-red-300"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
