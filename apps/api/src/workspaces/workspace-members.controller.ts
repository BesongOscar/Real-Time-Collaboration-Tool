import { WorkspaceRole } from '@prisma/client';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { CurrentMembership } from './decorators/current-membership.decorator';
import { Roles } from './decorators/roles.decorators';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspaceRolesGuard } from './guards/workspace-roles.guard';
import type { RequestMembership } from './types/workspace.types';
import { WorkspacesService } from './workspaces.service';

@Controller('workspaces/:workspaceId/members')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class WorkspaceMembersController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  async list(@Param('workspaceId') workspaceId: string) {
    return { members: await this.workspaces.listMembers(workspaceId) };
  }

  @Roles(WorkspaceRole.OWNER)
  @Patch(':userId')
  updateRole(
    @Param('workspaceId') workspaceId: string,
    @CurrentMembership() membership: RequestMembership,
    @Param('userId') userId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.workspaces.updateMemberRole(workspaceId, membership, userId, dto.role);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('workspaceId') workspaceId: string,
    @CurrentMembership() membership: RequestMembership,
    @Param('userId') userId: string,
  ): Promise<void> {
    await this.workspaces.removeMember(workspaceId, membership, userId);
  }
}