import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AUTH_THROTTLE } from '../common/throttling.constants';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { WorkspacesService } from './workspaces.service';

@Controller('workspaces')
export class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateWorkspaceDto,
  ) {
    return this.workspaces.create(user.userId, dto);
  }

  @Get()
  async list(@CurrentUser() user: AuthenticatedUser) {
    return { workspaces: await this.workspaces.listForUser(user.userId) };
  }

  @Throttle(AUTH_THROTTLE.inviteJoin)
  @HttpCode(HttpStatus.OK)
  @Post('join/:inviteCode')
  async join(
    @CurrentUser() user: AuthenticatedUser,
    @Param('inviteCode') inviteCode: string,
  ) {
    return this.workspaces.join(user.userId, inviteCode);
  }
}