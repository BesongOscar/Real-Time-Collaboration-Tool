// types/workspace.types.ts
import type { WorkspaceMember, WorkspaceRole } from '@prisma/client';

export interface WorkspaceMembershipView {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: Date;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string | null;
  inviteCode: string;
  role: WorkspaceRole;
  memberCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkspaceMemberView {
  id: string;
  userId: string;
  email: string;
  username: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
  joinedAt: Date;
}

export type RequestMembership = Pick<
  WorkspaceMember,
  'id' | 'workspaceId' | 'userId' | 'role' | 'joinedAt'
>;