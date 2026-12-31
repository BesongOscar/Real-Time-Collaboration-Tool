// update-member-role.dto.ts
import { WorkspaceRole } from '@prisma/client';
import { IsIn } from 'class-validator';

export class UpdateMemberRoleDto {
  @IsIn([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER])   // Validates that the role is either ADMIN or MEMBER
  role!: WorkspaceRole;   // The new role to be assigned to the workspace member
}