export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER';  // This type defines the possible roles a user can have within a workspace. The roles are 'OWNER', 'ADMIN', and 'MEMBER'.

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  role: WorkspaceRole;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  userId: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface JoinWorkspaceResult {
  workspace: WorkspaceSummary;
  joined: boolean;
}