'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useWorkspaceStore } from '../../lib/workspace-store';

export function WorkspaceSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { workspaces, status, load } = useWorkspaceStore();

  useEffect(() => {
    // This useEffect hook is used to load the workspaces when the component mounts. It calls the load function from the workspace store, which is responsible for fetching and populating the list of workspaces. The empty dependency array [] ensures that this effect runs only once when the component is first rendered.
    void load();
  }, [load]);

  const match = pathname.match(/^\/workspaces\/([^/]+)/); // This line uses a regular expression to match the current pathname against the pattern for workspace URLs. It looks for a path that starts with '/workspaces/' followed by one or more characters that are not a forward slash (the workspace ID). If a match is found, it captures the workspace ID in a group. The result of the match is stored in the variable 'match', which will be an array if there is a match or null if there isn't. The captured workspace ID can then be accessed using 'match[1]'.
  const currentID = match?.[1] ?? '';

  return (
    <select
      aria-label="Switch workspace"
      value={currentID}
      onChange={(e) => {
        if (e.target.value) router.push(`/workspaces/${e.target.value}`);
      }}
    >
      <option value="">{status === 'loading' ? 'Loading workspaces...' : 'Workspaces'}</option>
      {workspaces.map((workspace) => (
        <option key={workspace.id} value={workspace.id}>
          {workspace.name}
        </option>
      ))}
    </select>
  );
}
