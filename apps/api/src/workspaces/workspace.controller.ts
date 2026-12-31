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
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentMembership } from './decorators/current-membership.decorator';
import { Roles } from './decorators/roles.decorators';
import { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { WorkspaceMemberGuard } from './guards/workspace-member.guard';
import { WorkspaceRolesGuard } from './guards/workspace-roles.guard';
import type { RequestMembership } from './types/workspace.types';
import { WorkspacesService } from './workspaces.service';

@Controller('workspaces/:workspaceId')
@UseGuards(WorkspaceMemberGuard, WorkspaceRolesGuard)
export class WorkspaceController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get()
  get(
    @Param('workspaceId') workspaceId: string,
    @CurrentMembership() membership: RequestMembership,
  ) {
    return this.workspaces.getForMember(workspaceId, membership);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Patch()
  update(
    @Param('workspaceId') workspaceId: string,
    @CurrentMembership() membership: RequestMembership,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    return this.workspaces.update(workspaceId, membership, dto);
  }

  @Roles(WorkspaceRole.OWNER)
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('workspaceId') workspaceId: string): Promise<void> {
    await this.workspaces.remove(workspaceId);
  }

  @Roles(WorkspaceRole.OWNER, WorkspaceRole.ADMIN)
  @Post('invite/regenerate')
  regenerate(
    @Param('workspaceId') workspaceId: string,
    @CurrentMembership() membership: RequestMembership,
  ) {
    return this.workspaces.regenerateInvite(workspaceId, membership);
  }
}