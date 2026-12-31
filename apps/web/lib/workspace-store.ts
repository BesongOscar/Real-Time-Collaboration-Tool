import { create } from 'zustand';
import { listWorkspaces } from './workspace-api';
import type { WorkspaceSummary } from './workspace-types';

interface WorkspaceState {
  workspaces: WorkspaceSummary[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  load: () => Promise<void>;
  upsert: (workspace: WorkspaceSummary) => void;
  reset: () => void;
}

let loadPromise: Promise<void> | null = null;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  status: 'idle',
  load: async () => {
    if (loadPromise) return loadPromise;
    set({ status: get().workspaces.length ? 'ready' : 'loading' });
    loadPromise = listWorkspaces()
      .then((workspaces) => set({ workspaces, status: 'ready' }))
      .catch(() => set({ status: 'error' }))
      .finally(() => {
        loadPromise = null;
      });
    return loadPromise;
  },
  upsert: (workspace) =>
    set((state) => {
      const exists = state.workspaces.some((w) => w.id === workspace.id);
      return {
        workspaces: exists
          ? state.workspaces.map((w) => (w.id === workspace.id ? workspace : w))
          : [workspace, ...state.workspaces],
        status: 'ready',
      };
    }),
  reset: () => {
    loadPromise = null;
    set({ workspaces: [], status: 'idle' });
  },
}));