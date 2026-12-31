import type { WorkspaceRole } from '../../lib/workspace-types';

const styles: Record<WorkspaceRole, string> = {
  OWNER: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  ADMIN: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
  MEMBER: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

export function RoleBadge({ role }: { role: WorkspaceRole }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles[role]}`}>
      {role}
    </span>
  );
}
